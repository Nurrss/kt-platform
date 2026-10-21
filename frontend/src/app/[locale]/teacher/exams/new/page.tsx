"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, CalendarClock, FileCheck2, FolderOpen, Library, UserPlus, Users, type LucideIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { CredentialsCard } from "@/components/groups/CredentialsCard";
import { Alert, Button, Card, Checkbox, ErrorAlert, Field, Input, Loading, PageHeader, Select, Textarea, cx } from "@/components/ui";
import { api, unwrap, type Schemas } from "@/lib/api/client";
import { languages } from "@/lib/enums";
import { useGroups, useTemplates, useTests } from "@/lib/hooks/useLists";
import { useSubjects } from "@/lib/hooks/useSubjects";
import { useHref, useLocale, useT } from "@/lib/i18n/provider";

type Source = "pack" | "own" | "test";
type QuickResult = Schemas["QuickExamResult"];

/** Значение для <input type="datetime-local"> в местном времени: "2026-10-14T09:30". */
function toLocalInput(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function defaultWindow() {
  // По умолчанию — с текущей минуты на неделю: студенты сдают, когда удобно.
  const start = new Date();
  start.setSeconds(0, 0);
  const end = new Date(start.getTime() + 7 * 24 * 60 * 60 * 1000);
  return { start: toLocalInput(start), end: toLocalInput(end) };
}

/**
 * Мастер «Новый экзамен»: ① что сдаём ② кто сдаёт ③ когда — на одном экране.
 * Тест, предметы и группа создаются автоматически; учителю не нужно ходить по разделам.
 */
export default function NewExamPage() {
  const library = useQuery({ queryKey: ["library"], queryFn: () => unwrap(api.GET("/api/exams/library")), staleTime: Infinity });
  const subjects = useSubjects();
  const groups = useGroups();
  const tests = useTests();
  const templates = useTemplates();

  const loadError = library.error ?? subjects.error ?? groups.error ?? tests.error ?? templates.error;
  if (loadError) return <ErrorAlert error={loadError} />;
  if (!library.data || !subjects.data || !groups.data || !tests.data || !templates.data) return <Loading />;

  return (
    <Wizard library={library.data} subjects={subjects.data} groups={groups.data} tests={tests.data} templates={templates.data} />
  );
}

function Wizard({
  library,
  subjects,
  groups,
  tests,
  templates,
}: {
  library: Schemas["LibraryPackDto"][];
  subjects: Schemas["SubjectDto"][];
  groups: Schemas["GroupDto"][];
  tests: Schemas["TestSummaryDto"][];
  templates: Schemas["TestTemplate"][];
}) {
  const t = useT();
  const href = useHref();
  const locale = useLocale();
  const router = useRouter();
  const queryClient = useQueryClient();
  // Со страницы теста приходят с ?testId=… — сразу выбираем этот тест.
  const presetTestId = useSearchParams().get("testId") ?? "";

  const [source, setSource] = useState<Source>(presetTestId ? "test" : "pack");
  const [packKey, setPackKey] = useState("");
  const [language, setLanguage] = useState<Schemas["Language"]>(locale === "en" ? "en" : locale);
  const [sectionSubjects, setSectionSubjects] = useState<Record<string, string>>({});
  const [testId, setTestId] = useState(presetTestId);
  const [title, setTitle] = useState("");

  const [groupMode, setGroupMode] = useState<"existing" | "new">("existing");
  const [groupId, setGroupId] = useState("");
  const [newGroupName, setNewGroupName] = useState("");
  const [studentNames, setStudentNames] = useState("");

  const [window_] = useState(defaultWindow);
  const [startsAt, setStartsAt] = useState(window_.start);
  const [endsAt, setEndsAt] = useState(window_.end);
  const [revealAnswers, setRevealAnswers] = useState(true);
  const [allowCalculator, setAllowCalculator] = useState(true);
  const [lockOnLeave, setLockOnLeave] = useState(true);

  const [created, setCreated] = useState<QuickResult | null>(null);

  const create = useMutation({
    mutationFn: () => unwrap(api.POST("/api/exams/quick", { body: buildBody() })),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["exams"] });
      queryClient.invalidateQueries({ queryKey: ["groups"] });
      queryClient.invalidateQueries({ queryKey: ["subjects"] });
      queryClient.invalidateQueries({ queryKey: ["tests"] });
      // Новым студентам нужно раздать логины — показываем их; иначе сразу к экзамену.
      if (result.newStudents.length > 0) setCreated(result);
      else router.push(href(`/teacher/exams/${result.exam.id}`));
    },
  });

  if (created) return <Created result={created} />;

  const pack = library.find((p) => p.key === packKey) ?? library[0];
  const template = templates.find((x) => x.key === "ent-shortened");
  const hasGroups = groups.length > 0;
  const effectiveGroupMode = hasGroups ? groupMode : "new";
  const defaultTitle = source === "pack" && pack ? pack.title[locale] : (template?.title[locale] ?? "");

  function buildBody(): Schemas["QuickExamRequest"] {
    const group =
      effectiveGroupMode === "existing"
        ? { groupId: groupId || groups[0].id }
        : { newGroupName: newGroupName.trim(), newStudentNames: studentNames.split("\n").map((n) => n.trim()).filter(Boolean) };
    const what =
      source === "pack"
        ? { packKey: pack!.key }
        : source === "own"
          ? {
              language,
              sections: (template?.sections ?? []).map((s) => ({
                key: s.key,
                subjectId: sectionSubjects[s.key] || subjects[0]?.id,
              })),
            }
          : { testId: testId || tests[0].id };
    return {
      title: source === "test" ? null : title.trim() || defaultTitle,
      // Местное время из поля → ISO с часовым поясом; сервер хранит в UTC.
      startsAt: new Date(startsAt).toISOString(),
      endsAt: new Date(endsAt).toISOString(),
      revealAnswersAfterClose: revealAnswers,
      allowCalculator,
      lockOnLeave,
      ...what,
      ...group,
    } as Schemas["QuickExamRequest"];
  }

  return (
    <>
      <PageHeader back={{ href: href("/teacher/exams"), label: t("exams.title") }} title={t("wizard.title")} subtitle={t("wizard.subtitle")} />
      <form
        className="max-w-2xl space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate();
        }}
      >
        {/* ① Что сдаём */}
        <Step n={1} title={t("wizard.whatTitle")}>
          <div className="grid gap-2 sm:grid-cols-3">
            <Choice icon={Library} active={source === "pack"} onClick={() => setSource("pack")} title={t("wizard.sourcePack")} hint={t("wizard.sourcePackHint")} />
            <Choice icon={FolderOpen} active={source === "own"} onClick={() => setSource("own")} title={t("wizard.sourceOwn")} hint={t("wizard.sourceOwnHint")} />
            {tests.length > 0 && (
              <Choice icon={FileCheck2} active={source === "test"} onClick={() => setSource("test")} title={t("wizard.sourceTest")} hint={t("wizard.sourceTestHint")} />
            )}
          </div>

          {source === "pack" && pack && (
            <>
              {library.length > 1 ? (
                <Field label={t("wizard.pack")}>
                  <Select value={pack.key} onChange={(e) => setPackKey(e.target.value)}>
                    {library.map((p) => (
                      <option key={p.key} value={p.key}>
                        {p.title[locale]}
                      </option>
                    ))}
                  </Select>
                </Field>
              ) : (
                <div className="rounded-lg border border-border bg-surface-muted p-3 text-sm font-medium">{pack.title[locale]}</div>
              )}
              <p className="text-sm text-muted">
                {t("wizard.packInfo", { q: pack.questionCount, p: pack.maxScore, m: pack.durationMinutes, lang: t(`enums.language.${pack.language}`) })}
              </p>
            </>
          )}

          {source === "own" &&
            (subjects.length === 0 ? (
              <Alert tone="info">
                {t("wizard.noSubjects")}{" "}
                <Link href={href("/teacher/questions")} className="inline-flex items-center gap-1 font-semibold underline">
                  {t("nav.questions")} <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              </Alert>
            ) : (
              <>
                {template?.sections.map((s) => (
                  <Field key={s.key} label={t("tests.sectionSubject", { title: s.title[locale] })}>
                    <Select
                      value={sectionSubjects[s.key] ?? subjects[0].id}
                      onChange={(e) => setSectionSubjects((m) => ({ ...m, [s.key]: e.target.value }))}
                    >
                      {subjects.map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.name} ({x.questionCount})
                        </option>
                      ))}
                    </Select>
                  </Field>
                ))}
                <Field label={t("questions.language")}>
                  <Select value={language} onChange={(e) => setLanguage(e.target.value as Schemas["Language"])}>
                    {languages.map((l) => (
                      <option key={l} value={l}>
                        {t(`enums.language.${l}`)}
                      </option>
                    ))}
                  </Select>
                </Field>
                <p className="text-sm text-muted">{t("wizard.ownHint")}</p>
              </>
            ))}

          {source === "test" && (
            <Field label={t("exams.test")}>
              <Select value={testId || tests[0]?.id} onChange={(e) => setTestId(e.target.value)}>
                {tests.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.title} ({x.questionCount} · {x.durationMinutes} {t("common.minutes")})
                  </option>
                ))}
              </Select>
            </Field>
          )}

          {source !== "test" && (
            <Field label={t("wizard.examTitle")}>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={defaultTitle} maxLength={200} />
            </Field>
          )}
        </Step>

        {/* ② Кто сдаёт */}
        <Step n={2} title={t("wizard.whoTitle")}>
          {hasGroups && (
            <div className="grid gap-2 sm:grid-cols-2">
              <Choice icon={Users} active={groupMode === "existing"} onClick={() => setGroupMode("existing")} title={t("wizard.groupExisting")} />
              <Choice icon={UserPlus} active={groupMode === "new"} onClick={() => setGroupMode("new")} title={t("wizard.groupNew")} />
            </div>
          )}
          {effectiveGroupMode === "existing" ? (
            <Field label={t("exams.group")}>
              <Select value={groupId || groups[0]?.id} onChange={(e) => setGroupId(e.target.value)}>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} ({t("groups.studentCount", { n: g.studentCount })})
                  </option>
                ))}
              </Select>
            </Field>
          ) : (
            <>
              <Field label={t("wizard.groupName")}>
                <Input value={newGroupName} onChange={(e) => setNewGroupName(e.target.value)} placeholder={t("groups.namePlaceholder")} required maxLength={100} />
              </Field>
              <Field label={t("wizard.studentNames")} hint={t("groups.namesHint")}>
                <Textarea rows={6} value={studentNames} onChange={(e) => setStudentNames(e.target.value)} placeholder={t("wizard.studentNamesPlaceholder")} />
              </Field>
            </>
          )}
        </Step>

        {/* ③ Когда */}
        <Step n={3} title={t("wizard.whenTitle")}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("exams.startsAt")}>
              <Input type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} required />
            </Field>
            <Field label={t("exams.endsAt")}>
              <Input type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} required />
            </Field>
          </div>
          <p className="flex gap-2 text-sm text-muted">
            <CalendarClock className="mt-0.5 size-4 shrink-0" aria-hidden />
            {t("exams.windowHint")}
          </p>
          <Checkbox
            checked={revealAnswers}
            onChange={setRevealAnswers}
            label={t("exams.revealAnswers")}
            hint={t("exams.revealAnswersHint")}
          />
          <Checkbox checked={allowCalculator} onChange={setAllowCalculator} label={t("exams.allowCalculator")} hint={t("exams.allowCalculatorHint")} />
          <Checkbox checked={lockOnLeave} onChange={setLockOnLeave} label={t("exams.lockOnLeave")} hint={t("exams.lockOnLeaveHint")} />
        </Step>

        <ErrorAlert error={create.error} />
        <Button type="submit" size="lg" loading={create.isPending} disabled={source === "own" && subjects.length === 0}>
          {t("exams.create")} <ArrowRight aria-hidden />
        </Button>
      </form>
    </>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <Card className="space-y-4">
      <div className="flex items-center gap-3">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground tabular-nums">
          {n}
        </span>
        <span className="font-semibold">{title}</span>
      </div>
      {children}
    </Card>
  );
}

