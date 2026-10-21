"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Alert, Badge, Button, Card, cx } from "@/components/ui";
import type { Schemas } from "@/lib/api/client";
import { useFormatDate, useHref, useT } from "@/lib/i18n/provider";

type View = Schemas["AttemptViewDto"];
type ReviewQuestion = Schemas["ReviewQuestionDto"];
type Question = Schemas["StudentQuestionDto"] & { section: string };

const letters = "ABCDEFGH";

/**
 * Итог экзамена для студента: общий балл, разделы, темы и разбор ответов.
 * Правильные ответы приходят с сервера только после окончания экзамена (если учитель разрешил) —
 * до этого студент видит лишь свой ответ и полученный балл, как в отчёте ЕНТ.
 */
export function AttemptResult({ view }: { view: View }) {
  const t = useT();
  const href = useHref();
  const result = view.result!;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Card className="text-center">
        <div className="text-sm text-muted">{t("attempt.resultTitle")}</div>
        <div className="mt-1 text-lg font-semibold">{view.examTitle}</div>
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
              <div className="flex justify-between gap-2 text-sm">
                <span>{s.title}</span>
                <span className={cx("shrink-0 font-medium", !s.passed && "text-danger")}>
                  {s.score} / {s.maxScore} {!s.passed && `· ${t("attempt.sectionFailed")}`}
                </span>
              </div>
              <Bar value={s.score} max={s.maxScore} tone={s.passed ? "success" : "danger"} />
            </div>
          ))}
        </div>
      </Card>

      {view.review && <TopicsCard topics={view.review.topics} />}
      {view.review && <AnswersCard view={view} review={view.review} />}

      <div className="text-center">
        <Link href={href("/student")}>
          <Button variant="secondary">{t("attempt.backToList")}</Button>
        </Link>
      </div>
    </div>
  );
}

function Bar({ value, max, tone }: { value: number; max: number; tone: "success" | "danger" | "warning" }) {
  const color = { success: "bg-success", danger: "bg-danger", warning: "bg-warning" }[tone];
  return (
    <div className="mt-1 h-2 overflow-hidden rounded-full bg-background">
      <div className={cx("h-full", color)} style={{ width: `${max ? (value / max) * 100 : 0}%` }} />
    </div>
  );
}

