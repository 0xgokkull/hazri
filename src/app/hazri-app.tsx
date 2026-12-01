"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { FileText, HelpCircle, Lock, LockOpen, Send, Volume2, X, Check } from "lucide-react";
import AI_Voice, { type OrbState } from "@/components/kokonutui/ai-voice";
import { Onboarding, Coach } from "@/components/onboarding";
import { Keypad } from "@/components/keypad";
import { En, Tx, setUiLang } from "@/components/gloss";
import { LANGS, T, detectLang, speechLocale, type Lang } from "@/lib/i18n";
import { abortListening, canListen, isSpeaking, listen, micLevel, primeSpeech, speak, stopListening, stopSpeaking, type Heard } from "@/lib/voice";
import { checkMath, missingFields, parseEntry, parseFieldOnly, parseNumberWords, parseYesNo, type Entry } from "@/lib/parse";
import { balances, canonicalName, daysSince, flag, load, rowStatus, save, seed, shareToken, type Saved } from "@/lib/store";
import { cn } from "@/lib/utils";

const rupee = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const dayLabel = (d: string, l: Lang = "hi") => new Intl.DateTimeFormat(l === "en" ? "en-IN" : l === "mr" ? "mr-IN" : "hi-IN", { weekday: "short", day: "numeric", month: "short" }).format(new Date(d));
const dayEn = (d: string) => new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short" }).format(new Date(d));
const en = T.en;
// Chrome reports 0 when it has no score; only a real low score counts as noise.
const tooNoisy = (h: Heard) => h.confidence > 0 && h.confidence < 0.45;

type Draft = Partial<Entry> & { date: string };

