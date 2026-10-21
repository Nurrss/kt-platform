"use client";

import { useQuery } from "@tanstack/react-query";
import { Send } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Badge, Button, Card, ErrorAlert, Loading, PageHeader, Stat } from "@/components/ui";
import { MathText } from "@/components/ui/MathText";
import { api, unwrap } from "@/lib/api/client";
import { useHref, useT } from "@/lib/i18n/provider";

export default function TestPage() {
  const t = useT();
  const href = useHref();
  const { id } = useParams<{ id: string }>();
  const test = useQuery({
    queryKey: ["tests", id],
    queryFn: () => unwrap(api.GET("/api/tests/{id}", { params: { path: { id } } })),
  });

  if (test.isPending) return <Loading />;
  if (test.error) return <ErrorAlert error={test.error} />;
  const data = test.data;
  // Сквозная нумерация: номер первого вопроса каждого раздела.
  const offsets = data.sections.map((_, i) => data.sections.slice(0, i).reduce((sum, s) => sum + s.items.length, 0));

  return (
    <>
      <PageHeader
        back={{ href: href("/teacher/tests"), label: t("tests.title") }}
        title={data.title}
        subtitle={t(`enums.language.${data.language}`)}
        actions={
          <Link href={href(`/teacher/exams/new?testId=${data.id}`)}>
            <Button>
              <Send aria-hidden /> {t("tests.assign")}
            </Button>
          </Link>
        }
      />
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label={t("tests.questions")} value={data.sections.reduce((s, x) => s + x.items.length, 0)} />
        <Stat label={t("tests.maxScore")} value={data.maxScore} />
        <Stat label={t("tests.duration")} value={`${data.durationMinutes} ${t("common.minutes")}`} />
        <Stat label={`${t("tests.passingScore")} / ${t("tests.sectionMin")}`} value={`${data.passingScore} / ${data.sectionMinScore}`} />
      </div>
      <div className="space-y-6">
        {data.sections.map((section, sectionIndex) => (
          <Card key={sectionIndex}>
            <div className="mb-3 font-semibold">{section.title}</div>
            <ol className="space-y-2">
              {section.items.map((item, i) => {
                const n = offsets[sectionIndex] + i + 1;
                return (
                  <li key={item.questionId} className="flex gap-3 border-t border-border pt-2 text-sm first:border-0 first:pt-0">
                    <span className="w-6 shrink-0 text-muted">{n}.</span>
                    <div className="flex-1">
                      {item.text ? <MathText text={item.text} /> : <span className="text-danger">{t("tests.deletedQuestion")}</span>}
                      <div className="mt-1 flex flex-wrap gap-2">
                        {item.type && <Badge tone="primary">{t(`enums.questionType.${item.type}`)}</Badge>}
                        {item.status === "draft" && <Badge tone="warning">{t("enums.questionStatus.draft")}</Badge>}
                        <Badge>{t("attempt.points", { n: item.points })}</Badge>
                      </div>
                    </div>
                    <Link href={href(`/teacher/questions/${item.questionId}`)} className="text-primary hover:underline">
                      {t("common.edit")}
                    </Link>
                  </li>
                );
              })}
            </ol>
          </Card>
        ))}
      </div>
    </>
  );
}
