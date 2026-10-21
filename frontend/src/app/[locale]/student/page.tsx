"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowRight, CalendarClock, ClipboardList, Eye, FileText, Play } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ExamStateBadge } from "@/components/exams/ExamStateBadge";
import { Alert, Badge, Button, Card, EmptyState, ErrorAlert, Loading, PageHeader, cx } from "@/components/ui";
import { api, unwrap, type Schemas } from "@/lib/api/client";
import { useFormatDate, useHref, useT } from "@/lib/i18n/provider";

export default function MyExamsPage() {
  const t = useT();
  const exams = useQuery({
    queryKey: ["my-exams"],
    queryFn: () => unwrap(api.GET("/api/my/exams")),
    refetchInterval: 60_000, // экзамен может открыться, пока страница открыта
  });

  return (
    <>
      <PageHeader title={t("student.title")} />
      {exams.isPending ? (
        <Loading />
      ) : exams.error ? (
        <ErrorAlert error={exams.error} />
      ) : exams.data.length === 0 ? (
        <EmptyState icon={ClipboardList}>{t("student.empty")}</EmptyState>
      ) : (
        <div className="space-y-3">
          {/* Сначала то, что можно сдавать прямо сейчас, — ученику не нужно искать. */}
          {[...exams.data.filter(isActionable), ...exams.data.filter((e) => !isActionable(e))].map((exam) => (
            <ExamCard key={exam.id} exam={exam} />
          ))}
        </div>
      )}
    </>
  );
}

/** Открыт и ещё не сдан — можно начать или продолжить. */
function isActionable(exam: Schemas["MyExamDto"]) {
  return exam.state === "open" && exam.attemptStatus !== "finished";
}

function ExamCard({ exam }: { exam: Schemas["MyExamDto"] }) {
  const t = useT();
  const href = useHref();
  const router = useRouter();
  const formatDate = useFormatDate();
  const [confirming, setConfirming] = useState(false);

  const start = useMutation({
    mutationFn: () => unwrap(api.POST("/api/my/exams/{examId}/start", { params: { path: { examId: exam.id } } })),
    onSuccess: (attempt) => router.push(href(`/student/attempts/${attempt.id}`)),
  });

  const openAttempt = () => router.push(href(`/student/attempts/${exam.attemptId}`));
  const finished = exam.attemptStatus === "finished";
  const inProgress = exam.attemptStatus === "inProgress" && exam.state === "open";

  return (
    <Card className={cx(isActionable(exam) && "border-primary shadow-sm")}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-lg font-semibold">{exam.title}</span>
            <ExamStateBadge state={exam.state} />
          </div>
          <div className="mt-2 flex items-center gap-2 text-sm text-muted">
            <FileText className="size-4 shrink-0" aria-hidden />
            {t("student.info", { q: exam.questionCount, m: exam.durationMinutes, p: exam.maxScore })}
          </div>
          <div className="mt-1 flex items-center gap-2 text-sm text-muted">
            <CalendarClock className="size-4 shrink-0" aria-hidden />
            {exam.state === "upcoming"
              ? t("student.startsAt", { date: formatDate(exam.startsAt) })
              : t("student.endsAt", { date: formatDate(exam.endsAt) })}
          </div>
        </div>

        <div className="flex items-center gap-3">
          {finished && exam.score != null && (
            <>
              <span className="text-lg font-semibold tabular-nums">
                {exam.score} / {exam.maxScore}
              </span>
              <Badge tone={exam.passed ? "success" : "danger"}>
                {exam.passed ? t("attempt.passed") : t("attempt.failed")}
              </Badge>
              {exam.expelled && <Badge tone="danger">{t("lock.expelledBadge")}</Badge>}
            </>
          )}
          {finished && exam.attemptId && (
            <Button variant="secondary" onClick={openAttempt}>
              <Eye aria-hidden /> {t("student.viewResult")}
            </Button>
          )}
          {inProgress && (
            <Button onClick={openAttempt}>
              {t("student.continue")} <ArrowRight aria-hidden />
            </Button>
          )}
          {!exam.attemptId && exam.state === "open" && !confirming && (
            <Button onClick={() => setConfirming(true)}>
              <Play aria-hidden /> {t("student.start")}
            </Button>
          )}
        </div>
      </div>

      {confirming && (
        <div className="mt-4 space-y-3">
          <Alert tone="info">{t("student.startConfirm")}</Alert>
          <div className="flex gap-2">
            <Button onClick={() => start.mutate()} loading={start.isPending}>
              <Play aria-hidden /> {t("student.start")}
            </Button>
            <Button variant="secondary" onClick={() => setConfirming(false)}>
              {t("common.cancel")}
            </Button>
          </div>
        </div>
      )}
      <div className="mt-3 empty:hidden">
        <ErrorAlert error={start.error} />
      </div>
    </Card>
  );
}
