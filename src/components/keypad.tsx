"use client";
// 4-digit PIN pad. Big keys, no keyboard. A seized phone shouldn't open the passbook.
import { useState } from "react";
import { Delete, Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import { En } from "@/components/gloss";

export function Keypad({ title, en, onDone, onUnlock, onCancel }: { title: string; en?: string; onDone: (pin: string) => boolean; onUnlock: () => void; onCancel?: () => void }) {
  const [pin, setPin] = useState("");
  const [wrong, setWrong] = useState(false);
  const press = (k: string) => {
    const next = (pin + k).slice(0, 4);
    setPin(next);
    setWrong(false);
    if (next.length === 4) {
      if (onDone(next)) onUnlock();
      else {
        setWrong(true);
        setPin("");
      }
    }
  };
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xs flex-col items-center justify-center gap-8 px-6">
      <Lock className="size-10" />
      <p className="text-center font-display text-2xl font-bold">
        {title}
        <En className="text-sm">{en}</En>
      </p>
      <div className={cn("flex gap-4", wrong && "animate-[shake_.3s]")} aria-live="polite" aria-label={`${pin.length} of 4`}>
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={cn("size-4 rounded-full border-2 border-ink", i < pin.length && "bg-ink", wrong && "border-owed")} />
        ))}
      </div>
      <div className="grid w-full grid-cols-3 gap-3">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((k) => (
          <button key={k} onClick={() => press(k)} className="h-16 rounded-2xl bg-card font-display text-3xl font-bold shadow-sm">
            {k}
          </button>
        ))}
        <button onClick={onCancel} className={cn("h-16 rounded-2xl text-ink-soft", !onCancel && "invisible")}>
          वापस
          <En>Back</En>
        </button>
        <button onClick={() => press("0")} className="h-16 rounded-2xl bg-card font-display text-3xl font-bold shadow-sm">
          0
        </button>
        <button aria-label="मिटाओ" onClick={() => setPin(pin.slice(0, -1))} className="grid h-16 place-items-center rounded-2xl">
          <Delete className="size-7" />
        </button>
      </div>
    </main>
  );
}
