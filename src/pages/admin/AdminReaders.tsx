import { useState } from "react";
import { KeyRound, Phone, Trash2, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ConfirmDialog } from "@/src/components/ConfirmDialog";
import { EmptyState } from "@/src/components/EmptyState";
import { Field } from "@/src/components/Field";
import { PageHeader } from "@/src/components/PageHeader";
import { ReaderFormDialog } from "@/src/components/admin/ReaderFormDialog";
import { LOAN_LIMIT, loanDisplayStatus } from "@/src/lib/library";
import { btnIcon, btnOutline, btnPrimary, inputClass, overlineClass } from "@/src/lib/styles";
import { useLibraryStore } from "@/src/store/library";
import type { AdminReader } from "@/src/types";
import { cn } from "@/lib/utils";

function SetPasswordDialog({
  reader,
  onClose,
}: {
  reader: AdminReader | null;
  onClose: () => void;
}) {
  const setReaderPassword = useLibraryStore((state) => state.setReaderPassword);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  if (!reader) return null;

  const close = () => {
    setPassword("");
    setConfirm("");
    setError("");
    onClose();
  };

  const submit = async () => {
    if (pending) return;
    setError("");
    if (password.length < 8) {
      setError("密码至少需要 8 个字符。");
      return;
    }
    if (confirm !== password) {
      setError("两次输入的密码不一致。");
      return;
    }
    setPending(true);
    const result = await setReaderPassword(reader.id, password);
    setPending(false);
    if (result.ok) {
      toast.success(result.message);
      close();
    } else {
      setError(result.message);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : close())}>
      <DialogContent className="rounded-xl border-border bg-popover sm:max-w-[420px]">
        <DialogHeader className="text-left">
          <DialogTitle className="text-lg font-medium">
            {reader.username ? "重置登录密码" : "开通登录账号"}
          </DialogTitle>
          <DialogDescription>
            读者：{reader.name} · 登录名 {reader.studentId}。
            {reader.username
              ? "保存后该读者在其他设备上的会话会失效。"
              : "开通后读者可用学号与新密码登录。"}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3.5">
          <Field label={reader.username ? "新密码" : "初始密码"} htmlFor="admin-reader-password">
            <input
              id="admin-reader-password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="至少 8 个字符"
              autoComplete="new-password"
              className={inputClass}
            />
          </Field>
          <Field label="确认密码" htmlFor="admin-reader-confirm">
            <input
              id="admin-reader-confirm"
              type="password"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              autoComplete="new-password"
              className={inputClass}
            />
          </Field>
          {error ? (
            <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-xs text-danger">
              {error}
            </p>
          ) : null}
        </div>
        <DialogFooter>
          <button type="button" className={btnOutline} onClick={close} disabled={pending}>
            取消
          </button>
          <button type="button" className={btnPrimary} onClick={() => void submit()} disabled={pending}>
            {pending ? "保存中…" : reader.username ? "重置密码" : "开通账号"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function AdminReaders() {
  const readers = useLibraryStore((state) => state.readers);
  const loans = useLibraryStore((state) => state.loans);
  const deleteReader = useLibraryStore((state) => state.deleteReader);
  const [formOpen, setFormOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminReader | null>(null);
  const [passwordTarget, setPasswordTarget] = useState<AdminReader | null>(null);

  const statsFor = (readerId: string) => {
    const mine = loans.filter((loan) => loan.readerId === readerId);
    return {
      active: mine.filter((loan) => loan.status === "borrowed").length,
      overdue: mine.filter((loan) => loanDisplayStatus(loan) === "overdue").length,
      history: mine.length,
    };
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const result = await deleteReader(deleteTarget.id);
    if (result.ok) toast.success(result.message);
    else toast.error(result.message);
    setDeleteTarget(null);
  };

  return (
    <div>
      <PageHeader
        overline="读者服务"
        title="读者管理"
        description="维护读者档案，为读者开通或重置登录账号。"
        actions={
          <button type="button" className={btnPrimary} onClick={() => setFormOpen(true)}>
            <UserPlus className="size-4" />
            新增读者与账号
          </button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-4 py-3">
        <p className="text-xs text-stone">
          共 {readers.length} 位读者 · 有未归还图书的读者不可删除
        </p>
        <p className="text-[11px] text-stone">未开通账号的读者，可在卡片上直接开通</p>
      </div>

      {readers.length === 0 ? (
        <div className="rounded-lg border border-border bg-card">
          <EmptyState
            icon={Users}
            title="读者名单为空"
            description="登记第一位读者，同时创建登录账号。"
            action={
              <button
                type="button"
                onClick={() => setFormOpen(true)}
                className="rounded-lg bg-primary px-4 py-2 text-xs font-medium text-primary-foreground"
              >
                新增读者与账号
              </button>
            }
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {readers.map((reader) => {
            const stats = statsFor(reader.id);
            const canDelete = stats.active === 0;
            return (
              <article key={reader.id} className="rounded-lg border border-border bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-[4px] bg-secondary font-serif text-[15px] text-ink-soft">
                      {reader.name.slice(0, 1)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-serif text-[15px] font-medium">{reader.name}</p>
                      <p className="font-mono text-[10px] tracking-tight text-stone">
                        {reader.studentId}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!canDelete}
                    onClick={() => setDeleteTarget(reader)}
                    aria-label={`删除读者 ${reader.name}`}
                    title={canDelete ? "删除读者" : "该读者有未归还图书，暂不能删除"}
                    className={cn(
                      btnIcon,
                      "hover:bg-danger-soft hover:text-danger disabled:hover:bg-transparent disabled:hover:text-muted-foreground",
                    )}
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>

                <p className="mt-3 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <Phone className="size-3" />
                  {reader.phone}
                </p>

                <div className="mt-3 grid grid-cols-3 divide-x divide-border rounded-md bg-muted/60 py-2 text-center">
                  <div>
                    <p className="font-serif text-[15px] leading-none">
                      {stats.active}
                      <span className="text-[10px] text-stone">/{LOAN_LIMIT}</span>
                    </p>
                    <p className="mt-1 text-[10px] text-stone">在借</p>
                  </div>
                  <div>
                    <p className="font-serif text-[15px] leading-none">{stats.history}</p>
                    <p className="mt-1 text-[10px] text-stone">借阅记录</p>
                  </div>
                  <div>
                    <p
                      className={cn(
                        "font-serif text-[15px] leading-none",
                        stats.overdue > 0 && "text-danger",
                      )}
                    >
                      {stats.overdue}
                    </p>
                    <p className="mt-1 text-[10px] text-stone">逾期</p>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 border-t border-border/70 pt-3">
                  <div className="min-w-0">
                    <p className={overlineClass}>{reader.username ? "已开通账号" : "未开通账号"}</p>
                    <p className="truncate text-[10.5px] text-stone">
                      {reader.username ? `登录名 ${reader.username}` : "读者还不能登录"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPasswordTarget(reader)}
                    className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md border border-border bg-card px-2.5 text-[11px] text-ink-soft transition-colors hover:bg-muted"
                  >
                    <KeyRound className="size-3.5" />
                    {reader.username ? "重置密码" : "开通账号"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ReaderFormDialog open={formOpen} onOpenChange={setFormOpen} />
      <SetPasswordDialog reader={passwordTarget} onClose={() => setPasswordTarget(null)} />
      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={`移除读者 ${deleteTarget?.name ?? ""}？`}
        description="该读者的登录账号与历史借阅记录会一并删除，此操作不可撤销。"
        confirmLabel="移除读者"
        destructive
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
