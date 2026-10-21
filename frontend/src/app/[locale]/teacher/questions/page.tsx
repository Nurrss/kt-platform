"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { Badge, Button, Card, ConfirmButton, EmptyState, ErrorAlert, Input, Loading, PageHeader, Pager, Select } from "@/components/ui";
import { api, unwrap, type Schemas } from "@/lib/api/client";
import { difficulties, languages, questionStatuses, questionTypes } from "@/lib/enums";
import { useDebouncedValue } from "@/lib/hooks/useDebouncedValue";
import { useSubjects } from "@/lib/hooks/useSubjects";
import { useHref, useT } from "@/lib/i18n/provider";

const PAGE_SIZE = 20;

type Filters = { subjectId: string; type: string; status: string; language: string; difficulty: string; search: string };

export default function QuestionsPage() {
  const t = useT();
  const href = useHref();
  const subjects = useSubjects();
  const [filters, setFilters] = useState<Filters>({ subjectId: "", type: "", status: "", language: "", difficulty: "", search: "" });
  const [page, setPage] = useState(1);

  const setFilter = (key: keyof Filters) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFilters((f) => ({ ...f, [key]: e.target.value }));
    setPage(1);
  };

  // Поиск — с паузой: запрос уходит, когда учитель перестал печатать.
  const search = useDebouncedValue(filters.search);

  const questions = useQuery({
    queryKey: ["questions", "list", { ...filters, search }, page],
    queryFn: () =>
      unwrap(
        api.GET("/api/questions", {
          params: {
            query: {
              // Пустые фильтры не отправляем.
              SubjectId: filters.subjectId || undefined,
              Type: filters.type || undefined,
              Status: filters.status || undefined,
              Language: filters.language || undefined,
              Difficulty: filters.difficulty || undefined,
              Search: search || undefined,
              Page: page,
              PageSize: PAGE_SIZE,
            },
          },
        }),
      ),
    placeholderData: keepPreviousData, // при смене страницы старый список не исчезает
  });

  const subjectName = (id: string) => subjects.data?.find((s) => s.id === id)?.name ?? "";

  return (
    <>
      <PageHeader
        title={t("questions.title")}
        actions={
          <>
            <Link href={href("/teacher/subjects")}>
              <Button variant="ghost">{t("nav.subjects")}</Button>
            </Link>
            <Link href={href("/teacher/tests")}>
              <Button variant="ghost">{t("nav.tests")}</Button>
            </Link>
            <Link href={href("/teacher/questions/import")}>
              <Button variant="secondary">{t("questions.import")}</Button>
            </Link>
            <Link href={href("/teacher/questions/new")}>
              <Button>+ {t("questions.new")}</Button>
            </Link>
          </>
        }
      />

      <Card className="mb-4 grid grid-cols-2 gap-3 p-4 sm:grid-cols-3 lg:grid-cols-6">
        <Input placeholder={t("common.search")} value={filters.search} onChange={setFilter("search")} className="col-span-2 sm:col-span-3 lg:col-span-1" />
        <Select value={filters.subjectId} onChange={setFilter("subjectId")} aria-label={t("questions.subject")}>
          <option value="">{t("questions.subject")}: {t("common.all")}</option>
          {subjects.data?.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
        <EnumFilter label={t("questions.type")} value={filters.type} onChange={setFilter("type")} values={questionTypes} prefix="enums.questionType" />
        <EnumFilter label={t("questions.status")} value={filters.status} onChange={setFilter("status")} values={questionStatuses} prefix="enums.questionStatus" />
        <EnumFilter label={t("questions.language")} value={filters.language} onChange={setFilter("language")} values={languages} prefix="enums.language" />
        <EnumFilter label={t("questions.difficulty")} value={filters.difficulty} onChange={setFilter("difficulty")} values={difficulties} prefix="enums.difficulty" />
      </Card>

      {questions.isPending ? (
        <Loading />
      ) : questions.error ? (
        <ErrorAlert error={questions.error} />
      ) : questions.data.items.length === 0 ? (
        <>
          <EmptyState>{t("questions.empty")}</EmptyState>
          <Pager page={page} total={questions.data.total} pageSize={PAGE_SIZE} onChange={setPage} />
        </>
      ) : (
        <>
          <div className="mb-3 text-sm text-muted">{t("common.total", { n: questions.data.total })}</div>
          <div className="space-y-3">
            {questions.data.items.map((q) => (
              <QuestionCard key={q.id} question={q} subjectName={subjectName(q.subjectId)} />
            ))}
          </div>
          <Pager page={page} total={questions.data.total} pageSize={PAGE_SIZE} onChange={setPage} />
        </>
      )}
    </>
  );
}

function EnumFilter({
  label,
  value,
  onChange,
  values,
  prefix,
}: {
  label: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  values: readonly string[];
  prefix: string;
}) {
  const t = useT();
  return (
    <Select value={value} onChange={onChange} aria-label={label}>
      <option value="">
        {label}: {t("common.all")}
      </option>
      {values.map((v) => (
        <option key={v} value={v}>
          {t(`${prefix}.${v}`)}
        </option>
      ))}
    </Select>
  );
}

/** Карточка вопроса: текст, варианты (верные отмечены), действия. Удобно проверять черновики. */
function QuestionCard({ question: q, subjectName }: { question: Schemas["QuestionDto"]; subjectName: string }) {
  const t = useT();
  const href = useHref();
  const queryClient = useQueryClient();
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["questions"] });
    queryClient.invalidateQueries({ queryKey: ["subjects"] });
  };

  const approve = useMutation({
    mutationFn: () => unwrap(api.POST("/api/questions/{id}/approve", { params: { path: { id: q.id } } })),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: () => unwrap(api.DELETE("/api/questions/{id}", { params: { path: { id: q.id } } })),
    onSuccess: refresh,
  });

  return (
    <Card className="p-4">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <Badge tone={q.status === "approved" ? "success" : "warning"}>{t(`enums.questionStatus.${q.status}`)}</Badge>
        <Badge tone="primary">{t(`enums.questionType.${q.type}`)}</Badge>
        <Badge>{t(`enums.language.${q.language}`)}</Badge>
        <Badge>{t(`enums.difficulty.${q.difficulty}`)}</Badge>
        <span className="text-xs text-muted">
          {subjectName}
          {q.topic && ` · ${q.topic}`}
        </span>
      </div>
      {q.context && <p className="mb-2 whitespace-pre-wrap rounded-lg bg-background p-3 text-sm text-muted">{q.context}</p>}
      <p className="whitespace-pre-wrap font-medium">{q.text}</p>
      <ul className="mt-2 space-y-1 text-sm">
        {q.options.map((o, i) => (
          <li key={i} className={o.isCorrect ? "font-medium text-success" : "text-muted"}>
            {o.isCorrect ? "✓" : "○"} {o.text}
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {q.status === "draft" && (
          <Button onClick={() => approve.mutate()} loading={approve.isPending}>
            {t("questions.approve")}
          </Button>
        )}
        <Link href={href(`/teacher/questions/${q.id}`)}>
          <Button variant="ghost">{t("common.edit")}</Button>
        </Link>
        <ConfirmButton onConfirm={() => remove.mutate()} loading={remove.isPending}>
          {t("common.delete")}
        </ConfirmButton>
      </div>
      <div className="mt-2 empty:hidden">
        <ErrorAlert error={approve.error ?? remove.error} />
      </div>
    </Card>
  );
}
