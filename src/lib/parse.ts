// Speech-transcript parser for Hazri. Handles Hinglish / Devanagari / Marathi / Bhojpuri.
// Only erasable TS syntax here so `node --experimental-strip-types` can run it.

export type Entry = {
  date: string; // YYYY-MM-DD
  site: string | null;
  contractor: string | null;
  hours: number | null;
  rate: number | null;
  paid: number | null;
  due: number | null;
};
export type Field = 'hours' | 'rate' | 'paid' | 'contractor' | 'site';
type NumField = 'hours' | 'rate' | 'paid' | 'due';

const set = (s: string) => new Set(s.split(/\s+/).filter(Boolean));
const table = (s: string) => {
  const m = new Map<string, number>();
  for (const pair of s.split(',')) {
    const [v, ...words] = pair.trim().split(/\s+/);
    for (const w of words) m.set(w, Number(v));
  }
  return m;
};

// Spellings are post-normalization: nukta removed, chandrabindu -> anusvara.
const SMALL = table(`
  1 ek one एक, 2 do don two दो दोन, 3 teen tin three तीन, 4 char chaar four चार, 5 paanch panch pach paach five पांच पाच,
  6 chhe chhah chah saha six छह छः छे सहा, 7 saat sat seven सात, 8 aath aat ath eight आठ, 9 nau nou nav nine नौ नऊ,
  10 das daha ten दस दहा, 11 gyarah gyara ग्यारह, 12 barah bara बारह, 13 terah तेरह, 14 chaudah चौदह,
  15 pandrah पंद्रह, 16 solah सोलह, 17 satrah सत्रह, 18 atharah अठारह, 19 unnis उन्नीस,
  20 bees bis vees बीस वीस, 25 pachees pachchis पच्चीस, 30 tees tis तीस, 40 chalis chaalis chalees चालीस,
  50 pachaas pachas pannas पचास पन्नास, 60 साठ, 70 sattar सत्तर, 80 assi ainshi अस्सी ऐंशी, 90 nabbe navvad नब्बे नव्वद`);
const FRAC = table(`1.5 dedh ded deed डेढ दीड, 2.5 dhai dhaai adhai adhaai adich adeech ढाई अढाई अडीच`);
const MUL = table(`100 sau shambhar shembhar hundred सौ शंभर, 1000 hazaar hazar hajar hajaar thousand हजार, 100000 lakh लाख`);
const MOD = table(`
  0.25 sava savva sawa sawva सवा सव्वा, 0.5 saade sade saadhe sadhe साढे साडे,
  -0.25 paune pone paun pavne pawne paavne पौने पावणे पावने`);

const KW: Record<NumField, Set<string>> = {
  hours: set('ghante ghanta ghantey ghante ghanto hours hour hrs hr taas tas आवर्स ऑवर्स हॉर्स हावर्स आवर ऑवर घंटे घंटा घण्टे घंटों तास'),
  rate: set('roz rozana roj roja rojana daily day rate wage डे डेली dihadi dihari hajri haziri majuri mazdoori pagar रोज रोजाना हाजरी दिहाडी मजदूरी पगार'),
  paid: set('mile mila mili milal milala milale milali diye diya diye paid got received पेड पैड गॉट मिले मिला मिली मिळाले मिळाला मिळाली मिलल दिए दिये दिया'),
  due: set('baaki baki baqi bacha bache udhaar udhar rahile due balance pending remaining ड्यू बैलेंस बाकी बचा बचे उधार राहिले'),
};
const CONTRACTOR_KW = set('thekedar thekedaar thekadar thekedaar contractor कॉन्ट्रैक्टर कॉन्ट्रेक्टर कांट्रेक्टर mukadam mukaddam maistry mistry mestri ठेकेदार मुकादम मिस्त्री');
const SITE_KW = set('site sait saait साइट साईट');
const LOC = set('pe par pa la me mein पे पर ला में मध्ये');
const WORK = set('kaam kam work worked काम');
const DATE_OFFSET = table(`0 aaj aj today टुडे आज, 1 kal kel yesterday येस्टरडे कल काल, 2 parso parson परसों परवा`);
const HONORIFIC = set('ji jee sahab saheb sahib bhai bhau seth sir जी साहब साहेब भाई भाऊ सेठ');
const NEG = set('nahi nahin nai nahi nako नहीं नही नाही नको');
const STOP = set(`kaam kam kiya kiye kia kela kel kelam keli kele kaile kailen kaini kailin ke ka ki ko ne se saath saathe sath pe par la me mein
  aur ani and hai tha the main mai mi maine mera maza mere hum humne wala wale vala rupaye rupaya rupay rupees rupee rs paisa
  paise aaj aj kal parso parson with at on today yesterday i my worked work for a an the of to was is it some
  रस रुपीज फॉर वर्किंग वर्क्ड मी माय सम आई टुडे येस्टरडे
  काम किया किये केले केला केली केलं केल कइलीं कइनी कइले के का की को ने से साथ पे पर ला में और आणि है था मैं मी मैंने रुपये रुपए रुपया पैसा पैसे आज कल काल परसों`);

