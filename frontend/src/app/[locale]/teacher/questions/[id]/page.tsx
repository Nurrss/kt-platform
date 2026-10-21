"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";
import { QuestionForm, type QuestionRequest } from "@/components/questions/QuestionForm";
import { ErrorAlert, Loading, PageHeader } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { useSubjects } from "@/lib/hooks/useSubjects";
import { useHref, useT } from "@/lib/i18n/provider";

export default function EditQuestionPage() {
  const t = useT();
  const href = useHref();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { id } = useParams<{ id: string }>();
  const subjects = useSubjects();
  const question = useQuery({
    queryKey: ["questions", id],
    queryFn: () => unwrap(api.GET("/api/questions/{id}", { params: { path: { id } } })),
  });

  const save = useMutation({
    mutationFn: (body: QuestionRequest) => unwrap(api.PUT("/api/questions/{id}", { params: { path: { id } }, body })),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["questions"] });
      router.push(href("/teacher/questions"));
    },
  });

  const error = subjects.error ?? question.error;
  return (
    <>
      <PageHeader back={{ href: href("/teacher/questions"), label: t("nav.questions") }} title={t("questions.editTitle")} />
      {error ? (
        <ErrorAlert error={error} />
      ) : !subjects.data || !question.data ? (
        <Loading />
      ) : (
        <QuestionForm
          initial={question.data}
          subjects={subjects.data}
          onSubmit={save.mutate}
          saving={save.isPending}
          error={save.error}
        />
      )}
    </>
  );
}
