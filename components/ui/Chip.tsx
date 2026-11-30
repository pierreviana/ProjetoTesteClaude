import type { ReactNode } from "react";

export type ChipTone = "neutral" | "success" | "brand";

export interface ChipProps {
  tone?: ChipTone;
  children: ReactNode;
}

const tones: Record<ChipTone, string> = {
  neutral: "bg-white text-gray-600 ring-gray-200",
  success: "bg-green-50 text-green-700 ring-green-100",
  brand: "bg-brand-soft text-brand ring-brand-soft",
};

/** Pill tag (status, unit, attributes). */
export function Chip({ tone = "neutral", children }: ChipProps) {
  return (
    <span className={`inline-flex items-center rounded-full px-3 py-1 font-display text-xs font-medium ring-1 ring-inset ${tones[tone]}`}>
      {children}
    </span>
  );
}
