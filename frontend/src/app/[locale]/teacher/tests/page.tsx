"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { FileStack, Plus, Send } from "lucide-react";
import Link from "next/link";
import { Badge, Button, Card, ConfirmButton, EmptyState, ErrorAlert, Loading, PageHeader } from "@/components/ui";
import { api, unwrap, type Schemas } from "@/lib/api/client";
import { useTests } from "@/lib/hooks/useLists";
import { useFormatDate, useHref, useT } from "@/lib/i18n/provider";

export default function TestsPage() {
  const t = useT();
  const href = useHref();
  const tests = useTests();

  return (
    <>
      <PageHeader
        back={{ href: href("/teacher/questions"), label: t("nav.questions") }}
        title={t("tests.title")}
        subtitle={t("tests.subtitle")}
        actions={
          <Link href={href("/teacher/tests/new")}>
            <Button>
              <Plus aria-hidden /> {t("tests.new")}
            </Button>
          </Link>
        }
      />
      {tests.isPending ? (
        <Loading />
      ) : tests.error ? (
        <ErrorAlert error={tests.error} />
      ) : tests.data.length === 0 ? (
        <EmptyState icon={FileStack}>{t("tests.empty")}</EmptyState>
      ) : (
        <div className="space-y-3">
          {tests.data.map((test) => (
            <TestRow key={test.id} test={test} />
          ))}
        </div>
      )}
    </>
  );
}

function TestRow({ test }: { test: Schemas["TestSummaryDto"] }) {
  const t = useT();
  const href = useHref();
  const formatDate = useFormatDate();
  const queryClient = useQueryClient();
  const remove = useMutation({
    mutationFn: () => unwrap(api.DELETE("/api/tests/{id}", { params: { path: { id: test.id } } })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["tests"] }),
  });

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center gap-4">
        <div className="min-w-0 flex-1 basis-full sm:basis-60">
          <Link href={href(`/teacher/tests/${test.id}`)} className="font-semibold hover:text-primary">
            {test.title}
          </Link>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
            <Badge>{t(`enums.language.${test.language}`)}</Badge>
            {formatDate(test.createdAt, false)}
          </div>
        </div>
        <div className="grid w-full grid-cols-4 gap-2 sm:flex sm:w-auto sm:gap-4">
          <Metric label={t("tests.questions")} value={test.questionCount} />
          <Metric label={t("tests.maxScore")} value={test.maxScore} />
          <Metric label={t("tests.duration")} value={`${test.durationMinutes} ${t("common.minutes")}`} />
          <Metric label={t("tests.passingScore")} value={test.passingScore} />
        </div>
        <div className="flex gap-2">
          <Link href={href(`/teacher/exams/new?testId=${test.id}`)}>
            <Button variant="secondary" size="sm">
              <Send aria-hidden /> {t("tests.assign")}
            </Button>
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

function Metric({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="text-center">
      <div className="text-xs text-muted">{label}</div>
      <div className="font-semibold">{value}</div>
    </div>
  );
}
