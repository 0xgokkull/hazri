"use client";
// Browser speech in and out. No API keys: Chrome/Edge/Safari Web Speech API + speechSynthesis.

type Rec = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  start(): void;
  abort(): void;
  stop(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string; confidence: number }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};

const Ctor = () =>
  typeof window === "undefined"
    ? undefined
    : ((window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec }).SpeechRecognition ??
      (window as unknown as { webkitSpeechRecognition?: new () => Rec }).webkitSpeechRecognition);

// Brave ships the API but blocks Google's speech service, so it always fails with "network".
export const canListen = () => !!Ctor() && !(typeof navigator !== "undefined" && "brave" in navigator);

export type Heard = { text: string; confidence: number; alternatives: string[] };
export type ListenError = "no-speech" | "not-allowed" | "network" | "aborted" | "unsupported" | "other";

let current: Rec | null = null;

/** One utterance. Resolves when the speaker pauses. */
export function listen(lang: string, onInterim?: (t: string) => void): Promise<Heard> {
  const C = Ctor();
  if (!C) return Promise.reject<Heard>("unsupported");
  current?.abort();
  const r = new C();
  current = r;
  r.lang = lang;
  r.interimResults = true;
  r.maxAlternatives = 3;
  r.continuous = false;
  return new Promise((resolve, reject) => {
    let best: Heard | null = null;
    r.onresult = (e) => {
      const res = e.results[e.results.length - 1];
      const alts = Array.from(res);
      if (res.isFinal) best = { text: alts[0].transcript, confidence: alts[0].confidence, alternatives: alts.map((a) => a.transcript) };
      else onInterim?.(Array.from(e.results).map((x) => x[0].transcript).join(" "));
    };
    r.onerror = (e) => {
      const map: Record<string, ListenError> = { "no-speech": "no-speech", "not-allowed": "not-allowed", "service-not-allowed": "not-allowed", "audio-capture": "not-allowed", "language-not-supported": "unsupported", network: "network", aborted: "aborted" };
      reject(map[e.error] ?? "other");
    };
    r.onend = () => {
      if (current === r) current = null;
      if (best) resolve(best);
      else reject("no-speech");
    };
    r.start();
  });
}

export const stopListening = () => current?.stop();
/** Cancel without a result; the pending listen() rejects with "aborted", which callers treat as silent. */
export const abortListening = () => current?.abort();

// Chrome returns [] from getVoices() until "voiceschanged" fires, so keep a live cache.
let voices: SpeechSynthesisVoice[] = [];
if (typeof window !== "undefined" && "speechSynthesis" in window) {
  const loadVoices = () => (voices = window.speechSynthesis.getVoices());
  loadVoices();
  window.speechSynthesis.addEventListener?.("voiceschanged", loadVoices);
}

/** Call synchronously inside a tap: iOS only allows speech that starts from a user gesture. */
export function primeSpeech() {
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.speak(new SpeechSynthesisUtterance(""));
}

const synth = () => (typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null);
export const isSpeaking = () => !!synth()?.speaking;
/** Stop talking now. A pending speak() resolves, so the voice flow simply moves on. */
export const stopSpeaking = () => synth()?.cancel();

/** Speak and resolve when finished. Picks a voice for the exact locale when the device has one. */
export function speak(text: string, lang: string): Promise<void> {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return Promise.resolve();
  const synth = window.speechSynthesis;
  synth.cancel();
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    u.rate = 0.92;
    u.voice = voices.find((v) => v.lang === lang) ?? voices.find((v) => v.lang.startsWith(lang.slice(0, 2))) ?? voices.find((v) => v.lang === "hi-IN") ?? null;
    // Chrome sometimes never fires onend. The fallback still waits while audio is playing, because
    // opening the mic early would let it hear our own "सही है?" and take it as the worker's yes.
    let finished = false;
    const done = () => { if (!finished) { finished = true; clearTimeout(t); clearTimeout(cap); resolve(); } };
    const t = setTimeout(function check() {
      if (synth.speaking) setTimeout(check, 200);
      else done();
    }, 2500 + text.length * 150);
    const cap = setTimeout(done, 30_000);
    u.onend = done;
    u.onerror = done;
    synth.speak(u);
  });
}

/**
 * Live mic level 0..1 for the visualiser, captured with the browser's noise suppression
 * and echo cancellation on. Returns a stop function.
 */
export async function micLevel(onLevel: (l: number) => void): Promise<() => void> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { noiseSuppression: true, echoCancellation: true, autoGainControl: true },
  });
  const ctx = new AudioContext();
  const an = ctx.createAnalyser();
  an.fftSize = 512;
  ctx.createMediaStreamSource(stream).connect(an);
  const buf = new Uint8Array(an.fftSize);
  let raf = 0;
  const tick = () => {
    an.getByteTimeDomainData(buf);
    let sum = 0;
    for (const v of buf) sum += ((v - 128) / 128) ** 2;
    onLevel(Math.min(1, Math.sqrt(sum / buf.length) * 4));
    raf = requestAnimationFrame(tick);
  };
  tick();
  return () => {
    cancelAnimationFrame(raf);
    stream.getTracks().forEach((t) => t.stop());
    ctx.close();
  };
}