function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-़ͯ]/g, '') // Latin accents, Devanagari nukta
    .replace(/ँ/g, 'ं') // chandrabindu -> anusvara
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x966))
    .replace(/(\d),(?=\d)/g, '$1') // 1,200
    .replace(/[^\p{L}\p{N}\p{M}\s.]/gu, ' ') // punctuation, ₹, danda
    .replace(/(?<!\d)\.|\.(?!\d)/g, ' ')
    .replace(/(\d)(?=[^\d\s.])/gu, '$1 ') // 700rs, 8ghante
    .replace(/([^\d\s.])(?=\d)/gu, '$1 ');
}
const tokenize = (s: string) => normalize(s).split(/\s+/).filter(Boolean);

type Atom = { n?: number; mul?: number; mod?: number; digit?: boolean };

function atoms(t: string): Atom[] | null {
  if (/^\d+(\.\d+)?$/.test(t)) return [{ n: Number(t), digit: true }];
  if (SMALL.has(t)) return [{ n: SMALL.get(t) }];
  if (FRAC.has(t)) return [{ n: FRAC.get(t) }];
  if (MUL.has(t)) return [{ mul: MUL.get(t) }];
  if (MOD.has(t)) return [{ mod: MOD.get(t) }];
  // Marathi "<n>she" = n hundred: saatshe, सातशे, दीडशे, dodshe
  const she = t.match(/^(.+?)(she|शे)$/);
  if (she) {
    if (she[1] === 'dod') return [{ n: 1.5 }, { mul: 100 }];
    const a = atoms(she[1]);
    if (a && a.every((x) => x.n !== undefined && !x.digit)) return [...a, { mul: 100 }];
  }
  // Fused modifier: साडेसातशे, पावणेदोनशे
  for (const [m, v] of MOD) {
    if (t.length > m.length && t.startsWith(m)) {
      const rest = atoms(t.slice(m.length));
      if (rest) return [{ mod: v }, ...rest];
    }
  }
  return null;
}

function evalAtoms(as: Atom[]): number | null {
  let total = 0, cur = 0, mod = 0, seen = false;
  for (const a of as) {
    if (a.mod !== undefined) mod = a.mod;
    else if (a.n !== undefined) { cur += a.n; seen = true; }
    else if (a.mul !== undefined) {
      const base = (cur || 1) + mod;
      mod = 0; seen = true;
      if (a.mul >= 1000) { total += base * a.mul; cur = 0; } else cur = base * a.mul;
    }
  }
  if (!seen) return null;
  if (mod && cur) cur += mod; // "saade aath" = 8.5
  return Math.round((total + cur) * 100) / 100;
}

