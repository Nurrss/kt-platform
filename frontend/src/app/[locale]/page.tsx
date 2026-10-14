"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Loading } from "@/components/ui";
import { homePath, useMe } from "@/lib/auth";
import { useHref } from "@/lib/i18n/provider";

/** Главная: вошёл — в свой кабинет, не вошёл — на страницу входа. */
export default function HomePage() {
  const { data: me, isError } = useMe();
  const router = useRouter();
  const href = useHref();

  useEffect(() => {
    if (me) router.replace(href(homePath(me)));
    else if (isError) router.replace(href("/login"));
  }, [me, isError, router, href]);

  return (
    <div className="mx-auto max-w-md px-4">
      <Loading />
    </div>
  );
}
