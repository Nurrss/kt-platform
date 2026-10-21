"use client";

import { KeyRound, Printer, X } from "lucide-react";
import { Button, Card, IconButton } from "@/components/ui";
import type { Schemas } from "@/lib/api/client";
import { useT } from "@/lib/i18n/provider";

type Credentials = Schemas["StudentCredentialsDto"];

/**
 * Логины и пароли новых студентов. На экране — таблица; при печати — карточки с линиями отреза:
 * учитель печатает лист, разрезает и раздаёт студентам. Пароли показываются только один раз.
 */
export function CredentialsCard({
  credentials,
  groupName,
  onClose,
}: {
  credentials: Credentials[];
  groupName?: string;
  onClose?: () => void;
}) {
  const t = useT();
  const site = typeof window === "undefined" ? "" : window.location.host;

  return (
    <Card className="mb-6 border-primary print:border-0 print:p-0">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 print:hidden">
        <div>
          <div className="flex items-center gap-2 font-semibold">
            <KeyRound className="size-[18px] text-muted" aria-hidden />
            {t("groups.credentialsTitle")}
            {groupName && ` — ${groupName}`}
          </div>
          <div className="text-sm text-warning">{t("groups.credentialsHint")}</div>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => window.print()}>
            <Printer aria-hidden /> {t("groups.printCards")}
          </Button>
          {onClose && (
            <IconButton icon={X} label={t("common.close")} onClick={onClose} />
          )}
        </div>
      </div>

      <table className="w-full text-sm print:hidden">
        <thead className="text-left text-muted">
          <tr>
            <th className="py-2">{t("auth.fullName")}</th>
            <th>{t("groups.login")}</th>
            <th>{t("groups.password")}</th>
          </tr>
        </thead>
        <tbody>
          {credentials.map((c) => (
            <tr key={c.id} className="border-t border-border">
              <td className="py-2">{c.fullName}</td>
              <td className="font-mono">{c.login}</td>
              <td className="font-mono">{c.password}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Только для печати: по 2 карточки в ряд, пунктир — линия отреза. */}
      <div className="hidden grid-cols-2 print:grid">
        {credentials.map((c) => (
          <div key={c.id} className="break-inside-avoid border border-dashed border-black p-4 text-black">
            <div className="text-xs">{site}</div>
            <div className="mt-1 font-semibold">{c.fullName}</div>
            {groupName && <div className="text-xs">{groupName}</div>}
            <div className="mt-2 text-sm">
              {t("groups.login")}: <span className="font-mono text-base font-semibold">{c.login}</span>
            </div>
            <div className="text-sm">
              {t("groups.password")}: <span className="font-mono text-base font-semibold">{c.password}</span>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
