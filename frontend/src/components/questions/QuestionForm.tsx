"use client";

import { Eye, Plus, Save, X } from "lucide-react";
import { useState } from "react";
import { Button, Card, CardTitle, ErrorAlert, Field, IconButton, Input, Select, Textarea, cx } from "@/components/ui";
import { MathText } from "@/components/ui/MathText";
import type { Schemas } from "@/lib/api/client";
import { difficulties, isSingleChoice, languages, questionTypes } from "@/lib/enums";
import { useLocale, useT } from "@/lib/i18n/provider";

type Option = Schemas["OptionDto"];
export type QuestionRequest = Schemas["SaveQuestionRequest"];

const emptyOptions = (): Option[] => Array.from({ length: 4 }, () => ({ text: "", isCorrect: false }));

/**
 * Форма вопроса — общая для создания и редактирования.
 * Правила (один верный ответ и т.п.) окончательно проверяет сервер; здесь — только удобство.
 */
export function QuestionForm({
  initial,
  subjects,
  onSubmit,
  saving,
  error,
}: {
  initial?: Schemas["QuestionDto"];
  subjects: Schemas["SubjectDto"][];
  onSubmit: (request: QuestionRequest) => void;
  saving: boolean;
  error: unknown;
}) {
  const t = useT();
  const locale = useLocale();

  const [subjectId, setSubjectId] = useState(initial?.subjectId ?? subjects[0]?.id ?? "");
  const [type, setType] = useState<Schemas["QuestionType"]>(initial?.type ?? "single");
  const [language, setLanguage] = useState<Schemas["Language"]>(initial?.language ?? locale);
  const [difficulty, setDifficulty] = useState<Schemas["Difficulty"]>(initial?.difficulty ?? "medium");
  const [topic, setTopic] = useState(initial?.topic ?? "");
  const [context, setContext] = useState(initial?.context ?? "");
  const [text, setText] = useState(initial?.text ?? "");
  const [explanation, setExplanation] = useState(initial?.explanation ?? "");
  const [options, setOptions] = useState<Option[]>(initial?.options ?? emptyOptions());

  const single = isSingleChoice(type);

  function changeType(next: Schemas["QuestionType"]) {
    setType(next);
    // Переход на «один ответ»: оставляем отмеченным только первый верный вариант.
    if (isSingleChoice(next)) {
      const first = options.findIndex((o) => o.isCorrect);
      setOptions(options.map((o, i) => ({ ...o, isCorrect: i === first })));
    }
  }

  function toggleCorrect(index: number) {
    setOptions(
      options.map((o, i) =>
        single ? { ...o, isCorrect: i === index } : i === index ? { ...o, isCorrect: !o.isCorrect } : o,
      ),
    );
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    onSubmit({
      subjectId,
      question: {
        type,
        language,
        difficulty,
        text,
        // Пустые строки вариантов не отправляем.
        options: options.filter((o) => o.text.trim() !== ""),
        context: type === "situational" ? context : null,
        explanation: explanation || null,
        topic: topic || null,
      },
    });
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <Card className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label={t("questions.subject")}>
          <Select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} required>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("questions.type")}>
          <Select value={type} onChange={(e) => changeType(e.target.value as Schemas["QuestionType"])}>
            {questionTypes.map((v) => (
              <option key={v} value={v}>
                {t(`enums.questionType.${v}`)}
              </option>
            ))}
          </Select>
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
        <Field label={t("questions.difficulty")}>
          <Select value={difficulty} onChange={(e) => setDifficulty(e.target.value as Schemas["Difficulty"])}>
            {difficulties.map((v) => (
              <option key={v} value={v}>
                {t(`enums.difficulty.${v}`)}
              </option>
            ))}
          </Select>
        </Field>
      </Card>

      <Card className="space-y-4">
        <Field label={t("questions.topic")}>
          <Input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder={t("questions.topicPlaceholder")} />
        </Field>
        {type === "situational" && (
          <Field label={t("questions.context")} hint={t("questions.contextHint")}>
            <Textarea value={context} onChange={(e) => setContext(e.target.value)} required className="min-h-32" />
          </Field>
        )}
        <Field label={t("questions.text")} hint={t("questions.mathHint")}>
          <Textarea value={text} onChange={(e) => setText(e.target.value)} required />
        </Field>
      </Card>

      <Card className="space-y-3">
        <div>
          <div className="font-medium">{t("questions.options")}</div>
          <div className="text-xs text-muted">
            {single ? t("questions.correctHintSingle") : t("questions.correctHintMultiple")}
          </div>
        </div>
        {options.map((option, i) => (
          <div key={i} className="flex items-center gap-3">
            <input
              type={single ? "radio" : "checkbox"}
              name="correct"
              checked={option.isCorrect}
              onChange={() => toggleCorrect(i)}
              className="size-5 accent-[var(--success)]"
              aria-label="correct"
            />
            <Input
              value={option.text}
              onChange={(e) => setOptions(options.map((o, j) => (j === i ? { ...o, text: e.target.value } : o)))}
              placeholder={t("questions.optionPlaceholder", { n: i + 1 })}
              className={cx(option.isCorrect && "border-success")}
            />
            <IconButton
              icon={X}
              label={t("common.delete")}
              onClick={() => setOptions(options.filter((_, j) => j !== i))}
              disabled={options.length <= 2}
              className="shrink-0 disabled:opacity-40"
            />
          </div>
        ))}
        <Button
          type="button"
          variant="secondary"
          onClick={() => setOptions([...options, { text: "", isCorrect: false }])}
          disabled={options.length >= 8}
        >
          <Plus aria-hidden /> {t("questions.addOption")}
        </Button>
      </Card>

      <Card>
        <Field label={t("questions.explanation")} hint={t("questions.explanationHint")}>
          <Textarea value={explanation} onChange={(e) => setExplanation(e.target.value)} />
        </Field>
      </Card>

      {[context, text, explanation, ...options.map((o) => o.text)].some((v) => v.includes("$")) && (
        <Card className="space-y-3">
          <CardTitle icon={Eye}>{t("questions.preview")}</CardTitle>
          {type === "situational" && context && (
            <div className="rounded-lg border border-border bg-surface-muted p-4 text-sm whitespace-pre-wrap">
              <MathText text={context} />
            </div>
          )}
          <p className="whitespace-pre-wrap">
            <MathText text={text} />
          </p>
          <ul className="space-y-1.5 text-sm">
            {options.map((o, i) => (
              <li key={i} className={cx("flex gap-2", o.isCorrect ? "font-medium text-success" : "text-muted")}>
                <span className="w-4 shrink-0 font-semibold">{"ABCDEFGH"[i]}</span>
                <MathText text={o.text} />
              </li>
            ))}
          </ul>
          {explanation && (
            <p className="text-sm text-muted">
              <MathText text={explanation} />
            </p>
          )}
        </Card>
      )}

      <ErrorAlert error={error} />
      <Button type="submit" loading={saving}>
        <Save aria-hidden /> {t("common.save")}
      </Button>
    </form>
  );
}
