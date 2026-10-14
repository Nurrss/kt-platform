"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AuthCard } from "@/components/layout/AuthCard";
import { Button, ErrorAlert, Field, Input } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { homePath } from "@/lib/auth";
import { useHref, useT } from "@/lib/i18n/provider";

export default function RegisterPage() {
  const t = useT();
  const href = useHref();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ fullName: "", email: "", password: "", organizationName: "" });
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const register = useMutation({
    mutationFn: () => unwrap(api.POST("/api/auth/register-teacher", { body: form })),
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
          <Link href={href("/login")} className="text-primary hover:underline">
            {t("auth.loginLink")}
          </Link>
        </>
      }
    >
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
        <Field label={t("auth.organization")}>
          <Input
            value={form.organizationName}
            onChange={set("organizationName")}
            placeholder={t("auth.organizationPlaceholder")}
            required
          />
        </Field>
        <Field label={t("auth.email")}>
          <Input type="email" value={form.email} onChange={set("email")} autoComplete="email" required />
        </Field>
        <Field label={t("auth.password")} hint={t("auth.passwordHint")}>
          <Input
            type="password"
            value={form.password}
            onChange={set("password")}
            autoComplete="new-password"
            minLength={8}
            required
          />
        </Field>
        <ErrorAlert error={register.error} />
        <Button type="submit" className="w-full" loading={register.isPending}>
          {t("auth.registerButton")}
        </Button>
      </form>
    </AuthCard>
  );
}
