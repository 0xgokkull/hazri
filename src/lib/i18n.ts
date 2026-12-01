// Spoken + shown phrases. Written in Devanagari so the hi-IN / mr-IN voices pronounce them right.
// Bhojpuri has no browser speech locale, so it listens and speaks through hi-IN with Bhojpuri wording.
import type { Field } from "./parse";

export type Lang = "hi" | "mr" | "bho" | "en";

export const LANGS: { id: Lang; label: string; en: string; speech: string }[] = [
  { id: "hi", label: "हिंदी", en: "Hindi", speech: "hi-IN" },
  { id: "mr", label: "मराठी", en: "Marathi", speech: "mr-IN" },
  { id: "bho", label: "भोजपुरी", en: "Bhojpuri", speech: "hi-IN" },
  { id: "en", label: "English", en: "English", speech: "en-IN" },
];

export const speechLocale = (l: Lang) => LANGS.find((x) => x.id === l)!.speech;

type Readback = { hours?: number | null; rate?: number | null; paid?: number | null; due?: number | null; contractor?: string | null };

const parts = (e: Readback, w: { h: string; roz: string; mile: string; baaki: string }) =>
  [
    e.contractor && e.contractor,
    e.hours != null && `${e.hours} ${w.h}`,
    e.rate != null && `${e.rate} ${w.roz}`,
    e.paid != null && `${e.paid} ${w.mile}`,
    e.due != null && `${e.due} ${w.baaki}`,
  ]
    .filter(Boolean)
    .join(", ");

