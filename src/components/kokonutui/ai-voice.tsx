"use client";

/**
 * Adapted for Hazri from AI Voice by @kokonutui (21st.dev / kokonutui.com, MIT).
 * Kept: the rAF waveform that writes transforms straight to bars, and the ring that
 * swells with the voice. Changed: controlled by the parent, fed by a real mic level,
 * no review/playback step, and a large hard-hat button.
 */

import { Mic, Square, Volume2, Loader2 } from "lucide-react";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

export type OrbState = "idle" | "listening" | "thinking" | "speaking";

const BAR_COUNT = 40;
const BAR_IDS = Array.from({ length: BAR_COUNT }, (_, i) => `bar-${i}`);
const REST = 0.1;
const SAMPLE_MS = 60;

export default function AI_Voice({
  state,
  level = 0,
  label,
  onPress,
  compact,
  className,
}: {
  compact?: boolean;
  state: OrbState;
  level?: number;
  label: string;
  onPress: () => void;
  className?: string;
}) {
  const barRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const ringRef = useRef<HTMLSpanElement>(null);
  const levelRef = useRef(level);
  useEffect(() => {
    levelRef.current = level;
  }, [level]);

  const active = state === "listening" || state === "speaking";

  useEffect(() => {
    const bars = barRefs.current;
    const ring = ringRef.current;
    if (!active || !ring) {
      bars.forEach((b) => b && (b.style.transform = `scaleY(${REST})`));
      if (ring) ring.style.transform = "scale(1)";
      return;
    }
    const samples = BAR_IDS.map(() => REST);
    let last = performance.now();
    let acc = 0;
    let smooth = 0;
    let frame = 0;
    const tick = (now: number) => {
      acc += Math.min(now - last, 100);
      last = now;
      while (acc >= SAMPLE_MS) {
        acc -= SAMPLE_MS;
        // While Hazri speaks there is no mic; a soft synthetic pulse shows it is talking.
        const v = state === "speaking" ? 0.25 + 0.35 * Math.abs(Math.sin(now / 140)) * Math.random() : levelRef.current;
        samples.shift();
        samples.push(Math.max(REST, Math.min(1, v)));
      }
      bars.forEach((b, i) => b && (b.style.transform = `scaleY(${samples[i].toFixed(3)})`));
      smooth += ((samples.at(-1) ?? REST) - smooth) * 0.2;
      ring.style.transform = `scale(${(1 + smooth * 0.45).toFixed(3)})`;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active, state]);

  const Icon = state === "listening" ? Square : state === "thinking" ? Loader2 : state === "speaking" ? Volume2 : Mic;

  return (
    <div className={cn("flex flex-col items-center", compact ? "gap-2" : "gap-5", className)}>
      <div className="relative">
        <span
          ref={ringRef}
          aria-hidden
          className={cn(
            "pointer-events-none absolute -inset-5 rounded-full bg-hat/35 transition-opacity duration-300",
            active ? "opacity-100" : "opacity-0"
          )}
        />
        <button
          type="button"
          onClick={onPress}
          aria-label={label}
          aria-pressed={state === "listening"}
          className={cn(
            "relative grid place-items-center transition-[width,height]", compact ? "size-24" : "size-44",
            " rounded-full bg-hat text-ink",
            "shadow-[inset_0_-10px_0_var(--hat-deep),0_14px_30px_-12px_rgb(18_38_58/0.55)]",
            "transition-[transform,box-shadow] duration-150 active:translate-y-1 active:shadow-[inset_0_-4px_0_var(--hat-deep),0_6px_14px_-8px_rgb(18_38_58/0.55)]",
            "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ink/40",
            state === "listening" && "bg-[#FFC928]"
          )}
        >
          <Icon aria-hidden className={cn(compact ? "size-10" : "size-16", "stroke-[2.25]", state === "thinking" && "animate-spin", state === "listening" && "fill-current size-12")} />
        </button>
      </div>
      <div aria-hidden className={cn("flex w-64", compact ? "h-6" : "h-10", " items-center justify-center gap-[3px]")}>
        {BAR_IDS.map((id, i) => (
          <span
            key={id}
            ref={(el) => {
              barRefs.current[i] = el;
            }}
            className={cn("h-full w-[3px] rounded-full transition-colors", active ? "bg-ink/70" : "bg-ink/15")}
            style={{ transform: `scaleY(${REST})` }}
          />
        ))}
      </div>
    </div>
  );
}
