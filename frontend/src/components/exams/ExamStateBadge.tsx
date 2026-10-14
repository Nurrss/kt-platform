"use client";

import { Badge } from "@/components/ui";
import type { Schemas } from "@/lib/api/client";
import { useT } from "@/lib/i18n/provider";

export function ExamStateBadge({ state }: { state: Schemas["ExamState"] }) {
  const t = useT();
  const tone = state === "open" ? "success" : state === "upcoming" ? "primary" : "neutral";
  return <Badge tone={tone}>{t(`enums.examState.${state}`)}</Badge>;
}