export default function HazriApp() {
  const [ready, setReady] = useState(false);
  const [lang, setLang] = useState<Lang>("hi");
  const [entries, setEntries] = useState<Saved[]>([]);
  const [orb, setOrb] = useState<OrbState>("idle");
  const [level, setLevel] = useState(0);
  const [heard, setHeard] = useState("");
  const [reply, setReply] = useState("");
  const [replyEn, setReplyEn] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [changed, setChanged] = useState<string[]>([]);
  const [open, setOpen] = useState<Saved | null>(null);
  const [tutorial, setTutorial] = useState(false);
  const [coach, setCoach] = useState(false);
  const [locked, setLocked] = useState(false);
  const [pinSetup, setPinSetup] = useState(false);
  const [pinFirst, setPinFirst] = useState<string | null>(null);
  const [unpin, setUnpin] = useState(false);
  const [awaiting, setAwaiting] = useState(false);
  const busy = useRef(false);
  const tapAnswer = useRef<((a: "yes" | "no") => void) | null>(null);
  const t = T[lang];
  setUiLang(lang);
  // The voice flow reads the language when it speaks or listens, so switching mid-sentence applies at once.
  const langRef = useRef<Lang>("hi");
  const cur = () => T[langRef.current];

  // --- boot: stored data, language, tutorial, PIN, contractor replies ---
  useEffect(() => {
    // Demo reset: /?reset=1 brings back the tutorial and seed data. Never wipes a PIN-protected passbook.
    if (new URLSearchParams(location.search).has("reset") && !flag.get("pin")) {
      Object.keys(localStorage).filter((k) => k.startsWith("hazri.")).forEach((k) => localStorage.removeItem(k));
      sessionStorage.removeItem("hazri.open");
    }
    if (location.search) history.replaceState(null, "", location.pathname);
    let all = load();
    if (!flag.get("seeded")) {
      all = seed();
      save(all);
      flag.set("seeded");
    }
    // Mount-time read of browser-only storage; reading during render would break hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEntries(all);
    const stored = (flag.get("lang") as Lang) || "hi";
    langRef.current = stored;
    setLang(stored);
    setTutorial(!flag.get("tutorial"));
    setLocked(!!flag.get("pin"));
    setReady(true);

    const pending = all.filter((e) => e.sentAt && !e.status).map((e) => e.id);
    if (pending.length)
      fetch(`/api/confirm?ids=${pending.join(",")}`)
        .then((r) => r.json())
        .then((res: Record<string, "confirmed" | "disputed">) => {
          if (!Object.keys(res).length) return;
          const next = load().map((e) => (res[e.id] ? { ...e, status: res[e.id] } : e));
          save(next);
          setEntries(next);
        })
        .catch(() => {}); // offline: statuses refresh next time
  }, []);

  // Any tap stops Hazri talking (the mic button handles its own tap). Leaving the page stops it too.
  useEffect(() => {
    const hush = (e: PointerEvent) => {
      if (!(e.target as Element | null)?.closest?.("[data-mic]")) stopSpeaking();
    };
    document.addEventListener("pointerdown", hush);
    window.addEventListener("pagehide", stopSpeaking);
    return () => {
      document.removeEventListener("pointerdown", hush);
      window.removeEventListener("pagehide", stopSpeaking);
      stopSpeaking();
    };
  }, []);

  const persist = (next: Saved[]) => {
    save(next);
    setEntries(next);
  };

  const say = useCallback(
    async (text: string, english = "", as: Lang = langRef.current) => {
      setReply(text);
      setReplyEn(english);
      setOrb("speaking");
      await speak(text, speechLocale(as));
      setOrb("idle");
    },
    []
  );

  /** Listen once, with live level and spoken error handling. null = nothing usable heard. */
  const capture = useCallback(async (): Promise<Heard | null> => {
    if (!navigator.onLine) {
      await say(cur().offline, en.offline);
      return null;
    }
    setHeard("");
    setOrb("listening");
    let stopLevel: (() => void) | undefined;
    let ended = false;
    // Android Chrome's recogniser fails if a second mic stream is open, so there the meter is a soft pulse.
    if (/Android/i.test(navigator.userAgent)) {
      const id = setInterval(() => setLevel(0.2 + Math.random() * 0.4), 90);
      stopLevel = () => clearInterval(id);
    } else micLevel(setLevel).then((s) => (ended ? s() : (stopLevel = s))).catch(() => {});
    try {
      const h = await listen(speechLocale(langRef.current), setHeard);
      setHeard(h.text);
      setOrb("thinking");
      return h;
    } catch (err) {
      setOrb("idle");
      if (err === "aborted") return null;
      const k = err === "not-allowed" ? "denied" : err === "unsupported" ? "noSupport" : err === "network" ? "offline" : "again";
      await say(cur()[k], en[k]);
      return null;
    } finally {
      ended = true;
      stopLevel?.();
      setLevel(0);
    }
  }, [say]);

  /** Voice yes/no, or a tap on the big buttons, whichever comes first. */
  const askYesNo = useCallback(async (): Promise<"yes" | "no" | null> => {
    let done = false;
    const tapped = new Promise<"yes" | "no">(
      (r) =>
        (tapAnswer.current = (a) => {
          done = true; // stop the voice branch from speaking or listening after a tap
          abortListening();
          r(a);
        })
    );
    setAwaiting(true);
    const spoken = (async () => {
      for (let i = 0; i < 2 && !done; i++) {
        const h = await capture();
        if (done || !h) return null;
        const a = parseYesNo(h.text);
        if (a) return a;
        if (!done) await say(cur().again, en.again);
      }
      return null;
    })();
    // If voice gives up (silence, noise), the card stays: wait a while longer for a tap.
    const a =
      (await Promise.race([tapped, spoken])) ??
      (await Promise.race([tapped, new Promise<null>((r) => setTimeout(() => r(null), 30_000))]));
    done = true;
    abortListening();
    tapAnswer.current = null;
    setAwaiting(false);
    return a;
  }, [capture, say]);

  const withDue = (d: Draft): Draft => (d.rate != null && d.paid != null ? { ...d, due: d.rate - d.paid } : d);

  // --- the main voice flow ---
  const logDay = useCallback(async () => {
    if (busy.current) {
      // While Hazri talks, a tap skips to listening; while it listens, a tap ends the sentence.
      if (isSpeaking()) stopSpeaking();
      else stopListening();
      return;
    }
    stopSpeaking(); // e.g. the balance is still being read out: don't let the mic hear it
    if (!canListen()) {
      primeSpeech();
      await say(cur().noSupport, en.noSupport);
      return;
    }
    primeSpeech();
    busy.current = true;
    setReply("");
    setReplyEn("");
    try {
      const h = await capture();
      if (!h) return;
      // Spoken in another language? Ask in that language first: the wrong-language listener also gives low scores.
      const spoken = detectLang(h.text);
      let switched = false;
      if (spoken && spoken !== langRef.current) {
        await say(T[spoken].switchAsk, en.switchAsk, spoken);
        if ((await askYesNo()) === "yes") {
          chooseLang(spoken);
          switched = true;
          await say(cur().switched, en.switched);
        }
      }
      if (!switched && tooNoisy(h)) return void (await say(cur().noisy, en.noisy));
      const nothing = (x: Draft) => x.rate == null && x.paid == null && !x.contractor;
      let d: Draft = parseEntry(h.text);
      if (nothing(d) && switched) {
        // The old listener garbled it; hear it once more in the new language.
        await say(cur().again, en.again);
        const h2 = await capture();
        if (!h2) return;
        d = parseEntry(h2.text);
      }
      if (nothing(d)) return void (await say(cur().notUnderstood, en.notUnderstood));
      if (d.due == null) d = withDue(d);
      setDraft(d);

      // Ask for each missing required field, one short question at a time. Never guess.
      for (const f of missingFields(d)) {
        for (let tries = 0; tries < 2 && d[f] == null; tries++) {
          await say(cur().ask[f], en.ask[f]);
          const a = await capture();
          if (!a) continue;
          d = withDue({ ...d, ...parseFieldOnly(a.text, f) });
          setDraft(d);
        }
        if (d[f] == null) return void (await say(cur().again, en.again));
      }

      // Cross-check: rate − paid must equal what they said is due.
      if (!checkMath(d)) {
        await say(cur().mathOff, en.mathOff);
        const a = await capture();
        // The question was "how much is due", so the answer is the due; paid follows from the rate.
        const due = a ? (parseEntry(a.text).due ?? parseNumberWords(a.text)) : null;
        d = due != null && d.rate != null ? { ...d, due, paid: d.rate - due } : withDue({ ...d, due: undefined });
        setDraft(d);
      }

      // Read back; only a spoken or tapped "yes" saves.
      let speakOnly: Partial<Draft> = d;
      for (let round = 0; round < 3; round++) {
        await say(cur().readback(speakOnly), en.readback(speakOnly));
        const ans = await askYesNo();
        if (ans === "yes") {
          const prev = load();
          const row: Saved = { ...(d as Entry), contractor: canonicalName(d.contractor ?? null, prev), site: canonicalName(d.site ?? null, prev, "site"), id: crypto.randomUUID(), createdAt: Date.now() };
          persist([...prev, row]);
          setDraft(null);
          setChanged([]);
          await say(cur().saved, en.saved);
          return;
        }
        if (ans === null) return void (await say(cur().again, en.again));
        await say(cur().whichWrong, en.whichWrong);
        const a = await capture();
        if (!a) continue;
        const fix: Partial<Entry> = parseEntry(a.text);
        delete fix.date; // a correction never moves the day
        const keys = Object.keys(fix).filter((k) => fix[k as keyof typeof fix] != null);
        // A new rate or payment changes what is due, so that is read back too.
        if ((keys.includes("rate") || keys.includes("paid")) && !keys.includes("due")) keys.push("due");
        if (!keys.length) {
          speakOnly = d;
          continue;
        }
        if (keys.includes("due") && fix.rate == null && fix.paid == null && d.rate != null && fix.due != null) {
          // "baaki 400" alone: keep the rate, and the payment is what makes it add up.
          d = { ...d, due: fix.due, paid: d.rate - fix.due };
          keys.push("paid");
        } else d = withDue({ ...d, ...fix });
        setDraft(d);
        setChanged(keys);
        // After a correction, repeat only what changed.
        speakOnly = Object.fromEntries(keys.map((k) => [k, d[k as keyof Draft]])) as Partial<Draft>;
      }
    } finally {
      busy.current = false;
      setOrb("idle");
      setDraft((x) => x && null);
      setChanged([]);
    }
  }, [askYesNo, capture, say]);

  const recap = async () => {
    primeSpeech();
    const owing = balances(entries).filter((b) => b.owed > 0);
    if (!entries.length) return say(cur().nothing, en.nothing);
    if (!owing.length) return say(cur().clear, en.clear);
    const days = (b: (typeof owing)[number]) => (b.since ? daysSince(b.since) : 0);
    await say(owing.map((b) => cur().owes(b.contractor, b.owed, days(b))).join(" "), owing.map((b) => en.owes(b.contractor, b.owed, days(b))).join(" "));
  };

  const sendToContractor = (e: Saved) => {
    const link = `${location.origin}/c?t=${shareToken(e, flag.get("name") || "रमेश")}`;
    const msg = `${e.contractor ?? ""} जी, ${dayLabel(e.date)} — ${e.site ?? ""} — रोज़ ${rupee(e.rate ?? 0)}, मिले ${rupee(e.paid ?? 0)}। सही है तो दबाइए: ${link}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
    const next = entries.map((x) => (x.id === e.id ? { ...x, sentAt: Date.now() } : x));
    persist(next);
    setOpen(next.find((x) => x.id === e.id) ?? null);
  };

  function chooseLang(l: Lang) {
    langRef.current = l;
    setLang(l);
    flag.set("lang", l);
  }

  if (!ready) return null;
  if (locked)
    return <Keypad title="PIN" en="Enter your PIN" onDone={(p) => p === flag.get("pin")} onUnlock={() => (sessionStorage.setItem("hazri.open", "1"), setLocked(false))} />;
  if (unpin)
    return <Keypad title="PIN हटाने के लिए PIN डालो" en="Enter PIN to remove it" onDone={(p) => p === flag.get("pin")} onUnlock={() => (flag.del("pin"), setUnpin(false))} onCancel={() => setUnpin(false)} />;
  if (pinSetup)
    return (
      <Keypad
        key={pinFirst ? "confirm" : "new"}
        title={pinFirst ? "वही PIN दोबारा" : "नया PIN"}
        en={pinFirst ? "Same PIN again" : "New PIN"}
        onDone={(p) => {
          if (!pinFirst) return setPinFirst(p), true;
          return p === pinFirst;
        }}
        onUnlock={() => {
          if (!pinFirst) return;
          flag.set("pin", pinFirst);
          sessionStorage.setItem("hazri.open", "1");
          setPinFirst(null);
          setPinSetup(false);
        }}
        onCancel={() => (setPinFirst(null), setPinSetup(false))}
      />
    );
  if (tutorial)
    return (
      <Onboarding
        lang={lang}
        onLang={chooseLang}
        onDone={() => {
          flag.set("tutorial");
          setTutorial(false);
        }}
      />
    );

  const owing = balances(entries).filter((b) => b.owed > 0);
  const total = owing.reduce((s, b) => s + b.owed, 0);
  const oldest = owing.map((b) => b.since).filter(Boolean).sort()[0];
  const week = [...entries].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt).filter((e) => daysSince(e.date) <= 7);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-28 pt-4">
      {/* top bar */}
      <header className="flex items-center justify-between gap-2">
        <span className="font-display text-2xl font-extrabold leading-none tracking-tight">
          {lang === "en" ? "Hazri" : <>हाज़री<En>= “attendance”</En></>}
        </span>
        <div className="flex items-center gap-1">
          <div role="radiogroup" aria-label="भाषा" className="flex rounded-full bg-secondary p-1">
            {LANGS.map((l) => (
              <button
                key={l.id}
                role="radio"
                aria-checked={lang === l.id}
                onClick={() => chooseLang(l.id)}
                className={cn("min-h-11 rounded-full px-2 text-sm font-medium", lang === l.id ? "bg-ink text-white" : "text-ink-soft")}
              >
                {l.label}
                <En>{l.en}</En>
              </button>
            ))}
          </div>
          <button
            aria-label={flag.get("pin") ? "PIN हटाओ" : "PIN लगाओ"}
            onClick={() => (flag.get("pin") ? setUnpin(true) : setPinSetup(true))}
            className="grid size-12 place-items-center rounded-full text-ink-soft"
          >
            {flag.get("pin") ? <Lock className="size-5" /> : <LockOpen className="size-5" />}
          </button>
          <button aria-label="मदद" onClick={() => setTutorial(true)} className="grid size-12 place-items-center rounded-full text-ink-soft">
            <HelpCircle className="size-5" />
          </button>
        </div>
      </header>

      {/* what you are owed: the reason to open the app */}
      <section className="mt-6 text-center" aria-live="polite">
        <p className="text-ink-soft">
          {t.owedLabel}
          <En>{en.owedLabel}</En>
        </p>
        <p className={cn("font-display text-6xl font-extrabold leading-none tabular-nums", total > 0 ? "text-owed" : "text-paid")}>{rupee(total)}</p>
        {owing.length > 0 && (
          <p className="mt-1 text-ink-soft">
            {owing.map((b) => b.contractor).join(", ")}
            {oldest && (
              <>
                {" · "}
                {daysSince(oldest)} <Tx hi="दिन से" en="days" />
              </>
            )}
          </p>
        )}
      </section>

      {/* the mic */}
      <section className={cn("flex flex-col items-center", draft ? "mt-7" : "mt-8")}>
        <div data-mic>
          <AI_Voice compact={!!draft} state={orb} level={level} label={orb === "listening" || orb === "speaking" ? (lang === "en" ? "Stop" : "रोको") : t.tapToSpeak} onPress={logDay} />
        </div>
        <div className={cn("w-full text-center", !draft && "min-h-24")} aria-live="polite">
          {orb === "idle" && !reply && !draft && (
            <>
              <p className="font-display text-xl font-bold">{t.tapToSpeak}</p>
              <En className="text-xs">{en.tapToSpeak}</En>
              <p className="mt-1 text-sm text-ink-soft">{t.example}</p>
              <En>{en.example}</En>
            </>
          )}
          {orb === "listening" && (
            <p className="font-display text-xl font-bold">
              {t.listening}
              <En className="text-xs">{en.listening}</En>
            </p>
          )}
          {heard && <p className="mt-1 text-ink-soft">“{heard}”</p>}
          {reply && (
            <p className="mt-2 font-display text-lg font-bold">
              {reply}
              <En className="text-xs">{replyEn}</En>
            </p>
          )}
        </div>
      </section>

      {/* draft read-back card with tap fallback for noisy sites */}
      {(draft || awaiting) && (
        <section className="mt-2 rounded-2xl border-2 border-ink bg-card p-4">
          {draft && <DraftGrid d={draft} changed={changed} />}
          <div className={cn("grid grid-cols-2 gap-3", draft && "mt-4")}>
            <button onClick={() => tapAnswer.current?.("yes")} disabled={!awaiting} className="flex h-16 disabled:opacity-40 items-center justify-center gap-2 rounded-xl bg-paid text-lg font-bold text-white">
              <Check className="size-6" />
              <span>
                {t.yes}
                <En>{en.yes}</En>
              </span>
            </button>
            <button onClick={() => tapAnswer.current?.("no")} disabled={!awaiting} className="flex h-16 disabled:opacity-40 items-center justify-center gap-2 rounded-xl bg-secondary text-lg font-bold">
              <X className="size-6" />
              <span>
                {t.no}
                <En>{en.no}</En>
              </span>
            </button>
          </div>
        </section>
      )}

      {/* the passbook */}
      {!draft && (
        <section className="mt-6">
          <h2 className="mb-1 font-display text-lg font-bold">
            {t.week}
            <En>{en.week}</En>
          </h2>
          {week.length === 0 ? (
            <p className="py-6 text-center text-ink-soft">
              {t.nothing}
              <En>{en.nothing}</En>
            </p>
          ) : (
            <ul className="ledger">
              {week.map((e) => (
                <li key={e.id}>
                  <button onClick={() => (setOpen(e), !flag.get("coach.send") && setCoach(true))} className="flex min-h-16 w-full items-center gap-3 py-2 text-left">
                    <span className="w-20 shrink-0 text-sm text-ink-soft">
                      {dayLabel(e.date, lang)}
                      <En>{dayEn(e.date)}</En>
                    </span>
                    <span className="min-w-0 flex-1 truncate">
                      {e.contractor}{" "}
                      <span className="text-ink-soft">
                        · {e.hours ?? "–"} <Tx hi="घं" en="hrs" />
                      </span>
                    </span>
                    <span className="text-right tabular-nums">
                      <span className="block font-bold text-paid">{rupee(e.paid ?? 0)}</span>
                      {(e.due ?? 0) > 0 && <span className="block text-sm text-owed">−{rupee(e.due ?? 0)}</span>}
                    </span>
                    <StatusStamp s={rowStatus(e)} t={t} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* bottom actions */}
      <nav className="no-print fixed inset-x-0 bottom-0 border-t border-rule bg-paper/95 backdrop-blur">
        <div className="mx-auto grid max-w-md grid-cols-2 gap-3 px-5 py-3">
          <button onClick={recap} className="flex h-14 items-center justify-center gap-2 rounded-xl bg-ink text-lg font-bold text-white">
            <Volume2 className="size-5" />
            <span>
              {t.hisaab}
              <En>{en.hisaab}</En>
            </span>
          </button>
          <Link href="/record" className="flex h-14 items-center justify-center gap-2 rounded-xl border-2 border-ink text-lg font-bold">
            <FileText className="size-5" />
            <span>
              {t.record}
              <En>{en.record}</En>
            </span>
          </Link>
        </div>
      </nav>

      {/* entry sheet */}
      {open && (
        <div className="fixed inset-0 z-20 flex items-end bg-ink/40" onClick={() => setOpen(null)}>
          <div className="mx-auto w-full max-w-md rounded-t-3xl bg-paper p-5 pb-8" onClick={(ev) => ev.stopPropagation()}>
            <div className="flex items-start justify-between">
              <div>
                <p className="font-display text-xl font-bold">
                  {dayLabel(open.date, lang)}
                  <En className="text-xs">{dayEn(open.date)}</En>
                </p>
              </div>
              <button aria-label="बंद करो" onClick={() => setOpen(null)} className="grid size-12 place-items-center rounded-full bg-secondary">
                <X className="size-5" />
              </button>
            </div>
            <div className="mt-4">
              <DraftGrid d={open} changed={[]} />
            </div>
            {coach ? (
              <Coach
                lang={lang}
                onDone={() => {
                  flag.set("coach.send");
                  setCoach(false);
                }}
              />
            ) : (
              <>
                <div className="mt-4 flex justify-center">
                  <StatusStamp s={rowStatus(open)} t={t} big />
                </div>
                {!open.status && (
                  <button onClick={() => sendToContractor(open)} className="mt-4 flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-[#1FA855] text-lg font-bold text-white">
                    <Send className="size-5" />
                    <span>
                      {t.send}
                      <En>{en.send}</En>
                    </span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </main>
  );
}

function DraftGrid({ d, changed }: { d: Partial<Entry>; changed: string[] }) {
  const cells: [string, string, string, keyof Entry][] = [
    ["घंटे", "Hours", d.hours != null ? String(d.hours) : "?", "hours"],
    ["रोज़", "Daily rate", d.rate != null ? rupee(d.rate) : "?", "rate"],
    ["मिले", "Paid", d.paid != null ? rupee(d.paid) : "?", "paid"],
    ["बाकी", "Due", d.due != null ? rupee(d.due) : "?", "due"],
  ];
  return (
    <div>
      {(d.contractor || d.site) && <p className="mb-2 text-center font-bold">{[d.site, d.contractor].filter(Boolean).join(" · ")}</p>}
      <div className="grid grid-cols-4 gap-2 text-center">
        {cells.map(([label, gloss, v, k]) => (
          <div key={k} className={cn("rounded-xl bg-secondary px-1 py-2", changed.includes(k) && "ring-2 ring-hat")}>
            <p className="text-xs text-ink-soft">
              <Tx hi={label} en={gloss} />
            </p>
            <p className={cn("font-display text-xl font-extrabold tabular-nums", k === "due" && (d.due ?? 0) > 0 && "text-owed", v === "?" && "text-ink-soft")}>{v}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function StatusStamp({ s, t, big }: { s: ReturnType<typeof rowStatus>; t: (typeof T)["hi"]; big?: boolean }) {
  if (!s) return <span className="w-14 shrink-0" />;
  const style = { confirmed: "text-paid", disputed: "text-owed", noReply: "text-ink-soft", waiting: "text-hat-deep" }[s];
  return (
    <span className={cn("stamp w-14 shrink-0 text-center text-xs font-bold", style, big && "w-auto px-4 py-1 text-lg")}>
      {t[s]}
      <En className="text-[9px] not-italic">{T.en[s]}</En>
    </span>
  );
}
