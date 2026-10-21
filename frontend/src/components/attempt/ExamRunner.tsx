"use client";

import { useMutation } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, ArrowRight, Calculator as CalculatorIcon, Check, CheckCircle2, Flag, LayoutGrid, ShieldAlert, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { Alert, Badge, Button, Card, ErrorAlert, IconButton, Spinner, cx } from "@/components/ui";
import { MathText } from "@/components/ui/MathText";
import { api, unwrap, type Schemas } from "@/lib/api/client";
import { isSingleChoice } from "@/lib/enums";
import { useHref, useT } from "@/lib/i18n/provider";
import { Calculator } from "./Calculator";
import { LockOverlay } from "./LockOverlay";
import { Timer } from "./Timer";
import { useLeaveGuard } from "./useLeaveGuard";
import { useAnswerSaver, type Answers } from "./useAnswerSaver";

type Question = Schemas["StudentQuestionDto"] & { number: number; section: string };

/**
 * Экран сдачи экзамена: вопрос, навигация, таймер, автосохранение.
 *
 * Телефон: сверху компактная панель (прогресс, таймер, «Завершить»), снизу закреплены
 * кнопки «←  Вопросы  →» — до них удобно дотянуться большим пальцем; сетка вопросов
 * открывается шторкой. Большой экран (lg+): сетка вопросов справа.
 */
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
  const href = useHref();
  const [answers, setAnswers] = useState<Answers>(() => ({ ...view.answers }));
  const [current, setCurrent] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const [navigatorOpen, setNavigatorOpen] = useState(false);
  const [calculatorOpen, setCalculatorOpen] = useState(false);
  // Ушёл со страницы — ждёт решения учителя (сервер тоже это знает и не примет ответы).
  const [locked, setLocked] = useState(view.isLocked);
  useLeaveGuard(view.id, view.lockOnLeave && !locked, useCallback(() => setLocked(true), []));
  const unlock = useCallback(() => setLocked(false), []);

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
  const goPrev = current > 0 ? () => setCurrent(current - 1) : undefined;
  const goNext = current < questions.length - 1 ? () => setCurrent(current + 1) : undefined;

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

  function select(index: number) {
    setCurrent(index);
    setNavigatorOpen(false);
    window.scrollTo({ top: 0 });
  }

  const navigatorProps = {
    sections: view.sections.map((s) => s.title),
    questions,
    answers,
    current,
    onSelect: select,
  };

  return (
    <div className="space-y-4 pb-20 lg:pb-0">
      {/* Верхняя панель: прогресс, сохранение, таймер, «Завершить». Прилипает под шапкой (h-14). */}
      <Card className="sticky top-14 z-20 flex items-center gap-3 p-3 sm:gap-4 sm:p-4">
        <div className="min-w-0 flex-1">
          <div className="hidden truncate font-semibold sm:block">{view.examTitle}</div>
          <div className="flex items-center gap-2 whitespace-nowrap text-sm text-muted">
            {/* Телефон: коротко «12/60»; больше — «Отвечено 12 из 60» */}
            <span className="sm:hidden">
              {answeredCount}/{questions.length}
            </span>
            <span className="hidden sm:inline">{t("attempt.answered", { a: answeredCount, b: questions.length })}</span>
            <SaveStatus saving={saver.saving} failed={saver.failed} />
          </div>
        </div>
        {view.allowCalculator && (
          <Button
            variant={calculatorOpen ? "subtle" : "ghost"}
            onClick={() => setCalculatorOpen((o) => !o)}
            aria-pressed={calculatorOpen}
            className="shrink-0 px-2.5 sm:px-3"
          >
            <CalculatorIcon aria-hidden />
            <span className="hidden md:inline">{t("calculator.title")}</span>
          </Button>
        )}
        <div className="shrink-0 text-right">
          <div className="hidden text-xs text-muted sm:block">{t("attempt.timeLeft")}</div>
          <Timer deadline={view.deadline} clockOffset={clockOffset} onExpire={handleExpire} />
        </div>
        <Button variant="secondary" onClick={() => setConfirming(true)} disabled={finishing} className="shrink-0 px-3 sm:px-4">
          <Flag aria-hidden />
          <span className="sm:hidden">{t("attempt.finishShort")}</span>
          <span className="hidden sm:inline">{t("attempt.finish")}</span>
        </Button>
      </Card>

      {view.lockOnLeave && (
        <p className="flex items-center gap-2 text-xs text-muted">
          <ShieldAlert className="size-4 shrink-0" aria-hidden /> {t("lock.warning")}
        </p>
      )}

      {calculatorOpen && <Calculator onClose={() => setCalculatorOpen(false)} />}
      {locked && <LockOverlay attemptId={view.id} initialNote={view.studentNote} onUnlocked={unlock} onFinished={onFinished} />}

      {saver.sessionExpired ? (
        <Alert>
          {t("auth.sessionExpired")}{" "}
          <Link href={href("/login")} className="font-semibold underline">
            {t("auth.loginLink")}
          </Link>
        </Alert>
      ) : saver.failed && (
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
              <CheckCircle2 aria-hidden /> {t("attempt.finishYes")}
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
            onPrev={goPrev}
            onNext={goNext}
          />
        )}
        <Card className="hidden h-fit p-4 lg:sticky lg:top-40 lg:block">
          <Navigator {...navigatorProps} />
        </Card>
      </div>

      {/* Телефон/планшет: нижняя панель навигации */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 px-4 py-3 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-5xl items-center gap-2">
          <Button variant="secondary" size="lg" onClick={goPrev} disabled={!goPrev} className="px-4" aria-label={t("attempt.prev")}>
            <ArrowLeft aria-hidden />
          </Button>
          <Button variant="secondary" size="lg" onClick={() => setNavigatorOpen(true)} className="flex-1">
            <LayoutGrid aria-hidden /> {t("attempt.questions")} · {question?.number}/{questions.length}
          </Button>
          <Button variant="secondary" size="lg" onClick={goNext} disabled={!goNext} className="px-4" aria-label={t("attempt.next")}>
            <ArrowRight aria-hidden />
          </Button>
        </div>
      </div>

      {/* Шторка с сеткой вопросов */}
      {navigatorOpen && (
        <div className="fixed inset-0 z-40 flex items-end bg-black/40 lg:hidden" onClick={() => setNavigatorOpen(false)}>
          <div
            className="max-h-[80vh] w-full overflow-y-auto rounded-t-2xl bg-surface p-4 pb-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="font-semibold">{t("attempt.answered", { a: answeredCount, b: questions.length })}</span>
              <IconButton icon={X} label={t("common.close")} onClick={() => setNavigatorOpen(false)} />
            </div>
            <Navigator {...navigatorProps} />
          </div>
        </div>
      )}
    </div>
  );
}

