// shortcut: English subtitles so hackathon judges can read the Hindi UI; set GLOSS = false for real workers.
import { cn } from "@/lib/utils";

export const GLOSS = true;

// The app's current language, set on every render of the main screen. In English mode the glosses would repeat it.
let uiLang = "hi";
export const setUiLang = (l: string) => {
  uiLang = l;
};

/** Small English meaning shown under a Hindi/Marathi/Bhojpuri label. */
export function En({ children, className }: { children: React.ReactNode; className?: string }) {
  if (!GLOSS || !children || uiLang === "en") return null;
  return (
    <span lang="en" className={cn("gloss block font-sans text-[11px] font-normal italic leading-tight opacity-70", className)}>
      {children}
    </span>
  );
}

/** A fixed label: English alone in English mode, otherwise the local word with its English meaning under it. */
export function Tx({ hi, en }: { hi: string; en: string }) {
  return uiLang === "en" ? <>{en}</> : <>{hi}<En>{en}</En></>;
}
