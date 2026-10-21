"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { QuestionForm, type QuestionRequest } from "@/components/questions/QuestionForm";
import { Button, EmptyState, ErrorAlert, Loading, PageHeader } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { useSubjects } from "@/lib/hooks/useSubjects";
import { useHref, useT } from "@/lib/i18n/provider";

export default function NewQuestionPage() {
  const t = useT();
  const href = useHref();
  const router = useRouter();
  const queryClient = useQueryClient();
  const subjects = useSubjects();

  const create = useMutation({
    mutationFn: (body: QuestionRequest) => unwrap(api.POST("/api/questions", { body })),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["questions"] });
      queryClient.invalidateQueries({ queryKey: ["subjects"] });
      router.push(href("/teacher/questions"));
    },
  });

  return (
    <>
      <PageHeader back={{ href: href("/teacher/questions"), label: t("nav.questions") }} title={t("questions.new")} />
      {subjects.isPending ? (
        <Loading />
      ) : subjects.error ? (
        <ErrorAlert error={subjects.error} />
      ) : subjects.data.length === 0 ? (
        <EmptyState>
          <p className="mb-4">{t("questions.noSubjects")}</p>
          <Link href={href("/teacher/subjects")}>
            <Button>{t("questions.createSubject")}</Button>
          </Link>
        </EmptyState>
      ) : (
        <QuestionForm subjects={subjects.data} onSubmit={create.mutate} saving={create.isPending} error={create.error} />
      )}
    </>
  );
}
