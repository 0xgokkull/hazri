"use client";
// First-run tutorial, shown once. Every card is spoken, so a non-reader can follow it.
import { useEffect, useState } from "react";
import { Mic, CheckCheck, Volume2, Send } from "lucide-react";
import { LANGS, speechLocale, type Lang } from "@/lib/i18n";
import { speak } from "@/lib/voice";
import { cn } from "@/lib/utils";
import { En, Tx } from "@/components/gloss";

const STEPS: Record<Exclude<Lang, "en">, { title: string; body: string }[]> = {
  hi: [
    { title: "बोलो, लिखना नहीं", body: "शाम को बड़ा पीला बटन दबाओ और आज का काम बोलो: साइट, ठेकेदार, घंटे, रोज़ कितना, कितने मिले।" },
    { title: "हाज़री दोहराएगी", body: "हाज़री आपकी बात वापस सुनाएगी। सही हो तो “हाँ” बोलो। गलत हो तो “नहीं” बोलो और सिर्फ़ वो हिस्सा दोबारा बोलो।" },
    { title: "हिसाब आपके पास", body: "“हिसाब सुनाओ” दबाओ, किस ठेकेदार का कितना बाकी है सुनो। “रिकॉर्ड निकालो” से तारीख़ वाला कागज़ बनता है, शिकायत में काम आएगा।" },
  ],
  mr: [
    { title: "बोला, लिहायचं नाही", body: "संध्याकाळी मोठं पिवळं बटण दाबा आणि आजचं काम बोला: साइट, मुकादम, तास, रोज किती, किती मिळाले." },
    { title: "हाज़री परत ऐकवेल", body: "हाज़री तुमचं बोलणं परत ऐकवेल. बरोबर असेल तर “हो” म्हणा. चूक असेल तर “नाही” म्हणा आणि फक्त तो भाग पुन्हा बोला." },
    { title: "हिशोब तुमच्याकडे", body: "“हिशोब ऐकवा” दाबा, कोणाकडे किती बाकी आहे ते ऐका. “रेकॉर्ड काढा” ने तारखेसह कागद तयार होतो, तक्रारीत उपयोगी." },
  ],
  bho: [
    { title: "बोलीं, लिखे के ना", body: "साँझ के बड़का पियर बटन दबाईं आ आज के काम बोलीं: साइट, ठेकेदार, घंटा, रोज केतना, केतना मिलल।" },
    { title: "हाज़री दोहराई", body: "हाज़री राउर बात वापस सुनाई। ठीक होखे त “हँ” बोलीं। गलत होखे त “ना” बोलीं आ खाली उहे हिस्सा फेर से बोलीं।" },
    { title: "हिसाब रउरा लगे", body: "“हिसाब सुनाईं” दबाईं, केकरा पर केतना बाकी बा सुनीं। “रिकॉर्ड निकालीं” से तारीख वाला कागज बनी, शिकायत में काम आई।" },
  ],
};
// Same three cards in English, shown small under each for judges.
const STEPS_EN = [
  { title: "Speak, don't type", body: "In the evening, tap the big yellow button and say today's work: site, contractor, hours, daily rate, how much you got." },
  { title: "Hazri repeats it back", body: "Hazri reads back what you said. If it's right, say “yes”. If wrong, say “no” and repeat only that part." },
  { title: "Your balance, with you", body: "Tap “Hear my balance” to hear who owes you how much. “Get my record” makes a dated sheet you can use in a complaint." },
];
const CARDS: Record<Lang, { title: string; body: string }[]> = { ...STEPS, en: STEPS_EN };
const ICONS = [Mic, CheckCheck, Volume2];
const NEXT: Record<Lang, [string, string]> = { hi: ["आगे", "शुरू करो"], mr: ["पुढे", "सुरू करा"], bho: ["आगे", "शुरू करीं"], en: ["Next", "Start"] };

