"use client";
// What the contractor opens from WhatsApp: one entry, two big buttons, no login.
import { useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import { readToken } from "@/lib/store";
import { En, setUiLang } from "@/components/gloss";

type E = ReturnType<typeof readToken>;
const rupee = (n: number | null) => `₹${(n ?? 0).toLocaleString("en-IN")}`;

export default function ContractorPage() {
  const [e, setE] = useState<E | null>(null);
  const [bad, setBad] = useState(false);
  const [done, setDone] = useState<"confirmed" | "disputed" | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- URL is browser-only
      setE(readToken(new URLSearchParams(location.search).get("t") ?? ""));
    } catch {
      setBad(true);
    }
  }, []);

  const answer = async (status: "confirmed" | "disputed") => {
    const r = await fetch("/api/confirm", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: e!.id, status }) });
    const res = r.ok ? await r.json().catch(() => null) : null;
    if (res?.status) setDone(res.status);
    else setFailed(true);
  };

  setUiLang("hi"); // a Hindi document: keep its English notes even if the app is in English
  if (bad) return <p className="p-8 text-center">यह लिंक अधूरा है। मज़दूर से दोबारा भेजने को कहिए।<En>This link is incomplete. Ask the worker to send it again.</En></p>;
  if (!e) return null;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-6 py-10">
      <p className="font-display text-2xl font-extrabold">
        हाज़री<En>= “attendance”</En>
      </p>
      <h1 className="mt-6 font-display text-3xl font-extrabold leading-tight">
        {e.w} ने यह हिसाब भेजा है
        <En className="text-sm">{e.w} sent you this work record</En>
      </h1>
      <p className="mt-1 text-ink-soft">
        {new Intl.DateTimeFormat("hi-IN", { dateStyle: "full" }).format(new Date(e.d))}
        {e.s && ` · ${e.s} साइट`}
        <En>
          {new Intl.DateTimeFormat("en-IN", { dateStyle: "full" }).format(new Date(e.d))}
          {e.s && ` · ${e.s} site`}
        </En>
      </p>

      <dl className="mt-6 grid grid-cols-3 gap-2 text-center">
        {[
          ["घंटे", "Hours", e.h ?? "–"],
          ["रोज़", "Daily rate", rupee(e.r)],
          ["दिए", "You paid", rupee(e.p)],
        ].map(([k, g, v]) => (
          <div key={k} className="rounded-xl bg-card py-3">
            <dt className="text-sm text-ink-soft">
              {k}
              <En>{g}</En>
            </dt>
            <dd className="font-display text-2xl font-extrabold tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-center text-lg">
        बाकी <b className="text-owed">{rupee((e.r ?? 0) - (e.p ?? 0))}</b>
        <En>Still due</En>
      </p>

      {done ? (
        <p className={`stamp mx-auto mt-10 px-6 py-2 font-display text-2xl font-bold ${done === "confirmed" ? "text-paid" : "text-owed"}`}>
          {done === "confirmed" ? "पक्का किया" : "मना किया"}
          <En className="text-sm not-italic">{done === "confirmed" ? "Confirmed" : "Disputed"}</En>
        </p>
      ) : (
        <div className="mt-auto grid gap-3 pt-10">
          <button onClick={() => answer("confirmed")} className="flex h-16 items-center justify-center gap-2 rounded-xl bg-paid text-xl font-bold text-white">
            <Check className="size-6" />
            <span>
              हाँ, सही है<En className="text-xs">Yes, this is correct</En>
            </span>
          </button>
          <button onClick={() => answer("disputed")} className="flex h-16 items-center justify-center gap-2 rounded-xl border-2 border-ink text-xl font-bold">
            <X className="size-6" />
            <span>
              नहीं, गलत है<En className="text-xs">No, this is wrong</En>
            </span>
          </button>
          {failed && <p className="text-center font-bold text-owed">जवाब नहीं गया। नेट देखकर फिर दबाइए।<En>Reply not sent. Check your internet and tap again.</En></p>}
          <p className="text-center text-sm text-ink-soft">आपका जवाब सिर्फ़ इस मज़दूर के रिकॉर्ड में जुड़ेगा।<En>{"Your answer is added only to this worker's record."}</En></p>
        </div>
      )}
    </main>
  );
}