type NumRun = { value: number; start: number; end: number };

// Contiguous number-word runs. A new digit token after a number starts a new run ("200 300" are two numbers).
function numberRuns(low: string[]): NumRun[] {
  const runs: NumRun[] = [];
  let i = 0;
  while (i < low.length) {
    const first = atoms(low[i]);
    if (!first) { i++; continue; }
    const start = i;
    const run: Atom[] = [];
    while (i < low.length) {
      const a = atoms(low[i]);
      if (!a) break;
      const last = run[run.length - 1];
      if (run.length && a[0].digit && last && last.mul === undefined && last.mod === undefined) break;
      run.push(...a);
      i++;
    }
    const value = evalAtoms(run);
    if (value !== null) runs.push({ value, start, end: i - 1 });
  }
  return runs;
}

export function parseNumberWords(s: string): number | null {
  const runs = numberRuns(tokenize(s).map((t) => t.toLowerCase()));
  return runs.length ? runs[0].value : null;
}

const isKw = (t: string) =>
  CONTRACTOR_KW.has(t) || SITE_KW.has(t) || Object.values(KW).some((k) => k.has(t));
const display = (t: string) =>
  /^[a-z]/i.test(t) ? t[0].toUpperCase() + t.slice(1).toLowerCase() : t.normalize('NFC');

// Up to 2 name words walking away from index `from` in direction `dir`, skipping honorifics.
function nameNear(toks: string[], low: string[], from: number, dir: 1 | -1): string | null {
  const out: string[] = [];
  for (let i = from; i >= 0 && i < low.length && out.length < 2; i += dir) {
    const t = low[i];
    if (HONORIFIC.has(t)) continue;
    if (STOP.has(t) || isKw(t) || atoms(t) || DATE_OFFSET.has(t) || NEG.has(t)) break;
    out.push(display(toks[i]));
  }
  if (dir === -1) out.reverse();
  return out.length ? out.join(' ') : null;
}