function SaveStatus({ saving, failed }: { saving: boolean; failed: boolean }) {
  const t = useT();
  if (saving)
    return (
      <span className="flex items-center gap-1" title={t("attempt.saving")}>
        <Spinner small /> <span className="hidden sm:inline">{t("attempt.saving")}</span>
      </span>
    );
  if (failed)
    return (
      <span className="flex items-center text-danger" title={t("attempt.saveError")}>
        <AlertTriangle className="size-4" aria-label={t("attempt.saveError")} />
      </span>
    );
  return (
    <span className="flex items-center gap-1 text-success" title={t("attempt.saved")}>
      <Check className="size-4" aria-hidden /> <span className="hidden sm:inline">{t("attempt.saved")}</span>
    </span>
  );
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
    <Card className="space-y-4 p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-semibold">{t("attempt.question", { n: q.number })}</span>
        <span className="text-muted">· {q.section}</span>
        <Badge>{t("attempt.points", { n: q.points })}</Badge>
      </div>

      {q.context && (
        <div className="rounded-lg border border-border bg-surface-muted p-4 text-sm leading-relaxed whitespace-pre-wrap">
          <MathText text={q.context} />
        </div>
      )}
      <p className="text-base whitespace-pre-wrap sm:text-lg">
        <MathText text={q.text} />
      </p>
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
                "flex min-h-12 w-full items-start gap-3 rounded-xl border px-4 py-3 text-left transition-colors",
                checked ? "border-primary bg-primary/10 ring-1 ring-primary" : "border-border hover:border-border-strong hover:bg-surface-muted",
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
              <MathText text={option.text} className="pt-0.5" />
            </button>
          );
        })}
      </div>

      {/* На телефоне эти кнопки в нижней панели */}
      <div className="hidden justify-between pt-2 lg:flex">
        <Button variant="secondary" onClick={onPrev} disabled={!onPrev}>
          <ArrowLeft aria-hidden /> {t("attempt.prev")}
        </Button>
        <Button variant="secondary" onClick={onNext} disabled={!onNext}>
          {t("attempt.next")} <ArrowRight aria-hidden />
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
    <div className="space-y-4">
      {sections.map((section) => (
        <div key={section}>
          <div className="mb-2 text-xs font-medium text-muted">{section}</div>
          <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-10 lg:grid-cols-6">
            {questions.map((q, index) =>
              q.section !== section ? null : (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => onSelect(index)}
                  className={cx(
                    "h-10 rounded-md border text-sm font-medium lg:h-8 lg:text-xs",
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
    </div>
  );
}
