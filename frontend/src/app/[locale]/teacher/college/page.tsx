"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, History, Link2, Pencil, Power, RefreshCw, ShieldCheck, Trash2, UserPlus, Users, X } from "lucide-react";
import { useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardTitle,
  ConfirmButton,
  EmptyState,
  ErrorAlert,
  IconButton,
  Input,
  Loading,
  PageHeader,
  Pager,
  Tabs,
  cx,
} from "@/components/ui";
import { api, unwrap, type Schemas } from "@/lib/api/client";
import { useFormatDate, useLocale, useT } from "@/lib/i18n/provider";

type Organization = Schemas["OrganizationDto"];
type Tab = "teachers" | "audit";
type NewLink = { url: string; expiresAt: string };

/** Колледж: коллеги, приглашение по ссылке, журнал действий (журнал и управление — только владельцу). */
export default function CollegePage() {
  const t = useT();
  const [tab, setTab] = useState<Tab>("teachers");
  // Свежую ссылку храним здесь, а не в карточке: при переключении вкладок она не должна пропадать.
  const [link, setLink] = useState<NewLink | null>(null);
  const org = useQuery({ queryKey: ["organization"], queryFn: () => unwrap(api.GET("/api/organization")) });

  if (org.isPending) return <Loading />;
  if (org.error) return <ErrorAlert error={org.error} />;

  return (
    <>
      <CollegeHeader org={org.data} />
      {org.data.isOwner && (
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            { value: "teachers", label: t("college.teachers"), icon: Users, count: org.data.teachers.length },
            { value: "audit", label: t("college.audit"), icon: History },
          ]}
        />
      )}
      {tab === "audit" && org.data.isOwner ? (
        <AuditLog />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          <Teachers org={org.data} />
          {org.data.isOwner ? <InviteCard org={org.data} link={link} setLink={setLink} /> : <Alert tone="info">{t("college.notOwnerHint")}</Alert>}
        </div>
      )}
    </>
  );
}

function useSetOrganization() {
  const queryClient = useQueryClient();
  return (org: Organization) => queryClient.setQueryData(["organization"], org);
}

function CollegeHeader({ org }: { org: Organization }) {
  const t = useT();
  const setOrg = useSetOrganization();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(org.name);
  const rename = useMutation({
    mutationFn: () => unwrap(api.PUT("/api/organization", { body: { name } })),
    onSuccess: (data) => {
      setOrg(data);
      setEditing(false);
    },
  });

  if (editing)
    return (
      <form
        className="mb-6 flex max-w-xl flex-wrap items-start gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          rename.mutate();
        }}
      >
        <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={200} required autoFocus className="min-w-60 flex-1" />
        <Button type="submit" loading={rename.isPending}>
          <Check aria-hidden /> {t("common.save")}
        </Button>
        <IconButton icon={X} label={t("common.cancel")} onClick={() => setEditing(false)} />
        <div className="w-full">
          <ErrorAlert error={rename.error} />
        </div>
      </form>
    );

  return (
    <PageHeader
      title={org.name}
      subtitle={t("college.subtitle")}
      actions={
        org.isOwner && (
          <Button variant="secondary" onClick={() => setEditing(true)}>
            <Pencil aria-hidden /> {t("college.rename")}
          </Button>
        )
      }
    />
  );
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

