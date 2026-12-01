// Contractor replies (confirmed / disputed) keyed by entry id.
// shortcut: JSON file on disk. On Vercel only /tmp is writable and it resets on cold starts, so replies can
// be lost there; move to a real store (Vercel Blob / Postgres) before real workers rely on it.
import { promises as fs } from "fs";
import path from "path";

const FILE = process.env.VERCEL ? "/tmp/hazri-confirm.json" : path.join(process.cwd(), ".data", "confirm.json");
type Store = Record<string, { status: "confirmed" | "disputed"; at: number }>;

const read = async (): Promise<Store> => JSON.parse(await fs.readFile(FILE, "utf8").catch(() => "{}"));

export async function GET(req: Request) {
  const ids = (new URL(req.url).searchParams.get("ids") ?? "").split(",").filter(Boolean).slice(0, 200);
  const all = await read();
  return Response.json(Object.fromEntries(ids.filter((id) => all[id]).map((id) => [id, all[id].status])));
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const id = typeof body?.id === "string" ? body.id.slice(0, 64) : "";
  const status = body?.status;
  if (!/^[\w-]+$/.test(id) || (status !== "confirmed" && status !== "disputed")) return Response.json({ error: "bad request" }, { status: 400 });
  const all = await read();
  // First answer wins: a later tap (or someone else with the link) cannot flip it.
  if (all[id]) return Response.json({ ok: true, status: all[id].status });
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  all[id] = { status, at: Date.now() };
  await fs.writeFile(FILE, JSON.stringify(all));
  return Response.json({ ok: true, status });
}
