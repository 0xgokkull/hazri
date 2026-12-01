// shortcut: English subtitles so hackathon judges can read the Hindi UI; set GLOSS = false for real workers.
import { cn } from "@/lib/utils";

export const GLOSS = true;

/** Small English meaning shown under a Hindi/Marathi/Bhojpuri label. */
export function En({ children, className }: { children: React.ReactNode; className?: string }) {
  if (!GLOSS || !children) return null;
  return (
    <span lang="en" className={cn("gloss block font-sans text-[11px] font-normal italic leading-tight opacity-70", className)}>
      {children}
    </span>
  );
}
