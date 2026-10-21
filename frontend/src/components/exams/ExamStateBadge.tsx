"use client";

import { CircleCheck, CircleDot, Clock } from "lucide-react";
import { Badge } from "@/components/ui";
import type { Schemas } from "@/lib/api/client";
import { useT } from "@/lib/i18n/provider";

const look = {
  open: { tone: "success", icon: CircleDot },
  upcoming: { tone: "primary", icon: Clock },
  closed: { tone: "neutral", icon: CircleCheck },
} as const;

export function ExamStateBadge({ state }: { state: Schemas["ExamState"] }) {
  const t = useT();
  const { tone, icon } = look[state];
  return (
    <Badge tone={tone} icon={icon}>
      {t(`enums.examState.${state}`)}
    </Badge>
  );
}
