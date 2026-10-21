"use client";

import { GraduationCap } from "lucide-react";
import { useT } from "@/lib/i18n/provider";

/** Знак + название платформы. */
export function Logo({ size = "md" }: { size?: "md" | "lg" }) {
  const t = useT();
  const large = size === "lg";
  return (
    <span className="inline-flex items-center gap-2.5">
      <span
        className={
          large
            ? "flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-card"
            : "flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-card"
        }
      >
        <GraduationCap className={large ? "size-6" : "size-5"} aria-hidden />
      </span>
      <span className={large ? "text-xl font-semibold tracking-tight" : "font-semibold tracking-tight"}>{t("common.appName")}</span>
    </span>
  );
}
