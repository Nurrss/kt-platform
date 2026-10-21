"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, Button, Card, ErrorAlert, Field, Input, Loading, PageHeader, Select } from "@/components/ui";
import { ApiError, api, unwrap, type Schemas } from "@/lib/api/client";
import { languages } from "@/lib/enums";
import { useTemplates } from "@/lib/hooks/useLists";
import { useSubjects } from "@/lib/hooks/useSubjects";
import { useHref, useLocale, useT } from "@/lib/i18n/provider";

/** Порог для педагогических специальностей в ЕНТ (вместо обычного). */
const PEDAGOGICAL_PASSING_SCORE = 35;

export default function NewTestPage() {
  const t = useT();
  const locale = useLocale();
  const href = useHref();
  const router = useRouter();
  const queryClient = useQueryClient();
  const templates = useTemplates();
  const subjects = useSubjects();

  const [templateKey, setTemplateKey] = useState("");
  const [title, setTitle] = useState("");
  const [language, setLanguage] = useState<Schemas["Language"]>(locale);
  const [sectionSubjects, setSectionSubjects] = useState<Record<string, string>>({});
  const [pedagogical, setPedagogical] = useState(false);

  const template = templates.data?.find((x) => x.key === templateKey) ?? templates.data?.[0];
  const subjectFor = (key: string) => sectionSubjects[key] ?? subjects.data?.[0]?.id ?? "";

  const create = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST("/api/tests/from-template", {
          body: {
            templateKey: template!.key,
            title,
            language,
            sections: template!.sections.map((s) => ({ key: s.key, subjectId: subjectFor(s.key) })),
            passingScore: pedagogical ? PEDAGOGICAL_PASSING_SCORE : null,
          },
        }),
      ),
    onSuccess: (test) => {
      queryClient.invalidateQueries({ queryKey: ["tests"] });
      router.push(href(`/teacher/tests/${test.id}`));
    },
  });

  if (templates.isPending || subjects.isPending) return <Loading />;
  if (templates.error || subjects.error) return <ErrorAlert error={templates.error ?? subjects.error} />;
  if (!template) return null;

  const blocks = template.sections.flatMap((s) => s.blocks);
  const questionCount = blocks.reduce((n, b) => n + b.count, 0);
  const maxScore = blocks.reduce((n, b) => n + b.count * b.points, 0);

  return (
    <>
      <PageHeader back={{ href: href("/teacher/tests"), label: t("tests.title") }} title={t("tests.newTitle")} />
      <form
        className="max-w-2xl space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate();
        }}
      >
        <Card className="space-y-4">
          <Field label={t("tests.template")}>
            <Select value={template.key} onChange={(e) => setTemplateKey(e.target.value)}>
              {templates.data.map((x) => (
                <option key={x.key} value={x.key}>
                  {x.title[locale]}
                </option>
              ))}
            </Select>
          </Field>
          <div className="rounded-lg border border-border bg-surface-muted p-3 text-sm text-muted">
            {t("tests.templateInfo", {
              q: questionCount,
              p: maxScore,
              m: template.durationMinutes,
              pass: pedagogical ? PEDAGOGICAL_PASSING_SCORE : template.passingScore,
            })}
            <ul className="mt-2 list-inside list-disc">
              {template.sections.map((s) => (
                <li key={s.key}>
                  {s.title[locale]}:{" "}
                  {s.blocks.map((b) => `${b.count} × ${t(`enums.questionType.${b.type}`)} (${b.points})`).join(", ")}
                </li>
              ))}
            </ul>
          </div>
          <Field label={t("tests.testTitle")}>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("tests.testTitlePlaceholder")} required />
          </Field>
          <Field label={t("questions.language")}>
            <Select value={language} onChange={(e) => setLanguage(e.target.value as Schemas["Language"])}>
              {languages.map((v) => (
                <option key={v} value={v}>
                  {t(`enums.language.${v}`)}
                </option>
              ))}
            </Select>
          </Field>
          {template.sections.map((s) => (
            <Field key={s.key} label={t("tests.sectionSubject", { title: s.title[locale] })}>
              <Select
                value={subjectFor(s.key)}
                onChange={(e) => setSectionSubjects((m) => ({ ...m, [s.key]: e.target.value }))}
                required
              >
                {subjects.data.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name} ({sub.questionCount})
                  </option>
                ))}
              </Select>
            </Field>
          ))}
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={pedagogical} onChange={(e) => setPedagogical(e.target.checked)} className="size-4" />
            {t("tests.pedagogical", { n: PEDAGOGICAL_PASSING_SCORE })}
          </label>
        </Card>

        <Alert tone="info">{t("tests.createHint")}</Alert>
        {create.error instanceof ApiError && create.error.errors ? (
          <Alert>
            <ul className="space-y-1">
              {Object.values(create.error.errors).flat().map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </Alert>
        ) : (
          <ErrorAlert error={create.error} />
        )}
        <Button type="submit" loading={create.isPending}>
          {t("tests.create")}
        </Button>
      </form>
    </>
  );
}