export const T = {
  hi: {
    tapToSpeak: "बटन दबाओ और बोलो",
    listening: "सुन रहा हूँ…",
    example: "जैसे: “आज वाकड साइट, शर्मा ठेकेदार, 9 घंटे, 700 रोज़, 200 मिले”",
    readback: (e: Readback) => `${parts(e, { h: "घंटे", roz: "रुपये रोज़", mile: "मिले", baaki: "बाकी" })}। सही है?`,
    yes: "हाँ, सही",
    no: "नहीं, गलत",
    saved: "लिख लिया।",
    whichWrong: "कौन सा गलत है? जैसे बोलो: “मिले 300”",
    ask: { contractor: "ठेकेदार का नाम क्या है?", rate: "रोज़ का कितना तय था?", paid: "कितने रुपये मिले?", site: "कौन सी साइट?", hours: "कितने घंटे?" } as Record<Field, string>,
    noisy: "शोर ज़्यादा है, दोबारा बोलिए।",
    notUnderstood: "समझ नहीं आया। ऐसे बोलिए: शर्मा ठेकेदार, 9 घंटे, 700 रोज़, 200 मिले।",
    again: "दोबारा बोलिए।",
    mathOff: "हिसाब नहीं मिल रहा। बाकी कितना है, दोबारा बोलिए।",
    owes: (c: string, amt: number, days: number) => `${c} ठेकेदार के ${amt} रुपये बाकी हैं, ${days} दिन से।`,
    clear: "किसी का कुछ बाकी नहीं है।",
    nothing: "अभी कोई हिसाब नहीं है। बटन दबाकर आज का काम बोलो।",
    hisaab: "हिसाब सुनाओ",
    record: "रिकॉर्ड निकालो",
    send: "ठेकेदार से पक्का कराओ",
    owedLabel: "कुल बाकी",
    week: "इस हफ़्ते",
    confirmed: "पक्का",
    disputed: "मना किया",
    noReply: "जवाब नहीं",
    waiting: "भेजा",
    noSupport: "इस ब्राउज़र में आवाज़ नहीं चलती। Chrome में खोलिए।",
    offline: "नेट नहीं है। नेट आने पर बोलिए, पुराना हिसाब यहीं सुरक्षित है।",
    denied: "माइक की इजाज़त दीजिए, तभी आवाज़ सुन पाऊँगा।",
    switchAsk: "आप हिंदी में बोल रहे हैं। हिंदी में बदल दूँ?",
    switched: "ठीक है, अब हिंदी में।",
  },
  mr: {
    tapToSpeak: "बटण दाबा आणि बोला",
    listening: "ऐकतोय…",
    example: "उदा: “आज वाकड साइट, पाटील मुकादम, 8 तास, 700 रोज, 200 मिळाले”",
    readback: (e: Readback) => `${parts(e, { h: "तास", roz: "रुपये रोज", mile: "मिळाले", baaki: "बाकी" })}. बरोबर आहे?`,
    yes: "हो, बरोबर",
    no: "नाही, चूक",
    saved: "लिहून घेतलं.",
    whichWrong: "काय चुकलं? असं बोला: “मिळाले 300”",
    ask: { contractor: "मुकादमाचं नाव काय?", rate: "रोजचा किती ठरला होता?", paid: "किती रुपये मिळाले?", site: "कोणती साइट?", hours: "किती तास?" } as Record<Field, string>,
    noisy: "आवाज जास्त आहे, पुन्हा बोला.",
    notUnderstood: "समजलं नाही. असं बोला: पाटील मुकादम, 8 तास, 700 रोज, 200 मिळाले.",
    again: "पुन्हा बोला.",
    mathOff: "हिशोब जुळत नाही. बाकी किती आहे, पुन्हा बोला.",
    owes: (c: string, amt: number, days: number) => `${c} यांच्याकडे ${amt} रुपये बाकी आहेत, ${days} दिवसांपासून.`,
    clear: "कोणाकडेही काही बाकी नाही.",
    nothing: "अजून काही हिशोब नाही. बटण दाबून आजचं काम बोला.",
    hisaab: "हिशोब ऐकवा",
    record: "रेकॉर्ड काढा",
    send: "मुकादमाकडून पक्का करा",
    owedLabel: "एकूण बाकी",
    week: "या आठवड्यात",
    confirmed: "पक्का",
    disputed: "नाकारलं",
    noReply: "उत्तर नाही",
    waiting: "पाठवलं",
    noSupport: "या ब्राउझरमध्ये आवाज चालत नाही. Chrome मध्ये उघडा.",
    offline: "नेट नाही. नेट आल्यावर बोला, जुना हिशोब इथेच सुरक्षित आहे.",
    denied: "माइकची परवानगी द्या, तरच आवाज ऐकू येईल.",
    switchAsk: "तुम्ही मराठीत बोलताय. मराठी करू का?",
    switched: "ठीक आहे, आता मराठीत.",
  },
  bho: {
    tapToSpeak: "बटन दबाईं आ बोलीं",
    listening: "सुनत बानी…",
    example: "जइसे: “आज वाकड साइट, शर्मा ठेकेदार, 9 घंटा, 700 रोज, 200 मिलल”",
    readback: (e: Readback) => `${parts(e, { h: "घंटा", roz: "रुपया रोज", mile: "मिलल", baaki: "बाकी" })}। ठीक बा?`,
    yes: "हँ, ठीक बा",
    no: "ना, गलत बा",
    saved: "लिख लिहनी।",
    whichWrong: "का गलत बा? अइसे बोलीं: “मिलल 300”",
    ask: { contractor: "ठेकेदार के नाम का ह?", rate: "रोज के केतना तय रहे?", paid: "केतना रुपया मिलल?", site: "कवन साइट?", hours: "केतना घंटा?" } as Record<Field, string>,
    noisy: "हल्ला ढेर बा, फेर से बोलीं।",
    notUnderstood: "बुझाइल ना। अइसे बोलीं: शर्मा ठेकेदार, 9 घंटा, 700 रोज, 200 मिलल।",
    again: "फेर से बोलीं।",
    mathOff: "हिसाब ना मिलत बा। बाकी केतना बा, फेर से बोलीं।",
    owes: (c: string, amt: number, days: number) => `${c} ठेकेदार पर ${amt} रुपया बाकी बा, ${days} दिन से।`,
    clear: "केहू पर कुछ बाकी नइखे।",
    nothing: "अबहीं कवनो हिसाब नइखे। बटन दबा के आज के काम बोलीं।",
    hisaab: "हिसाब सुनाईं",
    record: "रिकॉर्ड निकालीं",
    send: "ठेकेदार से पक्का कराईं",
    owedLabel: "कुल बाकी",
    week: "एह हफ्ता",
    confirmed: "पक्का",
    disputed: "मना कइलें",
    noReply: "जवाब ना",
    waiting: "भेजल",
    noSupport: "एह ब्राउज़र में आवाज ना चली। Chrome में खोलीं।",
    offline: "नेट नइखे। नेट आवे पर बोलीं, पुरान हिसाब इहें सुरक्षित बा।",
    denied: "माइक के इजाजत दीं, तबे आवाज सुन पाइब।",
    switchAsk: "रउआ भोजपुरी में बोलत बानी। भोजपुरी कर दीं?",
    switched: "ठीक बा, अब भोजपुरी में।",
  },
  // English: a full language, and also the small meanings shown under the other languages for judges.
  en: {
    tapToSpeak: "Tap the button and speak",
    listening: "Listening…",
    example: "e.g. “Today Wakad site, Sharma contractor, 9 hours, 700 a day, got 200”",
    readback: (e: Readback) => `${parts(e, { h: "hours", roz: "rupees a day", mile: "paid", baaki: "due" })}. Correct?`,
    yes: "Yes, correct",
    no: "No, wrong",
    saved: "Saved.",
    whichWrong: "What is wrong? Say e.g. “paid 300”",
    ask: { contractor: "What is the contractor's name?", rate: "What was the daily rate?", paid: "How much were you paid?", site: "Which site?", hours: "How many hours?" } as Record<Field, string>,
    noisy: "Too noisy, please say it again.",
    notUnderstood: "I didn't get that. Say it like: Sharma contractor, 9 hours, 700 a day, got 200.",
    again: "Please say it again.",
    mathOff: "The numbers don't add up. How much is due? Say it again.",
    owes: (c: string, amt: number, days: number) => `${c} owes you ₹${amt}, for ${days} days.`,
    clear: "Nobody owes you anything.",
    nothing: "No records yet. Tap the button and speak today's work.",
    hisaab: "Hear my balance",
    record: "Get my record",
    send: "Ask contractor to confirm",
    owedLabel: "Total owed to you",
    week: "This week",
    confirmed: "Confirmed",
    disputed: "Disputed",
    noReply: "No reply",
    waiting: "Sent",
    noSupport: "Voice input doesn't work in this browser (Brave and some others block it). Open this link in Google Chrome.",
    offline: "Can't reach the speech service. Check the internet and try again; your old records are safe here.",
    denied: "Please allow the microphone so I can hear you.",
    switchAsk: "You're speaking English. Switch to English?",
    switched: "Okay, English from now on.",
  },
} satisfies Record<Lang, unknown>;

