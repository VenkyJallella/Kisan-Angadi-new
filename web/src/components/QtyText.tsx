"use client";

import type { Unit } from "@/lib/types";
import { useQtyLabel } from "./Qty";

export function QtyText({ count, unit }: { count: number; unit: Unit }) {
  const label = useQtyLabel();
  return <>{label(count, unit)}</>;
}
