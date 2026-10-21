"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { AuthCard } from "@/components/layout/AuthCard";
import { Alert, Button, ErrorAlert, Field, Input, PasswordInput } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { homePath } from "@/lib/auth";
import { useHref, useT } from "@/lib/i18n/provider";

export default function RegisterPage() {
  // useSearchParams (ссылка-приглашение) в Next.js 16 требует Suspense вокруг.
  return (
    <Suspense>
      <RegisterForm />
    </Suspense>
  );
}

function RegisterForm() {
  const t = useT();
  const href = useHref();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ fullName: "", email: "", password: "" });
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  // По ссылке-приглашению учитель попадает в колледж коллеги, а не создаёт свой.
  const inviteToken = useSearchParams().get("invite");
  const invite = useQuery({
    queryKey: ["invite", inviteToken],
    queryFn: () => unwrap(api.GET("/api/auth/invites/{token}", { params: { path: { token: inviteToken! } } })),
    enabled: !!inviteToken,
    retry: false,
  });
  const joining = invite.data?.organizationName;

  const register = useMutation({
    mutationFn: () =>
      unwrap(api.POST("/api/auth/register-teacher", { body: { ...form, inviteToken: joining ? inviteToken : null } })),
    onSuccess: (data) => {
      queryClient.setQueryData(["me"], data.user);
      router.replace(href(homePath(data.user)));
    },
  });

  return (
    <AuthCard
      title={t("auth.registerTitle")}
      footer={
        <>
          {t("auth.haveAccount")}{" "}
          <Link href={href("/login")} className="font-medium text-primary hover:underline">
            {t("auth.loginLink")}
          </Link>
        </>
      }
    >
      {joining ? (
        <div className="mb-4">
          <Alert tone="info">
            <span className="font-medium">{t("auth.joiningCollege", { name: joining })}</span>
          </Alert>
        </div>
      ) : (
        invite.isError && (
          <div className="mb-4">
            <Alert tone="warning">{t("auth.inviteInvalid")}</Alert>
          </div>
        )
      )}
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          register.mutate();
        }}
      >
        <Field label={t("auth.fullName")}>
          <Input value={form.fullName} onChange={set("fullName")} required autoFocus />
        </Field>
        <Field label={t("auth.email")}>
          <Input type="email" value={form.email} onChange={set("email")} autoComplete="email" required />
        </Field>
        <Field label={t("auth.password")} hint={t("auth.passwordHint")}>
          <PasswordInput
            value={form.password}
            onChange={set("password")}
            autoComplete="new-password"
            minLength={8}
            required
          />
        </Field>
        <ErrorAlert error={register.error} />
        <Button type="submit" size="lg" className="w-full" loading={register.isPending}>
          {t("auth.registerButton")}
        </Button>
      </form>
    </AuthCard>
  );
}
