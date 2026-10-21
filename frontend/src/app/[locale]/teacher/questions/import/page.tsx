"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, FileJson, Upload } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Alert, Button, Card, ErrorAlert, Field, Loading, PageHeader, Select, Textarea } from "@/components/ui";
import { ApiError, api, unwrap, type Schemas } from "@/lib/api/client";
import { useSubjects } from "@/lib/hooks/useSubjects";
import { useHref, useT } from "@/lib/i18n/provider";

const example = `[
  {
    "type": "single",
    "language": "ru",
    "difficulty": "easy",
    "topic": "Закон Ома",
    "text": "Единица измерения силы тока?",
    "options": [
      { "text": "Ампер", "isCorrect": true },
      { "text": "Вольт", "isCorrect": false },
      { "text": "Ом", "isCorrect": false },
      { "text": "Ватт", "isCorrect": false }
    ],
    "explanation": "Сила тока измеряется в амперах."
  },
  {
    "type": "situational",
    "language": "ru",
    "difficulty": "medium",
    "context": "Электродвигатель перегревается через 10 минут работы...",
    "text": "Какова наиболее вероятная причина?",
    "options": [ ... ]
  }
]`;

export default function ImportQuestionsPage() {
  const t = useT();
  const href = useHref();
  const queryClient = useQueryClient();
  const subjects = useSubjects();
  const [subjectId, setSubjectId] = useState("");
  const [json, setJson] = useState("");
  const [parseError, setParseError] = useState(false);

  const effectiveSubjectId = subjectId || subjects.data?.[0]?.id || "";

  const importQuestions = useMutation({
    mutationFn: (questions: Schemas["QuestionContentDto"][]) =>
      unwrap(api.POST("/api/questions/import", { body: { subjectId: effectiveSubjectId, questions } })),
    onSuccess: () => {
      setJson("");
      queryClient.invalidateQueries({ queryKey: ["questions"] });
      queryClient.invalidateQueries({ queryKey: ["subjects"] });
    },
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    let parsed: unknown;
    try {
      parsed = JSON.parse(json);
    } catch {
      setParseError(true);
      return;
    }
    // Принимаем и массив, и объект { "questions": [...] }.
    const list = Array.isArray(parsed) ? parsed : (parsed as { questions?: unknown })?.questions;
    if (!Array.isArray(list)) {
      setParseError(true);
      return;
    }
    setParseError(false);
    importQuestions.mutate(list as Schemas["QuestionContentDto"][]);
  }

  async function loadFile(file: File | undefined) {
    if (file) setJson(await file.text());
  }

  // Ошибки по конкретным вопросам: ключи вида "questions[3]" → «Вопрос №4».
  const itemErrors =
    importQuestions.error instanceof ApiError && importQuestions.error.errors
      ? Object.entries(importQuestions.error.errors).map(([key, messages]) => {
          const index = Number(/\[(\d+)\]/.exec(key)?.[1]);
          return { label: Number.isNaN(index) ? key : t("import.errorAt", { n: index + 1 }), messages };
        })
      : null;

  if (subjects.isPending) return <Loading />;

  return (
    <>
      <PageHeader title={t("import.title")} subtitle={t("import.hint")} />
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <form onSubmit={submit} className="space-y-4">
          <Card className="space-y-4">
            <Field label={t("questions.subject")}>
              <Select value={effectiveSubjectId} onChange={(e) => setSubjectId(e.target.value)} required>
                {subjects.data?.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="JSON">
              <Textarea value={json} onChange={(e) => setJson(e.target.value)} className="min-h-80 font-mono text-xs" required />
            </Field>
            <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-border-strong px-3 text-sm font-medium text-primary hover:bg-primary/5">
              <input type="file" accept=".json,application/json" className="hidden" onChange={(e) => loadFile(e.target.files?.[0])} />
              <FileJson className="size-4" aria-hidden /> {t("import.file")}
            </label>
          </Card>

          {parseError && <Alert>{t("import.invalidJson")}</Alert>}
          {importQuestions.isSuccess && (
            <Alert tone="success">
              {t("import.success", { n: importQuestions.data.imported })}{" "}
              <Link href={href("/teacher/questions")} className="inline-flex items-center gap-1 font-medium underline">
                {t("questions.title")} <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            </Alert>
          )}
          {itemErrors ? (
            <Alert>
              <ul className="space-y-1">
                {itemErrors.map((e) => (
                  <li key={e.label}>
                    <b>{e.label}:</b> {e.messages.join(" ")}
                  </li>
                ))}
              </ul>
            </Alert>
          ) : (
            <ErrorAlert error={importQuestions.error} />
          )}

          <Button type="submit" loading={importQuestions.isPending} disabled={!effectiveSubjectId}>
            <Upload aria-hidden /> {t("import.button")}
          </Button>
        </form>

        <Card className="h-fit">
          <div className="mb-2 text-sm font-medium">{t("import.example")}</div>
          <pre className="overflow-x-auto rounded-lg bg-surface-muted p-3 text-xs whitespace-pre text-muted">{example}</pre>
        </Card>
      </div>
    </>
  );
}