function ymd(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

type Item = { kind: 'num'; value: number; pos: number } | { kind: 'kw'; field: NumField; pos: number; neg: boolean };

// Pair adjacent number/keyword items. numFirst: "700 roz"; otherwise "mile 300".
function pairUp(items: Item[], numFirst: boolean, used: Set<number>): [number, number][] {
  const pairs: [number, number][] = [];
  for (let j = 0; j + 1 < items.length; j++) {
    const a = items[j], b = items[j + 1];
    if (used.has(j) || used.has(j + 1)) continue;
    const ok = numFirst ? a.kind === 'num' && b.kind === 'kw' : a.kind === 'kw' && b.kind === 'num';
    if (ok) { pairs.push(numFirst ? [j + 1, j] : [j, j + 1]); used.add(j); used.add(j + 1); }
  }
  return pairs;
}

export function parseEntry(text: string, today: Date = new Date()): Partial<Entry> & { date: string } {
  const toks = tokenize(text);
  const low = toks.map((t) => t.toLowerCase());

  let offset = 0;
  for (const t of low) if (DATE_OFFSET.has(t)) { offset = DATE_OFFSET.get(t)!; break; }
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
  const out: Partial<Entry> & { date: string } = { date: ymd(d) };

  // Build ordered items: number runs and numeric-field keywords.
  const items: Item[] = numberRuns(low).map((r) => ({ kind: 'num' as const, value: r.value, pos: r.start }));
  for (let i = 0; i < low.length; i++) {
    const t = low[i], next = low[i + 1];
    let field: NumField | undefined;
    if ((t === 'per' || t === 'prati') && (next === 'day' || next === 'din')) { field = 'rate'; i++; }
    else if (t === 'din' && (next === 'ka' || next === 'ke' || next === 'ki')) { field = 'rate'; i++; }
    else field = (Object.keys(KW) as NumField[]).find((f) => KW[f].has(t));
    if (field) items.push({ kind: 'kw', field, pos: i, neg: NEG.has(low[i - 1]) || NEG.has(low[i - 2]) });
  }
  items.sort((a, b) => a.pos - b.pos);

  const tryA = pairUp(items, true, new Set()).length;
  const tryB = pairUp(items, false, new Set()).length;
  const numFirst = tryA >= tryB;
  const used = new Set<number>();
  const pairs = [...pairUp(items, numFirst, used), ...pairUp(items, !numFirst, used)];
  pairs.sort((a, b) => a[1] - b[1]);
  for (const [k, n] of pairs) {
    const kw = items[k] as Extract<Item, { kind: 'kw' }>;
    out[kw.field] = (items[n] as Extract<Item, { kind: 'num' }>).value;
  }
  // "kuch nahi mila" = explicitly got nothing
  if (out.paid === undefined && items.some((it) => it.kind === 'kw' && it.field === 'paid' && it.neg)) out.paid = 0;

  for (let i = 0; i < low.length; i++) {
    if (out.contractor === undefined && CONTRACTOR_KW.has(low[i])) {
      const name = nameNear(toks, low, i - 1, -1) ?? nameNear(toks, low, i + 1, 1);
      if (name) out.contractor = name;
    }
    if (out.site === undefined && SITE_KW.has(low[i])) {
      const name = nameNear(toks, low, i - 1, -1);
      if (name) out.site = name;
    }
  }
  if (out.site === undefined) {
    for (let i = 0; i < low.length; i++) {
      const t = low[i];
      // "Wakad pe kaam", "aaj Wakad la", "वाकडला काम"
      const fused = /^(.+)ला$/.exec(t);
      const viaLoc = LOC.has(low[i + 1] ?? '') && (WORK.has(low[i + 2] ?? '') || DATE_OFFSET.has(low[i - 1] ?? ''));
      if (viaLoc && !STOP.has(t) && !isKw(t) && !atoms(t) && !DATE_OFFSET.has(t)) { out.site = display(toks[i]); break; }
      if (fused && WORK.has(low[i + 1] ?? '')) { out.site = fused[1].normalize('NFC'); break; }
    }
  }

  if (out.due === undefined && out.rate != null && out.paid != null) out.due = out.rate - out.paid;
  return out;
}

const YES = set('haan haa ha han haanji hanji ji sahi theek thik barobar ho hoy yes yeah yep yup sure ok okay correct right यस येस ओके हां हा हो होय सही ठीक बरोबर जी');
const NO = set('nahi nahin nai nako galat no nope wrong chuk नो नहीं नही नाही नको गलत चूक');

export function parseYesNo(text: string): 'yes' | 'no' | null {
  const low = tokenize(text).map((t) => t.toLowerCase());
  if (low.some((t) => NO.has(t))) return 'no'; // "theek nahi" is a no
  if (low.some((t) => YES.has(t))) return 'yes';
  return null;
}

export function parseFieldOnly(text: string, field: Field): Partial<Entry> {
  const heard: Partial<Entry> = parseEntry(text);
  delete heard.date;
  if (heard[field] !== undefined) return heard;
  if (field === 'contractor' || field === 'site') {
    const toks = tokenize(text);
    const low = toks.map((t) => t.toLowerCase());
    const name = nameNear(toks, low, low.findIndex((t) => !HONORIFIC.has(t) && !STOP.has(t)), 1);
    return name ? { ...heard, [field]: name } : heard;
  }
  const n = parseNumberWords(text);
  return n === null ? heard : { ...heard, [field]: n };
}

export function checkMath(e: Partial<Entry>): boolean {
  if (e.rate == null || e.paid == null || e.due == null) return true;
  return e.rate - e.paid === e.due;
}

export function missingFields(e: Partial<Entry>): Field[] {
  return (['contractor', 'rate', 'paid'] as const).filter((f) => e[f] == null);
}