function Teachers({ org }: { org: Organization }) {
  const t = useT();
  const formatDate = useFormatDate();
  const setOrg = useSetOrganization();
  const action = useMutation({
    mutationFn: ({ id, kind }: { id: string; kind: "disable" | "enable" | "owner" }) =>
      unwrap(
        kind === "disable"
          ? api.POST("/api/organization/teachers/{id}/disable", { params: { path: { id } } })
          : kind === "enable"
            ? api.POST("/api/organization/teachers/{id}/enable", { params: { path: { id } } })
            : api.POST("/api/organization/teachers/{id}/owner", { params: { path: { id } } }),
      ),
    onSuccess: setOrg,
  });

  return (
    <Card className="h-fit p-0">
      <div className="p-5 pb-0">
        <CardTitle icon={Users}>{t("college.teachers")}</CardTitle>
      </div>
      <ul className="divide-y divide-border">
        {org.teachers.map((m) => (
          <li key={m.id} className={cx("flex flex-wrap items-center gap-3 px-5 py-3", m.isDisabled && "opacity-60")}>
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
              {initials(m.fullName)}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="truncate font-medium">{m.fullName}</span>
                {m.isMe && <Badge>{t("college.you")}</Badge>}
                {m.isOwner && (
                  <Badge tone="primary" icon={ShieldCheck}>
                    {t("college.owner")}
                  </Badge>
                )}
                {m.isDisabled && <Badge tone="danger">{t("college.disabled")}</Badge>}
              </div>
              <div className="truncate text-xs text-muted">
                {m.email} · {t("college.since", { date: formatDate(m.createdAt, false) })}
              </div>
            </div>
            {org.isOwner && !m.isMe && !m.isOwner && (
              <div className="flex gap-1">
                {m.isDisabled ? (
                  <Button variant="ghost" size="sm" onClick={() => action.mutate({ id: m.id, kind: "enable" })}>
                    <Power aria-hidden /> {t("college.enable")}
                  </Button>
                ) : (
                  <>
                    <Button variant="ghost" size="sm" onClick={() => action.mutate({ id: m.id, kind: "owner" })}>
                      <ShieldCheck aria-hidden /> <span className="hidden sm:inline">{t("college.makeOwner")}</span>
                    </Button>
                    <ConfirmButton size="sm" onConfirm={() => action.mutate({ id: m.id, kind: "disable" })}>
                      <Power aria-hidden /> <span className="hidden sm:inline">{t("college.disable")}</span>
                    </ConfirmButton>
                  </>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
      <div className="px-5 pb-4 empty:hidden">
        <ErrorAlert error={action.error} />
      </div>
    </Card>
  );
}

/** Ссылка-приглашение. Полную ссылку видно только сразу после создания — в базе хранится лишь её хеш. */
function InviteCard({ org, link, setLink }: { org: Organization; link: NewLink | null; setLink: (link: NewLink | null) => void }) {
  const t = useT();
  const locale = useLocale();
  const formatDate = useFormatDate();
  const queryClient = useQueryClient();
  const [copied, setCopied] = useState(false);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["organization"] });
  const create = useMutation({
    mutationFn: () => unwrap(api.POST("/api/organization/invite")),
    onSuccess: (invite) => {
      setLink({ url: `${window.location.origin}/${locale}/register?invite=${invite.token}`, expiresAt: invite.expiresAt });
      setCopied(false);
      refresh();
    },
  });
  const revoke = useMutation({
    mutationFn: () => unwrap(api.DELETE("/api/organization/invite")),
    onSuccess: () => {
      setLink(null);
      refresh();
    },
  });

  async function copy() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link.url);
      setCopied(true);
    } catch {
      // буфер обмена недоступен (старый браузер) — ссылку можно выделить и скопировать вручную
    }
  }

  const expiresAt = link?.expiresAt ?? org.inviteExpiresAt;

  return (
    <Card className="h-fit">
      <CardTitle icon={UserPlus}>{t("college.inviteTitle")}</CardTitle>
      <p className="mb-4 text-sm text-muted">{t("college.inviteText")}</p>

      {link ? (
        <div className="space-y-3">
          <div className="flex gap-2">
            <Input readOnly value={link.url} onFocus={(e) => e.target.select()} className="font-mono text-xs" />
            <Button variant={copied ? "subtle" : "primary"} onClick={copy} aria-label={t("college.copy")}>
              {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
              <span className="hidden sm:inline">{copied ? t("college.copied") : t("college.copy")}</span>
            </Button>
          </div>
          <p className="text-xs text-muted">{t("college.linkOnce")}</p>
        </div>
      ) : expiresAt ? (
        <Alert tone="info">{t("college.activeLink")}</Alert>
      ) : null}

      {expiresAt && (
        <p className="mt-3 flex items-center gap-1.5 text-xs text-muted">
          <Link2 className="size-3.5" aria-hidden /> {t("college.validUntil", { date: formatDate(expiresAt) })}
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant={expiresAt ? "secondary" : "primary"} onClick={() => create.mutate()} loading={create.isPending}>
          {expiresAt ? <RefreshCw aria-hidden /> : <Link2 aria-hidden />}
          {expiresAt ? t("college.newLink") : t("college.createLink")}
        </Button>
        {expiresAt && (
          <ConfirmButton onConfirm={() => revoke.mutate()} loading={revoke.isPending}>
            <Trash2 aria-hidden /> {t("college.revoke")}
          </ConfirmButton>
        )}
      </div>
      <div className="mt-3 empty:hidden">
        <ErrorAlert error={create.error ?? revoke.error} />
      </div>
    </Card>
  );
}

const PAGE_SIZE = 50;

function AuditLog() {
  const t = useT();
  const formatDate = useFormatDate();
  const [page, setPage] = useState(1);
  const audit = useQuery({
    queryKey: ["organization", "audit", page],
    queryFn: () => unwrap(api.GET("/api/organization/audit", { params: { query: { page, pageSize: PAGE_SIZE } } })),
    placeholderData: keepPreviousData,
  });

  if (audit.isPending) return <Loading />;
  if (audit.error) return <ErrorAlert error={audit.error} />;
  if (audit.data.items.length === 0)
    return (
      <EmptyState icon={History} title={t("college.auditEmptyTitle")}>
        {t("college.auditEmpty")}
      </EmptyState>
    );

  return (
    <>
      <Card className="p-0">
        <ul className="divide-y divide-border">
          {audit.data.items.map((e) => (
            <li key={e.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 px-5 py-3 text-sm">
              <span className="w-36 shrink-0 text-xs text-muted tabular-nums">{formatDate(e.createdAt)}</span>
              <span className="font-medium">{e.userName}</span>
              <span className="text-muted">{t(`audit.${e.action}`)}</span>
              {e.target && <span className="min-w-0 truncate">«{e.target}»</span>}
            </li>
          ))}
        </ul>
      </Card>
      <Pager page={page} total={audit.data.total} pageSize={PAGE_SIZE} onChange={setPage} />
    </>
  );
}
