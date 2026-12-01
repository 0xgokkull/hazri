"use client";
// Printable dated record. "Save as PDF" in the print dialog produces the PDF.
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";
import { balances, flag, load, rowStatus, type Saved } from "@/lib/store";
import { Keypad } from "@/components/keypad";
import { En, setUiLang } from "@/components/gloss";

const rupee = (n: number | null) => `₹${(n ?? 0).toLocaleString("en-IN")}`;
const STATUS = { confirmed: "ठेकेदार ने पक्का किया", disputed: "ठेकेदार ने मना किया", noReply: "7 दिन से जवाब नहीं", waiting: "भेजा, जवाब बाकी" } as const;
const STATUS_EN = { confirmed: "Contractor confirmed", disputed: "Contractor disputed", noReply: "No reply in 7 days", waiting: "Sent, awaiting reply" } as const;
const HEAD: [string, string][] = [["तारीख़", "Date"], ["साइट", "Site"], ["ठेकेदार", "Contractor"], ["घंटे", "Hours"], ["रोज़", "Daily rate"], ["मिले", "Paid"], ["बाकी", "Due"], ["पुष्टि", "Confirmation"], ["दर्ज किया", "Logged at"]];

export default function RecordPage() {
  const [rows, setRows] = useState<Saved[] | null>(null);
  const [locked, setLocked] = useState(false);
  // Mount-time read of browser-only storage; reading during render would break hydration.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRows(load().sort((a, b) => a.date.localeCompare(b.date)));
    setLocked(!!flag.get("pin") && !sessionStorage.getItem("hazri.open"));
  }, []);
  setUiLang("hi"); // a Hindi document: keep its English notes even if the app is in English
  if (!rows) return null;
  if (locked) return <Keypad title="PIN" en="Enter your PIN" onDone={(p) => p === flag.get("pin")} onUnlock={() => (sessionStorage.setItem("hazri.open", "1"), setLocked(false))} />;
  const owed = balances(rows).filter((b) => b.owed > 0);

  return (
    <main className="mx-auto w-full max-w-3xl px-5 py-6 print:max-w-none print:px-0">
      <div className="no-print mb-6 flex items-center justify-between">
        <Link href="/" className="inline-flex h-12 items-center gap-2 rounded-xl bg-secondary px-4 font-bold">
          <ArrowLeft className="size-5" />
          <span>
            वापस<En>Back</En>
          </span>
        </Link>
        <button onClick={() => print()} className="inline-flex h-12 items-center gap-2 rounded-xl bg-ink px-5 font-bold text-white">
          <Printer className="size-5" />
          <span>
            PDF बनाओ<En>Make PDF</En>
          </span>
        </button>
      </div>

      <h1 className="font-display text-3xl font-extrabold">
        मज़दूरी का निजी रिकॉर्ड<En className="text-sm">Private wage record</En>
      </h1>
      <p className="text-ink-soft">
        {flag.get("name") || "रमेश"} · बनाया: {new Intl.DateTimeFormat("hi-IN", { dateStyle: "long", timeStyle: "short" }).format(new Date())}
        <En>Made on {new Intl.DateTimeFormat("en-IN", { dateStyle: "long", timeStyle: "short" }).format(new Date())}</En>
      </p>

      {owed.length > 0 && (
        <p className="mt-4 text-lg">
          बाकी:{" "}
          {owed.map((b) => (
            <b key={b.contractor} className="mr-3 text-owed">
              {b.contractor} {rupee(b.owed)} ({b.since} से)
            </b>
          ))}
          <En className="text-sm">Due (contractor, amount, since date)</En>
        </p>
      )}

      <div className="mt-6 overflow-x-auto print:overflow-visible">
      <table className="w-full border-collapse whitespace-nowrap text-left text-sm">
        <thead>
          <tr className="border-b-2 border-ink">
            {HEAD.map(([h, g]) => (
              <th key={h} className="py-2 pr-2 font-bold">
                {h}
                <En>{g}</En>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((e) => {
            const s = rowStatus(e);
            return (
              <tr key={e.id} className="border-b border-rule">
                <td className="py-2 pr-2 tabular-nums">{e.date}</td>
                <td className="pr-2">{e.site ?? "–"}</td>
                <td className="pr-2">{e.contractor ?? "–"}</td>
                <td className="pr-2 tabular-nums">{e.hours ?? "–"}</td>
                <td className="pr-2 tabular-nums">{rupee(e.rate)}</td>
                <td className="pr-2 tabular-nums">{rupee(e.paid)}</td>
                <td className="pr-2 tabular-nums">{rupee(e.due)}</td>
                <td className="pr-2">
                  {s ? STATUS[s] : "–"}
                  <En>{s && STATUS_EN[s]}</En>
                </td>
                <td className="tabular-nums text-ink-soft">{new Date(e.createdAt).toLocaleString("en-IN")}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      </div>

      <p className="mt-8 border-t border-rule pt-4 text-sm text-ink-soft">
        यह मज़दूर का अपना रखा हुआ निजी रिकॉर्ड है, जिसे उसने उसी दिन आवाज़ से दर्ज किया। यह कानूनी दस्तावेज़ नहीं है। लेबरलाइन या श्रम कार्यालय में शिकायत के साथ सहायक के रूप में दिखाया जा सकता है।
        <br />
        This is the worker&apos;s own record, logged by voice on the dates shown. It is not a legal document.
      </p>
    </main>
  );
}
