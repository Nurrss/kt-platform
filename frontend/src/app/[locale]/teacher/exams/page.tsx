"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { ExamStateBadge } from "@/components/exams/ExamStateBadge";
import { Button, Card, ConfirmButton, ErrorAlert, Loading, PageHeader } from "@/components/ui";
import { api, unwrap, type Schemas } from "@/lib/api/client";
import { useFormatDate, useHref, useT } from "@/lib/i18n/provider";

export default function ExamsPage() {
  const t = useT();
  const href = useHref();
  const exams = useQuery({ queryKey: ["exams"], queryFn: () => unwrap(api.GET("/api/exams")) });

  return (
    <>
      <PageHeader
        title={t("exams.title")}
        subtitle={t("exams.subtitle")}
        actions={
          <Link href={href("/teacher/exams/new")}>
            <Button>+ {t("exams.new")}</Button>
          </Link>
        }
      />
      {exams.isPending ? (
        <Loading />
      ) : exams.error ? (
        <ErrorAlert error={exams.error} />
      ) : exams.data.length === 0 ? (
        <FirstExam />
      ) : (
        <div className="space-y-3">
          {exams.data.map((exam) => (
            <ExamRow key={exam.id} exam={exam} />
          ))}
        </div>
      )}
    </>
  );
}

/** Пустой кабинет: одна понятная кнопка вместо пустой таблицы. */
function FirstExam() {
  const t = useT();
  const href = useHref();
  return (
    <Card className="mx-auto max-w-xl py-10 text-center">
      <div className="text-lg font-semibold">{t("exams.firstTitle")}</div>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted">{t("exams.firstHint")}</p>
      <Link href={href("/teacher/exams/new")} className="mt-5 inline-block">
        <Button>{t("exams.firstButton")} →</Button>
      </Link>
    </Card>
  );
}

function ExamRow({ exam }: { exam: Schemas["ExamDto"] }) {
  const t = useT();
  const href = useHref();
  const formatDate = useFormatDate();
  const queryClient = useQueryClient();
  const remove = useMutation({
    mutationFn: () => unwrap(api.DELETE("/api/exams/{id}", { params: { path: { id: exam.id } } })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["exams"] }),
  });

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center gap-4">
        <div className="min-w-0 flex-1 basis-full sm:basis-64">
          <div className="flex flex-wrap items-center gap-2">
            <Link href={href(`/teacher/exams/${exam.id}`)} className="font-semibold hover:text-primary">
              {exam.title}
            </Link>
            <ExamStateBadge state={exam.state} />
          </div>
          <div className="mt-1 text-sm text-muted">
            {exam.groupName} · {formatDate(exam.startsAt)} — {formatDate(exam.endsAt)}
          </div>
          <div className="text-xs text-muted">
            {t("student.info", { q: exam.questionCount, m: exam.durationMinutes, p: exam.maxScore })}
          </div>
        </div>
        <div className="flex gap-2">
          <Link href={href(`/teacher/exams/${exam.id}`)}>
            <Button variant="secondary">{t("exams.results")}</Button>
          </Link>
          <ConfirmButton onConfirm={() => remove.mutate()} loading={remove.isPending}>
            {t("common.delete")}
          </ConfirmButton>
        </div>
      </div>
      <div className="mt-2 empty:hidden">
        <ErrorAlert error={remove.error} />
      </div>
    </Card>
  );
}
