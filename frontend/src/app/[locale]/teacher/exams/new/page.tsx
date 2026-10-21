"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Alert, Button, Card, EmptyState, ErrorAlert, Field, Input, Loading, PageHeader, Select } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { useGroups, useTests } from "@/lib/hooks/useLists";
import { useHref, useT } from "@/lib/i18n/provider";

/** Значение для <input type="datetime-local"> в местном времени: "2026-10-14T09:30". */
function toLocalInput(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function defaultWindow() {
  // По умолчанию — «прямо сейчас» (текущая минута) и на 3 часа.
  const start = new Date();
  start.setSeconds(0, 0);
  const end = new Date(start.getTime() + 3 * 60 * 60 * 1000);
  return { start: toLocalInput(start), end: toLocalInput(end) };
}

export default function NewExamPage() {
  const t = useT();
  const href = useHref();
  const router = useRouter();
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const tests = useTests();
  const groups = useGroups();

  const [testId, setTestId] = useState(searchParams.get("testId") ?? "");
  const [groupId, setGroupId] = useState("");
  const [window_] = useState(defaultWindow);
  const [startsAt, setStartsAt] = useState(window_.start);
  const [endsAt, setEndsAt] = useState(window_.end);
  const [revealAnswers, setRevealAnswers] = useState(true);

  const effectiveTestId = testId || tests.data?.[0]?.id || "";
  const effectiveGroupId = groupId || groups.data?.[0]?.id || "";

  const create = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST("/api/exams", {
          body: {
            testId: effectiveTestId,
            groupId: effectiveGroupId,
            // Местное время из поля → ISO с часовым поясом; сервер хранит в UTC.
            startsAt: new Date(startsAt).toISOString(),
            endsAt: new Date(endsAt).toISOString(),
            revealAnswersAfterClose: revealAnswers,
          },
        }),
      ),
    onSuccess: (exam) => {
      queryClient.invalidateQueries({ queryKey: ["exams"] });
      router.push(href(`/teacher/exams/${exam.id}`));
    },
  });

  if (tests.isPending || groups.isPending) return <Loading />;
  if (tests.error || groups.error) return <ErrorAlert error={tests.error ?? groups.error} />;

  return (
    <>
      <PageHeader title={t("exams.new")} subtitle={t("exams.newHint")} />
      {tests.data.length === 0 || groups.data.length === 0 ? (
        <EmptyState>{t("exams.needTestAndGroup")}</EmptyState>
      ) : (
        <form
          className="max-w-2xl space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate();
          }}
        >
          <Card className="space-y-4">
            <Field label={t("exams.test")}>
              <Select value={effectiveTestId} onChange={(e) => setTestId(e.target.value)}>
                {tests.data.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.title} ({x.questionCount} · {x.durationMinutes} {t("common.minutes")})
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t("exams.group")}>
              <Select value={effectiveGroupId} onChange={(e) => setGroupId(e.target.value)}>
                {groups.data.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} ({g.studentCount})
                  </option>
                ))}
              </Select>
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t("exams.startsAt")}>
                <Input type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} required />
              </Field>
              <Field label={t("exams.endsAt")}>
                <Input type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} required />
              </Field>
            </div>
            <label className="flex items-start gap-3 text-sm">
              <input
                type="checkbox"
                className="mt-0.5 size-4 accent-[var(--primary)]"
                checked={revealAnswers}
                onChange={(e) => setRevealAnswers(e.target.checked)}
              />
              <span>
                {t("exams.revealAnswers")}
                <span className="block text-muted">{t("exams.revealAnswersHint")}</span>
              </span>
            </label>
          </Card>
          <Alert tone="info">{t("exams.windowHint")}</Alert>
          <ErrorAlert error={create.error} />
          <Button type="submit" loading={create.isPending}>
            {t("exams.create")}
          </Button>
        </form>
      )}
    </>
  );
}