export function Onboarding({ lang, onLang, onDone }: { lang: Lang; onLang: (l: Lang) => void; onDone: () => void }) {
  const [i, setI] = useState(0);
  const [started, setStarted] = useState(false);
  const step = CARDS[lang][i];
  const Icon = ICONS[i];
  const last = i === CARDS[lang].length - 1;

  // Speech needs a user gesture first, so cards start speaking after the first tap.
  useEffect(() => {
    if (started) speak(`${step.title}। ${step.body}`, speechLocale(lang));
  }, [started, step, lang]);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-6 py-8">
      <div role="radiogroup" aria-label="भाषा" className="flex justify-center gap-2">
        {LANGS.map((l) => (
          <button
            key={l.id}
            role="radio"
            aria-checked={lang === l.id}
            onClick={() => (onLang(l.id), setStarted(true))}
            className={cn("rounded-full border-2 px-4 py-2 text-lg font-bold", lang === l.id ? "border-ink bg-ink text-white" : "border-rule")}
          >
            {l.label}
            <En>{l.en}</En>
          </button>
        ))}
      </div>

      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <div className="grid size-36 place-items-center rounded-full bg-hat shadow-[inset_0_-8px_0_var(--hat-deep)]">
          <Icon className="size-16 text-ink" strokeWidth={2.25} />
        </div>
        <h1 className="mt-8 font-display text-4xl font-extrabold leading-tight">{step.title}</h1>
        <En className="text-base">{STEPS_EN[i].title}</En>
        <p className="mt-3 max-w-[30ch] text-lg leading-relaxed text-ink-soft">{step.body}</p>
        <En className="mt-2 max-w-[36ch] text-sm">{STEPS_EN[i].body}</En>
        <button onClick={() => (setStarted(true), speak(`${step.title}। ${step.body}`, speechLocale(lang)))} className="mt-4 inline-flex items-center gap-2 rounded-full bg-secondary px-4 py-2 font-medium">
          <Volume2 className="size-5" /> <Tx hi="सुनो" en="Listen" />
        </button>
      </div>

      <div className="flex items-center gap-4">
        <div className="flex gap-2" aria-hidden>
          {CARDS[lang].map((_, k) => (
            <span key={k} className={cn("h-2 rounded-full transition-all", k === i ? "w-6 bg-ink" : "w-2 bg-rule")} />
          ))}
        </div>
        <button
          onClick={() => (setStarted(true), last ? onDone() : setI(i + 1))}
          className="ml-auto h-14 rounded-xl bg-ink px-8 text-lg font-bold text-white"
        >
          {NEXT[lang][last ? 1 : 0]}
          <En>{last ? "Start" : "Next"}</En>
        </button>
      </div>
    </main>
  );
}

const COACH_EN = "New: a link goes to the contractor on WhatsApp. They tap “Yes, correct” or “No, wrong”, and the answer shows here as a stamp. If they stay silent 7 days, it shows “No reply”. Sending is your choice.";
const COACH: Record<Lang, string> = {
  en: COACH_EN,
  hi: "नया: ठेकेदार को WhatsApp पर एक लिंक जाएगा। वो “हाँ, सही है” या “नहीं, गलत है” दबाएँगे। जवाब यहाँ मुहर बनकर दिखेगा। 7 दिन चुप रहे तो “जवाब नहीं” लिखा जाएगा। भेजना आपकी मर्ज़ी है।",
  mr: "नवीन: मुकादमाला WhatsApp वर एक लिंक जाईल. ते “हाँ, सही है” किंवा “नहीं, गलत है” दाबतील. उत्तर इथे शिक्का म्हणून दिसेल. 7 दिवस उत्तर नसेल तर “उत्तर नाही” लिहिलं जाईल. पाठवणं तुमच्या मर्जीवर.",
  bho: "नया: ठेकेदार के WhatsApp पर एगो लिंक जाई। ऊ “हाँ, सही है” भा “नहीं, गलत है” दबइहें। जवाब इहाँ मुहर बन के देखाई। 7 दिन चुप रहलें त “जवाब ना” लिखाई। भेजल राउर मरजी बा।",
};

/** One-time explainer the first time a worker opens an entry (the contractor-confirm idea is new). */
export function Coach({ lang, onDone }: { lang: Lang; onDone: () => void }) {
  useEffect(() => {
    speak(COACH[lang], speechLocale(lang));
  }, [lang]);
  return (
    <div className="mt-4 rounded-2xl bg-hat/25 p-4">
      <div className="flex gap-3">
        <Send className="mt-1 size-5 shrink-0" />
        <p className="leading-relaxed">
          {COACH[lang]}
          <En className="mt-2 text-xs">{COACH_EN}</En>
        </p>
      </div>
      <button onClick={onDone} className="mt-3 h-12 w-full rounded-xl bg-ink font-bold text-white">
        <Tx hi="समझ गया" en="Got it" />
      </button>
    </div>
  );
}