function Choice({
  icon: Icon,
  active,
  onClick,
  title,
  hint,
}: {
  icon: LucideIcon;
  active: boolean;
  onClick: () => void;
  title: string;
  hint?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cx(
        "flex gap-3 rounded-xl border p-3 text-left text-sm transition-colors",
        active ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border hover:border-border-strong hover:bg-surface-muted",
      )}
    >
      <span
        className={cx(
          "flex size-8 shrink-0 items-center justify-center rounded-lg",
          active ? "bg-primary text-primary-foreground" : "bg-surface-muted text-muted",
        )}
      >
        <Icon className="size-4" aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="block font-medium">{title}</span>
        {hint && <span className="mt-0.5 block text-xs text-muted">{hint}</span>}
      </span>
    </button>
  );
}

/** Экзамен создан, в новой группе есть студенты — сначала логины (их видно только сейчас). */
function Created({ result }: { result: QuickResult }) {
  const t = useT();
  const href = useHref();
  return (
    <>
      <PageHeader title={t("wizard.createdTitle")} subtitle={result.exam.title} />
      <Alert tone="success">{t("wizard.createdHint", { group: result.exam.groupName })}</Alert>
      <div className="mt-4">
        <CredentialsCard credentials={result.newStudents} groupName={result.exam.groupName} />
      </div>
      <Link href={href(`/teacher/exams/${result.exam.id}`)} className="no-print">
        <Button>
          {t("wizard.toExam")} <ArrowRight aria-hidden />
        </Button>
      </Link>
    </>
  );
}
