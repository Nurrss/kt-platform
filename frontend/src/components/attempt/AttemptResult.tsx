"use client";

import Link from "next/link";
import { Badge, Button, Card } from "@/components/ui";
import type { Schemas } from "@/lib/api/client";
import { useHref, useT } from "@/lib/i18n/provider";

export function AttemptResult({ title, result }: { title: string; result: Schemas["ExamResult"] }) {
  const t = useT();
  const href = useHref();
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <Card className="text-center">
        <div className="text-sm text-muted">{t("attempt.resultTitle")}</div>
        <div className="mt-1 text-lg font-semibold">{title}</div>
        <div className="my-4 text-4xl font-bold">
          {result.score} <span className="text-xl text-muted">/ {result.maxScore}</span>
        </div>
        <Badge tone={result.passed ? "success" : "danger"}>{result.passed ? t("attempt.passed") : t("attempt.failed")}</Badge>
      </Card>
      <Card>
        <div className="mb-3 font-semibold">{t("attempt.sectionsTitle")}</div>
        <div className="space-y-3">
          {result.sections.map((s) => (
            <div key={s.title}>
              <div className="flex justify-between text-sm">
                <span>{s.title}</span>
                <span className={s.passed ? "font-medium" : "font-medium text-danger"}>
                  {s.score} / {s.maxScore} {!s.passed && `· ${t("attempt.sectionFailed")}`}
                </span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-background">
                <div
                  className={s.passed ? "h-full bg-success" : "h-full bg-danger"}
                  style={{ width: `${s.maxScore ? (s.score / s.maxScore) * 100 : 0}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </Card>
      <div className="text-center">
        <Link href={href("/student")}>
          <Button variant="secondary">{t("attempt.backToList")}</Button>
        </Link>
      </div>
    </div>
  );
}
