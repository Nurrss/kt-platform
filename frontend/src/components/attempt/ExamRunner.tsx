"use client";

import { useMutation } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Alert, Badge, Button, Card, ErrorAlert, Spinner, cx } from "@/components/ui";
import { api, unwrap, type Schemas } from "@/lib/api/client";
import { isSingleChoice } from "@/lib/enums";
import { useT } from "@/lib/i18n/provider";
import { Timer } from "./Timer";
import { useAnswerSaver, type Answers } from "./useAnswerSaver";

type Question = Schemas["StudentQuestionDto"] & { number: number; section: string };

/** Экран сдачи экзамена: вопрос, навигация, таймер, автосохранение. */
export function ExamRunner({
  view,
  clockOffset,
  onFinished,
}: {
  view: Schemas["AttemptViewDto"];
  clockOffset: number;
  onFinished: () => void;
}) {
  const t = useT();
  const [answers, setAnswers] = useState<Answers>(() => ({ ...view.answers }));
  const [current, setCurrent] = useState(0);
  const [confirming, setConfirming] = useState(false);

  // Все вопросы подряд со сквозной нумерацией (разделы идут по порядку).
  const questions = useMemo<Question[]>(() => {
    let n = 0;
    return view.sections.flatMap((s) => s.questions.map((q) => ({ ...q, number: ++n, section: s.title })));
  }, [view.sections]);

  const saver = useAnswerSaver(view.id, onFinished);

  const finish = useMutation({
    mutationFn: async () => {
      await saver.flush(); // сначала дожидаемся сохранения последних ответов
      return unwrap(api.POST("/api/my/attempts/{id}/finish", { params: { path: { id: view.id } } }));
    },
    onSettled: onFinished,
  });

  const { mutate: finishMutate, isPending: finishing } = finish;
  const handleExpire = useMemo(() => () => finishMutate(), [finishMutate]);

  const answeredCount = questions.filter((q) => (answers[q.id]?.length ?? 0) > 0).length;
  const question = questions[current];

  function choose(q: Question, optionId: string) {
    const selected = answers[q.id] ?? [];
    const next = isSingleChoice(q.type)
      ? [optionId]
      : selected.includes(optionId)
        ? selected.filter((id) => id !== optionId)
        : [...selected, optionId];
    setAnswers((a) => ({ ...a, [q.id]: next }));
    saver.save(q.id, next);
  }

  return (
    <div className="space-y-4">
      {/* Верхняя панель: название, прогресс, сохранение, таймер */}
      <Card className="sticky top-16 z-10 flex flex-wrap items-center gap-4 p-4">
        <div className="min-w-48 flex-1">
          <div className="font-semibold">{view.examTitle}</div>
          <div className="text-sm text-muted">{t("attempt.answered", { a: answeredCount, b: questions.length })}</div>
        </div>
        <SaveStatus saving={saver.saving} failed={saver.failed} />
        <div className="text-right">
          <div className="text-xs text-muted">{t("attempt.timeLeft")}</div>
          <Timer deadline={view.deadline} clockOffset={clockOffset} onExpire={handleExpire} />
        </div>
        <Button variant="secondary" onClick={() => setConfirming(true)} disabled={finishing}>
          {t("attempt.finish")}
        </Button>
      </Card>

      {saver.failed && (
        <Alert>
          {t("attempt.saveError")}{" "}
          <button className="font-semibold underline" onClick={saver.retry}>
            {t("common.retry")}
          </button>
        </Alert>
      )}

      {(confirming || finishing) && (
        <Card className="border-primary">
          <p className="mb-3">{t("attempt.finishConfirm", { n: questions.length - answeredCount })}</p>
          <div className="flex gap-2">
            <Button onClick={() => finish.mutate()} loading={finishing}>
              {t("attempt.finishYes")}
            </Button>
            <Button variant="secondary" onClick={() => setConfirming(false)} disabled={finishing}>
              {t("common.cancel")}
            </Button>
          </div>
          <div className="mt-2 empty:hidden">
            <ErrorAlert error={finish.error} />
          </div>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        {question && (
          <QuestionView
            question={question}
            selected={answers[question.id] ?? []}
            onChoose={(optionId) => choose(question, optionId)}
            onPrev={current > 0 ? () => setCurrent(current - 1) : undefined}
            onNext={current < questions.length - 1 ? () => setCurrent(current + 1) : undefined}
          />
        )}
        <Navigator
          sections={view.sections.map((s) => s.title)}
          questions={questions}
          answers={answers}
          current={current}
          onSelect={setCurrent}
        />
      </div>
    </div>
  );
}

function SaveStatus({ saving, failed }: { saving: boolean; failed: boolean }) {
  const t = useT();
  if (saving)
    return (
      <span className="flex items-center gap-2 text-sm text-muted">
        <Spinner small /> {t("attempt.saving")}
      </span>
    );
  if (failed) return <span className="text-sm text-danger">⚠ {t("attempt.saveError")}</span>;
  return <span className="text-sm text-success">✓ {t("attempt.saved")}</span>;
}

function QuestionView({
  question: q,
  selected,
  onChoose,
  onPrev,
  onNext,
}: {
  question: Question;
  selected: string[];
  onChoose: (optionId: string) => void;
  onPrev?: () => void;
  onNext?: () => void;
}) {
  const t = useT();
  const single = isSingleChoice(q.type);
  const letters = "ABCDEFGH";

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-semibold">{t("attempt.question", { n: q.number })}</span>
        <span className="text-muted">· {q.section}</span>
        <Badge>{t("attempt.points", { n: q.points })}</Badge>
      </div>

      {q.context && <div className="whitespace-pre-wrap rounded-lg bg-background p-4 text-sm leading-relaxed">{q.context}</div>}
      <p className="whitespace-pre-wrap text-lg">{q.text}</p>
      <p className="text-sm text-muted">{single ? t("attempt.chooseOne") : t("attempt.chooseMany")}</p>

      <div className="space-y-2">
        {q.options.map((option, i) => {
          const checked = selected.includes(option.id);
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => onChoose(option.id)}
              aria-pressed={checked}
              className={cx(
                "flex w-full items-start gap-3 rounded-lg border px-4 py-3 text-left transition",
                checked ? "border-primary bg-primary/10" : "border-border hover:border-primary/50",
              )}
            >
              <span
                className={cx(
                  "flex size-6 shrink-0 items-center justify-center border text-xs font-semibold",
                  single ? "rounded-full" : "rounded",
                  checked ? "border-primary bg-primary text-primary-foreground" : "border-border",
                )}
              >
                {letters[i]}
              </span>
              <span className="pt-0.5">{option.text}</span>
            </button>
          );
        })}
      </div>

      <div className="flex justify-between pt-2">
        <Button variant="secondary" onClick={onPrev} disabled={!onPrev}>
          ← {t("attempt.prev")}
        </Button>
        <Button variant="secondary" onClick={onNext} disabled={!onNext}>
          {t("attempt.next")} →
        </Button>
      </div>
    </Card>
  );
}

/** Сетка номеров вопросов по разделам: отвеченные закрашены, текущий обведён. */
function Navigator({
  sections,
  questions,
  answers,
  current,
  onSelect,
}: {
  sections: string[];
  questions: Question[];
  answers: Answers;
  current: number;
  onSelect: (index: number) => void;
}) {
  return (
    <Card className="h-fit space-y-4 p-4 lg:sticky lg:top-44">
      {sections.map((section) => (
        <div key={section}>
          <div className="mb-2 text-xs font-medium text-muted">{section}</div>
          <div className="grid grid-cols-6 gap-1.5">
            {questions.map((q, index) =>
              q.section !== section ? null : (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => onSelect(index)}
                  className={cx(
                    "h-8 rounded-md border text-xs font-medium",
                    (answers[q.id]?.length ?? 0) > 0 ? "border-primary bg-primary/15 text-primary" : "border-border",
                    index === current && "ring-2 ring-primary",
                  )}
                >
                  {q.number}
                </button>
              ),
            )}
          </div>
        </div>
      ))}
    </Card>
  );
}
