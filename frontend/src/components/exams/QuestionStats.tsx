"use client";

import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, BarChart3, CheckCircle2, ChevronDown } from "lucide-react";
import { useMemo, useState } from "react";
import { Alert, Badge, Card, Checkbox, EmptyState, ErrorAlert, Loading, ProgressBar, cx } from "@/components/ui";
import { MathText } from "@/components/ui/MathText";
import { api, unwrap, type Schemas } from "@/lib/api/client";
import { useT } from "@/lib/i18n/provider";

type Item = Schemas["ItemStat"] & { number: number };

const letters = "ABCDEFGH";

/**
 * Статистика вопросов экзамена для учителя: доля верных, индекс различения, выбор вариантов.
 * Подозрительные вопросы (вероятная ошибка в ключе и т.п.) — сверху.
 */
export function QuestionStats({ examId }: { examId: string }) {
  const t = useT();
  const [onlyFlagged, setOnlyFlagged] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const stats = useQuery({
    queryKey: ["exams", examId, "questions"],
    queryFn: () => unwrap(api.GET("/api/exams/{id}/questions", { params: { path: { id: examId } } })),
  });

  const items = useMemo<Item[]>(() => {
    const numbered = (stats.data?.questions ?? []).map((q, i) => ({ ...q, number: i + 1 }));
    // Сначала вопросы с пометками, внутри — по порядку в экзамене.
    return [...numbered.filter((q) => q.flags.length > 0), ...numbered.filter((q) => q.flags.length === 0)];
  }, [stats.data]);

  if (stats.isPending) return <Loading />;
  if (stats.error) return <ErrorAlert error={stats.error} />;
  const { attempts, minAttemptsForFlags } = stats.data;

  if (attempts === 0)
    return (
      <EmptyState icon={BarChart3} title={t("stats.emptyTitle")}>
        {t("stats.emptyText")}
      </EmptyState>
    );

  const flagged = items.filter((q) => q.flags.length > 0);
  const shown = onlyFlagged ? flagged : items;

  return (
    <div className="space-y-4">
      {attempts < minAttemptsForFlags ? (
        <Alert tone="info">{t("stats.fewAttempts", { n: attempts, min: minAttemptsForFlags })}</Alert>
      ) : flagged.length > 0 ? (
        <Alert tone="warning">{t("stats.flaggedSummary", { n: flagged.length })}</Alert>
      ) : (
        <Alert tone="success">{t("stats.allGood", { n: attempts })}</Alert>
      )}

      {flagged.length > 0 && <Checkbox checked={onlyFlagged} onChange={setOnlyFlagged} label={t("stats.onlyFlagged", { n: flagged.length })} />}

      <div className="space-y-2">
        {shown.map((q) => (
          <QuestionRow key={q.questionId} item={q} open={openId === q.questionId} onToggle={() => setOpenId(openId === q.questionId ? null : q.questionId)} />
        ))}
      </div>
    </div>
  );
}

function percentTone(share: number) {
  return share >= 0.7 ? "success" : share >= 0.4 ? "warning" : "danger";
}

function QuestionRow({ item: q, open, onToggle }: { item: Item; open: boolean; onToggle: () => void }) {
  const t = useT();
  const percent = Math.round(q.difficulty * 100);
  const totalChosen = Math.max(1, ...q.options.map((o) => o.chosen));

  return (
    <Card className={cx("p-0", q.flags.length > 0 && "border-warning/40")}>
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-start gap-4 p-4 text-left">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-sm font-semibold tabular-nums">
          {q.number}
        </span>
        <div className="min-w-0 flex-1">
          <p className={cx("text-sm whitespace-pre-wrap", !open && "line-clamp-2")}>
            <MathText text={q.text} />
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted">
            <span>{q.section}</span>
            <span aria-hidden>·</span>
            <span>{t(`enums.questionType.${q.type}`)}</span>
            {q.topic && (
              <>
                <span aria-hidden>·</span>
                <span className="truncate">{q.topic}</span>
              </>
            )}
            {q.flags.map((f) => (
              <Badge key={f} tone="warning" icon={AlertTriangle}>
                {t(`stats.flag.${f}`)}
              </Badge>
            ))}
          </div>
        </div>
        <div className="hidden w-40 shrink-0 sm:block">
          <div className="flex justify-between text-xs text-muted">
            <span>{t("stats.correct")}</span>
            <span className="font-medium text-foreground tabular-nums">{percent}%</span>
          </div>
          <ProgressBar className="mt-1.5" value={q.difficulty} max={1} tone={percentTone(q.difficulty)} />
          {q.discrimination != null && (
            <div className="mt-1.5 flex justify-between text-xs text-muted" title={t("stats.discriminationHint")}>
              <span>{t("stats.discrimination")}</span>
              <span className={cx("tabular-nums", q.discrimination < 0 && "font-medium text-danger")}>{q.discrimination.toFixed(2)}</span>
            </div>
          )}
        </div>
        <ChevronDown className={cx("mt-1 size-4 shrink-0 text-muted transition-transform", open && "rotate-180")} aria-hidden />
      </button>

      {open && (
        <div className="space-y-3 border-t border-border p-4">
          <div className="text-sm sm:hidden">
            {t("stats.correct")}: <span className="font-medium">{percent}%</span>
            {q.discrimination != null && ` · ${t("stats.discrimination")}: ${q.discrimination.toFixed(2)}`}
          </div>
          <div className="text-xs font-medium text-muted">{t("stats.choices")}</div>
          <div className="space-y-2">
            {q.options.map((o, i) => (
              <div key={o.optionId} className="flex items-center gap-3 text-sm">
                <span className="w-4 shrink-0 font-semibold">{letters[i]}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <MathText text={o.text} className="min-w-0 truncate" />
                    {o.isCorrect && <CheckCircle2 className="size-4 shrink-0 text-success" aria-label={t("stats.key")} />}
                  </div>
                  <ProgressBar className="mt-1 h-1.5" value={o.chosen} max={totalChosen} tone={o.isCorrect ? "success" : "neutral"} />
                </div>
                <span className="w-8 shrink-0 text-right text-muted tabular-nums">{o.chosen}</span>
              </div>
            ))}
          </div>
          {q.flags.length > 0 && (
            <ul className="space-y-1 rounded-lg bg-warning/10 p-3 text-sm">
              {q.flags.map((f) => (
                <li key={f} className="flex gap-2">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
                  {t(`stats.flagHint.${f}`)}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Card>
  );
}
