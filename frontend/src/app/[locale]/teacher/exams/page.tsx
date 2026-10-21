"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, CalendarDays, ClipboardList, Plus, ShieldAlert, Trash2, Users } from "lucide-react";
import Link from "next/link";
import { ExamStateBadge } from "@/components/exams/ExamStateBadge";
import { Badge, Button, Card, ConfirmButton, EmptyState, ErrorAlert, Loading, PageHeader, ProgressBar, cx } from "@/components/ui";
import { api, unwrap, type Schemas } from "@/lib/api/client";
import { useFormatDate, useHref, useT } from "@/lib/i18n/provider";

export default function ExamsPage() {
  const t = useT();
  const href = useHref();
  const exams = useQuery({
    queryKey: ["exams"],
    queryFn: () => unwrap(api.GET("/api/exams")),
    // Пока какой-то экзамен идёт — обновляем: ученик мог уйти со страницы и ждёт решения.
    refetchInterval: (query) => (query.state.data?.some((e) => e.state === "open") ? 10_000 : false),
  });

  return (
    <>
      <PageHeader
        title={t("exams.title")}
        subtitle={t("exams.subtitle")}
        actions={
          <Link href={href("/teacher/exams/new")}>
            <Button>
              <Plus aria-hidden /> {t("exams.new")}
            </Button>
          </Link>
        }
      />
      {exams.isPending ? (
        <Loading />
      ) : exams.error ? (
        <ErrorAlert error={exams.error} />
      ) : exams.data.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title={t("exams.firstTitle")}
          action={
            <Link href={href("/teacher/exams/new")}>
              <Button size="lg">
                {t("exams.firstButton")} <ArrowRight aria-hidden />
              </Button>
            </Link>
          }
        >
          {t("exams.firstHint")}
        </EmptyState>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {exams.data.map((exam) => (
            <ExamCard key={exam.id} exam={exam} />
          ))}
        </div>
      )}
    </>
  );
}

function ExamCard({ exam }: { exam: Schemas["ExamDto"] }) {
  const t = useT();
  const href = useHref();
  const formatDate = useFormatDate();
  const queryClient = useQueryClient();
  const remove = useMutation({
    mutationFn: () => unwrap(api.DELETE("/api/exams/{id}", { params: { path: { id: exam.id } } })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["exams"] }),
  });

  return (
    <Card className={cx("flex flex-col gap-4 p-4 transition-colors hover:border-border-strong", exam.waitingCount > 0 && "border-danger")}>
      <div className="flex items-start justify-between gap-3">
        <Link href={href(`/teacher/exams/${exam.id}`)} className="min-w-0 font-semibold hover:text-primary">
          <span className="line-clamp-2">{exam.title}</span>
        </Link>
        <ExamStateBadge state={exam.state} />
      </div>

      {exam.waitingCount > 0 && (
        <Link href={href(`/teacher/exams/${exam.id}`)}>
          <Badge tone="danger" icon={ShieldAlert}>
            {t("lock.waitingCount", { n: exam.waitingCount })}
          </Badge>
        </Link>
      )}

      <div className="space-y-1.5 text-sm text-muted">
        <div className="flex items-center gap-2">
          <Users className="size-4 shrink-0" aria-hidden />
          <span className="truncate">{exam.groupName}</span>
        </div>
        <div className="flex items-center gap-2">
          <CalendarDays className="size-4 shrink-0" aria-hidden />
          <span className="truncate">
            {formatDate(exam.startsAt)} — {formatDate(exam.endsAt)}
          </span>
        </div>
      </div>

      <div>
        <div className="mb-1.5 flex justify-between text-xs text-muted">
          <span>{t("exams.progress")}</span>
          <span className="tabular-nums">
            {exam.finishedCount} / {exam.studentCount}
          </span>
        </div>
        <ProgressBar value={exam.finishedCount} max={exam.studentCount} tone={exam.state === "closed" ? "neutral" : "primary"} />
      </div>

      <div className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-3">
        <ConfirmButton size="sm" onConfirm={() => remove.mutate()} loading={remove.isPending}>
          <Trash2 aria-hidden /> {t("common.delete")}
        </ConfirmButton>
        <Link href={href(`/teacher/exams/${exam.id}`)}>
          <Button variant="secondary" size="sm">
            {t("exams.results")} <ArrowRight aria-hidden />
          </Button>
        </Link>
      </div>
      <ErrorAlert error={remove.error} />
    </Card>
  );
}