// Words that point to one language. Shared words (आज, ठेकेदार, रोज, site) are left out on purpose.
const MARKERS: Record<Lang, string[]> = {
  hi: "घंटे मिले मिला मिली नहीं हाँ हां है था किया दिए दिया ghante mile mila mili nahin haan hai tha kiya diye diya".split(" "),
  mr: "तास मिळाले मिळाला मिळाली मुकादम आहे केलं केला होय नाही शंभर काल दीड अडीच पावणे आणि मध्ये taas tas milale milala mukadam aahe ahe kela hoy shambhar ani".split(" "),
  bho: "घंटा मिलल कइलीं कइनी कइले बा बानी केतना हँ ghanta milal kaile kailin kaini ba bani ketna".split(" "),
  en: "today yesterday hours hour paid got received rupees per day daily due balance pending worked working for yes correct wrong hundred thousand the my me टुडे येस्टरडे आवर्स ऑवर्स हॉर्स हावर्स आवर ऑवर पेड पैड गॉट डे यस येस करेक्ट फॉर वर्किंग वर्क्ड माय मी रुपीज बैलेंस ड्यू कॉन्ट्रैक्टर कॉन्ट्रेक्टर कांट्रेक्टर हंड्रेड थाउजेंड".split(" "),
};

/** Which language this sentence is in, or null when it isn't clear. Needs 2+ marker words and a clear winner. */
export function detectLang(text: string): Lang | null {
  const words = text.toLowerCase().split(/[^\p{L}\p{M}]+/u).filter(Boolean);
  const score = (Object.keys(MARKERS) as Lang[]).map((l) => [l, words.filter((w) => MARKERS[l].includes(w)).length] as const).sort((a, b) => b[1] - a[1]);
  return score[0][1] >= 2 && score[0][1] > score[1][1] ? score[0][0] : null;
}