/** Статистика по темам — сразу видно, что подтянуть перед ЕНТ. */
function TopicsCard({ topics }: { topics: Schemas["TopicScore"][] }) {
  const t = useT();
  const sections = [...new Set(topics.map((x) => x.section))];
  // Если ни у одного вопроса нет темы — таблица ничего не добавит к разделам выше.
  if (topics.every((x) => !x.topic)) return null;

  return (
    <Card>
      <div className="mb-3 font-semibold">{t("attempt.topicsTitle")}</div>
      <div className="space-y-5">
        {sections.map((section) => (
          <div key={section}>
            {sections.length > 1 && <div className="mb-2 text-xs font-medium text-muted">{section}</div>}
            <div className="space-y-3">
              {topics
                .filter((x) => x.section === section)
                .map((x) => {
                  const percent = x.maxScore ? Math.round((x.score / x.maxScore) * 100) : 0;
                  const tone = percent >= 70 ? "success" : percent >= 40 ? "warning" : "danger";
                  return (
                    <div key={x.topic ?? ""}>
                      <div className="flex justify-between gap-3 text-sm">
                        <span className={cx(!x.topic && "text-muted")}>{x.topic ?? t("attempt.noTopic")}</span>
                        <span className="shrink-0 tabular-nums">
                          {x.score} / {x.maxScore} <span className="text-muted">· {percent}%</span>
                        </span>
                      </div>
                      <Bar value={x.score} max={x.maxScore} tone={tone} />
                    </div>
                  );
                })}
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

/** Сетка номеров вопросов (цвет — сколько баллов получено); по нажатию — разбор вопроса. */
function AnswersCard({ view, review }: { view: View; review: Schemas["AttemptReviewDto"] }) {
  const t = useT();
  const formatDate = useFormatDate();
  const [openId, setOpenId] = useState<string | null>(null);

  const questions = useMemo(() => {
    const byId = new Map<string, Question>();
    for (const s of view.sections) for (const q of s.questions) byId.set(q.id, { ...q, section: s.title });
    return byId;
  }, [view.sections]);

  const sections = view.sections.map((s) => s.title);
  const open = review.questions.find((q) => q.questionId === openId);

  return (
    <Card>
      <div className="mb-1 font-semibold">{t("attempt.reviewTitle")}</div>
      <p className="mb-4 text-sm text-muted">
        {review.answersRevealed
          ? t("attempt.answersRevealed")
          : review.answersAvailableAt
            ? t("attempt.answersAt", { date: formatDate(review.answersAvailableAt) })
            : t("attempt.answersHidden")}
      </p>

      <div className="space-y-4">
        {sections.map((section) => (
          <div key={section}>
            <div className="mb-2 text-xs font-medium text-muted">{section}</div>
            <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-10">
              {review.questions
                .filter((r) => questions.get(r.questionId)?.section === section)
                .map((r) => (
                  <button
                    key={r.questionId}
                    type="button"
                    onClick={() => setOpenId(openId === r.questionId ? null : r.questionId)}
                    aria-pressed={openId === r.questionId}
                    title={t("attempt.score", { a: r.score, b: r.maxScore })}
                    className={cx(
                      "h-10 rounded-md border text-sm font-medium",
                      r.score === r.maxScore
                        ? "border-success/40 bg-success/15 text-success"
                        : r.score > 0
                          ? "border-warning/40 bg-warning/15 text-warning"
                          : "border-danger/40 bg-danger/10 text-danger",
                      openId === r.questionId && "ring-2 ring-primary",
                    )}
                  >
                    {r.number}
                  </button>
                ))}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-3 text-xs text-muted">
        <Legend className="bg-success/40" label={t("attempt.legendFull")} />
        <Legend className="bg-warning/40" label={t("attempt.legendPartial")} />
        <Legend className="bg-danger/30" label={t("attempt.legendZero")} />
      </div>

      {open && (
        <QuestionReview
          review={open}
          question={questions.get(open.questionId)!}
          selected={view.answers[open.questionId] ?? []}
        />
      )}
    </Card>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={cx("size-3 rounded-sm", className)} /> {label}
    </span>
  );
}

function QuestionReview({ review, question: q, selected }: { review: ReviewQuestion; question: Question; selected: string[] }) {
  const t = useT();
  const correct = review.correctOptionIds;
  const chosen = q.options.flatMap((o, i) => (selected.includes(o.id) ? [letters[i]] : []));

  return (
    <div className="mt-4 space-y-3 border-t border-border pt-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-semibold">{t("attempt.question", { n: review.number })}</span>
        <span className="text-muted">· {q.section}</span>
        <Badge tone={review.score === review.maxScore ? "success" : review.score > 0 ? "warning" : "danger"}>
          {t("attempt.score", { a: review.score, b: review.maxScore })}
        </Badge>
      </div>

      {q.context && <div className="whitespace-pre-wrap rounded-lg bg-background p-4 text-sm leading-relaxed">{q.context}</div>}
      <p className="whitespace-pre-wrap">{q.text}</p>

      <div className="space-y-2">
        {q.options.map((o, i) => {
          const isChosen = selected.includes(o.id);
          const isCorrect = correct?.includes(o.id);
          return (
            <div
              key={o.id}
              className={cx(
                "flex items-start gap-3 rounded-lg border px-4 py-2.5 text-sm",
                isCorrect ? "border-success/50 bg-success/10" : isChosen && correct ? "border-danger/40 bg-danger/10" : isChosen ? "border-primary bg-primary/10" : "border-border",
              )}
            >
              <span className="w-4 shrink-0 font-semibold">{letters[i]}</span>
              <span className="flex-1">{o.text}</span>
              {isChosen && <span className="shrink-0 text-xs text-muted">{t("attempt.yourChoice")}</span>}
              {isCorrect && <span className="shrink-0 text-success">✓</span>}
            </div>
          );
        })}
      </div>

      <div className="text-sm">
        <span className="text-muted">{t("attempt.yourAnswer")}: </span>
        <span className="font-medium">{chosen.length ? chosen.join(", ") : t("attempt.noAnswer")}</span>
      </div>

      {review.explanation && (
        <Alert tone="info">
          <span className="font-semibold">{t("attempt.explanation")}: </span>
          {review.explanation}
        </Alert>
      )}
    </div>
  );
}
