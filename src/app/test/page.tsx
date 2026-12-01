"use client";
// Hidden stress test. The samples are transcripts in the shape Chrome returns for each kind of
// recording (clean, site noise, Marathi-Hindi mix, Bhojpuri, tricky numbers). "Live" runs your own voice.
import { useState } from "react";
import { Mic, Volume2 } from "lucide-react";
import { parseEntry, type Entry } from "@/lib/parse";
import { listen, speak } from "@/lib/voice";

type Want = Pick<Entry, "contractor" | "hours" | "rate" | "paid">;
const S: { kind: string; lang: string; text: string; want: Want }[] = [
  { kind: "साफ़", lang: "hi-IN", text: "Aaj Wakad site, Sharma thekedar, 9 ghante, 700 roz, 200 mile", want: { contractor: "Sharma", hours: 9, rate: 700, paid: 200 } },
  { kind: "साफ़, देवनागरी", lang: "hi-IN", text: "आज वाकड साइट शर्मा ठेकेदार 9 घंटे 700 रोज 200 मिले", want: { contractor: "शर्मा", hours: 9, rate: 700, paid: 200 } },
  { kind: "साइट का शोर", lang: "hi-IN", text: "आज वाकड साइट शर्मा ठेकेदार नौ घंटे 700 रोज़ हां 200 मिले", want: { contractor: "शर्मा", hours: 9, rate: 700, paid: 200 } },
  { kind: "साइट का शोर, टूटा", lang: "hi-IN", text: "शर्मा ठेकेदार 700 रोज मिले", want: { contractor: "शर्मा", hours: null, rate: 700, paid: null } },
  { kind: "मराठी-हिंदी मिक्स", lang: "mr-IN", text: "आज वाकड ला काम केलं पाटील मुकादम 8 तास 700 रोज 200 मिळाले", want: { contractor: "पाटील", hours: 8, rate: 700, paid: 200 } },
  { kind: "मराठी अंक", lang: "mr-IN", text: "पाटील मुकादम साडेसातशे रोज दीडशे मिळाले", want: { contractor: "पाटील", hours: null, rate: 750, paid: 150 } },
  { kind: "भोजपुरी", lang: "hi-IN", text: "aaj kaam kaile Sharma thekedar ke saathe 8 ghanta 600 rozana paisa mila 300", want: { contractor: "Sharma", hours: 8, rate: 600, paid: 300 } },
  { kind: "कठिन अंक", lang: "hi-IN", text: "kal Hinjewadi site Patil thekedar aath ghante saade saat sau roz dedh sau mile", want: { contractor: "Patil", hours: 8, rate: 750, paid: 150 } },
  { kind: "कठिन अंक", lang: "hi-IN", text: "Sharma thekedar paune do sau mile dhai sau baaki 425 roz", want: { contractor: "Sharma", hours: null, rate: 425, paid: 175 } },
  { kind: "उल्टा क्रम", lang: "hi-IN", text: "mile 300 rate 650 ghante 10 Yadav thekedar", want: { contractor: "Yadav", hours: 10, rate: 650, paid: 300 } },
];

const amountOk = (g: Partial<Entry>, w: Want) => (g.rate ?? null) === w.rate && (g.paid ?? null) === w.paid;

export default function TestPage() {
  const [live, setLive] = useState<{ text: string; conf: number; got: Partial<Entry> } | null>(null);
  const [lang, setLang] = useState("hi-IN");
  // Fixed "today": dates are not scored, and prerender may not read the clock.
  const rows = S.map((s) => ({ ...s, got: parseEntry(s.text, new Date("2026-01-01")) }));
  const pct = (f: (r: (typeof rows)[number]) => boolean) => Math.round((rows.filter(f).length / rows.length) * 100);
  const score = {
    amount: pct((r) => amountOk(r.got, r.want)),
    hours: pct((r) => (r.got.hours ?? null) === r.want.hours),
    contractor: pct((r) => (r.got.contractor ?? null) === r.want.contractor),
  };

  const runLive = async () => {
    try {
      const h = await listen(lang);
      setLive({ text: h.text, conf: h.confidence, got: parseEntry(h.text) });
    } catch (e) {
      setLive({ text: `(${String(e)})`, conf: 0, got: {} });
    }
  };

  return (
    <main className="mx-auto w-full max-w-5xl px-5 py-8">
      <h1 className="font-display text-3xl font-extrabold">Stress test</h1>
      <p className="text-ink-soft">10 samples through the same parser the app uses. Accuracy is exact match per field.</p>

      <div className="mt-6 grid grid-cols-3 gap-3">
        {Object.entries(score).map(([k, v]) => (
          <div key={k} className="rounded-2xl bg-card p-4">
            <p className="text-ink-soft">{k}</p>
            <p className={`font-display text-4xl font-extrabold ${v === 100 ? "text-paid" : "text-owed"}`}>{v}%</p>
          </div>
        ))}
      </div>

      <div className="mt-6 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b-2 border-ink">
              <th className="py-2 pr-2">Kind</th><th className="pr-2">Heard</th><th className="pr-2">Extracted</th><th className="pr-2">Expected</th><th>OK</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const ok = amountOk(r.got, r.want) && (r.got.hours ?? null) === r.want.hours && (r.got.contractor ?? null) === r.want.contractor;
              const fmt = (e: Partial<Entry>) => `${e.contractor ?? "–"} · ${e.hours ?? "–"}h · ₹${e.rate ?? "–"} · mile ₹${e.paid ?? "–"}`;
              return (
                <tr key={i} className="border-b border-rule align-top">
                  <td className="py-2 pr-2 whitespace-nowrap">
                    <button aria-label="play sample" onClick={() => speak(r.text, r.lang)} className="mr-1 inline-grid size-7 place-items-center rounded-full bg-secondary align-middle">
                      <Volume2 className="size-4" />
                    </button>
                    {r.kind}
                  </td>
                  <td className="pr-2">{r.text}</td>
                  <td className="pr-2 tabular-nums">{fmt(r.got)}</td>
                  <td className="pr-2 tabular-nums text-ink-soft">{fmt(r.want)}</td>
                  <td className={ok ? "font-bold text-paid" : "font-bold text-owed"}>{ok ? "✓" : "✗"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <section className="mt-10 rounded-2xl border-2 border-ink p-5">
        <h2 className="font-display text-xl font-bold">Live: your own voice, real noise</h2>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <select value={lang} onChange={(e) => setLang(e.target.value)} className="h-12 rounded-xl border-2 border-ink bg-transparent px-3">
            <option value="hi-IN">hi-IN</option>
            <option value="mr-IN">mr-IN</option>
          </select>
          <button onClick={runLive} className="inline-flex h-12 items-center gap-2 rounded-xl bg-hat px-5 font-bold">
            <Mic className="size-5" /> Speak one entry
          </button>
        </div>
        {live && (
          <pre className="mt-4 overflow-x-auto rounded-xl bg-card p-3 text-sm">{JSON.stringify({ heard: live.text, confidence: live.conf, extracted: live.got }, null, 2)}</pre>
        )}
      </section>
    </main>
  );
}
