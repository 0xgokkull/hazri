"use client";
// The worker's passbook lives on their own phone (localStorage). Nothing leaves it unless
// they choose to send one entry to the contractor.
import type { Entry } from "./parse";

export type Status = "confirmed" | "disputed";
export type Saved = Entry & { id: string; createdAt: number; sentAt?: number; status?: Status };

const KEY = "hazri.entries.v1";

export const load = (): Saved[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]");
  } catch {
    return [];
  }
};
export const save = (all: Saved[]) => localStorage.setItem(KEY, JSON.stringify(all));

export const flag = {
  get: (k: string) => typeof window !== "undefined" && localStorage.getItem(`hazri.${k}`),
  set: (k: string, v = "1") => localStorage.setItem(`hazri.${k}`, v),
  del: (k: string) => localStorage.removeItem(`hazri.${k}`),
};

const day = 86_400_000;
// Local calendar date (a late-night entry in India must not land on the UTC day).
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// Speech may return "Sharma" one day and "शर्मा" the next. Compare consonant skeletons across scripts.
// shortcut: rough transliteration, good for common surnames; upgrade to a real transliterator if names collide.
const DEV: Record<string, string> = { क: "k", ख: "k", ग: "g", घ: "g", च: "c", छ: "c", ज: "j", झ: "j", ट: "t", ठ: "t", ड: "d", ढ: "d", ण: "n", त: "t", थ: "t", द: "d", ध: "d", न: "n", प: "p", फ: "f", ब: "b", भ: "b", म: "m", य: "y", र: "r", ल: "l", ळ: "l", व: "v", श: "s", ष: "s", स: "s", ह: "h" };
export const nameKey = (n: string) =>
  [...n.toLowerCase()]
    .map((c) => DEV[c] ?? c)
    .join("")
    .replace(/sh/g, "s").replace(/ch/g, "c").replace(/[tdkgbp]h/g, (m) => m[0]).replace(/w/g, "v").replace(/z/g, "j").replace(/ph/g, "f")
    .replace(/[^a-z]/g, "")
    .replace(/[aeiouh]/g, "");

/** Reuse the spelling already in the passbook when a new entry names the same contractor. */
export const canonicalName = (name: string | null, all: Saved[], field: "contractor" | "site" = "contractor") =>
  (name && all.find((e) => e[field] && nameKey(e[field]!) === nameKey(name))?.[field]) || name;

/** Demo seed: Ramesh's last two weeks with Sharma thekedar at Wakad. */
export function seed(): Saved[] {
  const rows: [number, number, number, number][] = [
    // [days ago, hours, rate, paid]
    [13, 9, 700, 700],
    [11, 9, 700, 200],
    [10, 8, 700, 300],
    [9, 9, 700, 0],
    [6, 9, 700, 0],
    [4, 10, 700, 200],
    [2, 9, 700, 0],
  ];
  const now = Date.now();
  return rows.map(([ago, hours, rate, paid], i) => ({
    id: crypto.randomUUID(),
    createdAt: now - ago * day,
    date: iso(new Date(now - ago * day)),
    site: "वाकड",
    contractor: "शर्मा",
    hours,
    rate,
    paid,
    due: rate - paid,
    ...(i === 1 ? { sentAt: now - 10 * day, status: "confirmed" as const } : {}),
    ...(i === 3 ? { sentAt: now - 8 * day } : {}),
  }));
}

export type Balance = { contractor: string; owed: number; since: string | null };

/**
 * Per contractor: owed = Σ rate − Σ paid (an extra payment one day settles older dues).
 * `since` = the date the running balance last went from settled to owing.
 */
export function balances(all: Saved[]): Balance[] {
  const by = new Map<string, Saved[]>();
  for (const e of all) {
    if (!e.contractor) continue;
    const k = nameKey(e.contractor) || e.contractor;
    by.set(k, [...(by.get(k) ?? []), e]);
  }
  return [...by].map(([, rows]) => {
    const contractor = rows[0].contractor!;
    rows.sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
    let owed = 0;
    let since: string | null = null;
    for (const r of rows) {
      const before = owed;
      owed += (r.rate ?? 0) - (r.paid ?? 0);
      if (before <= 0 && owed > 0) since = r.date;
      if (owed <= 0) since = null;
    }
    return { contractor, owed, since };
  });
}

export const daysSince = (date: string) => Math.max(0, Math.round((Date.parse(iso(new Date())) - Date.parse(date)) / day));

/** Status shown on a row: contractor's answer, or "no reply" once 7 days pass. */
export function rowStatus(e: Saved): "confirmed" | "disputed" | "noReply" | "waiting" | null {
  if (e.status) return e.status;
  if (!e.sentAt) return null;
  return Date.now() - e.sentAt > 7 * day ? "noReply" : "waiting";
}

/** Base64url of the minimal entry the contractor needs to see. */
export function shareToken(e: Saved, worker: string) {
  const json = JSON.stringify({ id: e.id, w: worker, c: e.contractor, s: e.site, d: e.date, h: e.hours, r: e.rate, p: e.paid });
  return btoa(String.fromCharCode(...new TextEncoder().encode(json))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function readToken(t: string) {
  const b = atob(t.replace(/-/g, "+").replace(/_/g, "/"));
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(b, (c) => c.charCodeAt(0)))) as {
    id: string; w: string; c: string | null; s: string | null; d: string; h: number | null; r: number | null; p: number | null;
  };
}
