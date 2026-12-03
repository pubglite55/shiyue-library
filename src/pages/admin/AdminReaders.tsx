import { useMemo, useRef, useState } from "react";
import { KeyRound, Phone, Search, SearchX, Trash2, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ConfirmDialog } from "@/src/components/ConfirmDialog";
import { EmptyState } from "@/src/components/EmptyState";
import { Field } from "@/src/components/Field";
import { PageHeader } from "@/src/components/PageHeader";
import { ReaderFormDialog } from "@/src/components/admin/ReaderFormDialog";
import { LOAN_LIMIT, loanDisplayStatus } from "@/src/lib/library";
import { btnOutline, btnPrimary, inputClass, selectClass } from "@/src/lib/styles";
import { useLibraryStore } from "@/src/store/library";
import type { AdminReader } from "@/src/types";
import { cn } from "@/lib/utils";

function SetPasswordDialog({ reader, onClose }: { reader: AdminReader | null; onClose: () => void }) {
  const setReaderPassword = useLibraryStore((state) => state.setReaderPassword);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const inFlight = useRef(false);
  const readerId = reader?.id;

  if (!reader || !readerId) return null;
  const targetId: string = readerId;

  const close = () => {
    if (inFlight.current) return;
    setPassword("");
    setConfirm("");
    setError("");
    onClose();
  };

  async function submit() {
    if (inFlight.current) return;
    setError("");
    if (password.length < 8) return setError("密码至少需要 8 个字符。");
    if (confirm !== password) return setError("两次输入的密码不一致。");
    inFlight.current = true;
    setPending(true);
    try {
      const result = await setReaderPassword(targetId, password);
      if (result.ok) {
        toast.success(result.message);
        setPassword("");
        setConfirm("");
        setError("");
        onClose();
      } else setError(result.message);
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : close())}>
      <DialogContent className="border-border bg-popover sm:max-w-[420px]">
        <DialogHeader className="text-left">
          <DialogTitle className="font-serif text-2xl font-semibold">{reader.username ? "重置登录密码" : "开通登录账号"}</DialogTitle>
          <DialogDescription>{reader.name} · 登录名 {reader.studentId}。{reader.username ? "保存后其他设备的旧会话会失效。" : "开通后读者可用学号与新密码登录。"}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <Field label={reader.username ? "新密码" : "初始密码"} htmlFor="admin-reader-password"><input id="admin-reader-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="至少 8 个字符" autoComplete="new-password" className={inputClass} /></Field>
          <Field label="确认密码" htmlFor="admin-reader-confirm"><input id="admin-reader-confirm" type="password" value={confirm} onChange={(event) => setConfirm(event.target.value)} autoComplete="new-password" className={inputClass} /></Field>
          {error && <p role="alert" className="rounded-[3px] bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
        </div>
        <DialogFooter><button type="button" className={btnOutline} onClick={close} disabled={pending}>取消</button><button type="button" className={btnPrimary} onClick={() => void submit()} disabled={pending}>{pending ? "保存中…" : reader.username ? "重置密码" : "开通账号"}</button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const columns = "lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)_auto]";

export function AdminReaders() {
  const readers = useLibraryStore((state) => state.readers);
  const loans = useLibraryStore((state) => state.loans);
  const deleteReader = useLibraryStore((state) => state.deleteReader);
  const [formOpen, setFormOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [deleteTarget, setDeleteTarget] = useState<AdminReader | null>(null);
  const [passwordTarget, setPasswordTarget] = useState<AdminReader | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const deletion = useRef(false);

  const rows = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return readers.map((reader) => {
      const mine = loans.filter((loan) => loan.readerId === reader.id);
      const active = mine.filter((loan) => loan.status === "borrowed").length;
      const overdue = mine.filter((loan) => loanDisplayStatus(loan) === "overdue").length;
      return { reader, active, overdue, history: mine.length };
    }).filter(({ reader, active, overdue }) => {
      const matches = !keyword || [reader.name, reader.studentId, reader.phone, reader.username].some((value) => value?.toLowerCase().includes(keyword));
      if (!matches) return false;
      if (filter === "opened") return Boolean(reader.username);
      if (filter === "unopened") return !reader.username;
      if (filter === "active") return active > 0;
      if (filter === "overdue") return overdue > 0;
      return true;
    }).sort((a, b) => b.active - a.active || b.overdue - a.overdue || a.reader.name.localeCompare(b.reader.name, "zh-CN"));
  }, [filter, loans, query, readers]);

  const opened = readers.filter((reader) => Boolean(reader.username)).length;
  const unopened = readers.length - opened;
  const activeReaders = new Set(loans.filter((loan) => loan.status === "borrowed").map((loan) => loan.readerId)).size;

  async function confirmDelete() {
    if (!deleteTarget || deletion.current) return;
    deletion.current = true;
    setPending(deleteTarget.id);
    try {
      const result = await deleteReader(deleteTarget.id);
      if (result.ok) toast.success(result.message);
      else toast.error(result.message);
      setDeleteTarget(null);
    } finally {
      deletion.current = false;
      setPending(null);
    }
  }

  return (
    <div>
      <PageHeader overline="馆务台 / 读者" title="读者管理" description="维护读者档案，开通或重置登录账号。" actions={<button type="button" className={cn(btnPrimary, "min-h-11")} onClick={() => setFormOpen(true)}><UserPlus aria-hidden="true" className="size-4" />新增读者与账号</button>} />
      <section aria-label="读者工作台" className="border border-border bg-card">
        <div className="grid gap-3 border-b border-border p-4 sm:grid-cols-3 sm:p-5">
          <div className="border-l-2 border-primary pl-3"><p className="text-xs text-muted-foreground">读者总数</p><p className="mt-1 text-2xl font-semibold tabular-nums">{readers.length}<span className="ml-1 text-xs font-normal text-muted-foreground">位</span></p></div>
          <div className="border-l-2 border-border pl-3"><p className="text-xs text-muted-foreground">已开通账号</p><p className="mt-1 text-2xl font-semibold tabular-nums">{opened}<span className="ml-1 text-xs font-normal text-muted-foreground">位</span></p></div>
          <div className="border-l-2 border-border pl-3"><p className="text-xs text-muted-foreground">当前在借读者</p><p className="mt-1 text-2xl font-semibold tabular-nums">{activeReaders}<span className="ml-1 text-xs font-normal text-muted-foreground">位</span></p></div>
        </div>
        <div className="space-y-3 border-b border-border p-4 sm:p-5">
          <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_10rem]">
            <div className="relative"><Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone" /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="姓名、学号、电话或登录名" aria-label="搜索读者" className={cn(inputClass, "min-h-11 pl-9 text-base")} /></div>
            <select value={filter} onChange={(event) => setFilter(event.target.value)} aria-label="读者账号状态" className={cn(selectClass, "min-h-11")}><option value="all">全部读者</option><option value="opened">已开通账号</option><option value="unopened">未开通账号</option><option value="active">当前在借</option><option value="overdue">有逾期</option></select>
          </div>
          <div className="flex items-center justify-between gap-3 text-sm"><p aria-live="polite" className="text-muted-foreground">显示 {rows.length} 位读者</p><p className="text-muted-foreground">未开通 {unopened} 位</p></div>
        </div>
        {rows.length ? (
          <>
            <div aria-hidden="true" className={cn("hidden gap-4 border-b border-border bg-muted/60 px-5 py-3 text-sm font-medium text-muted-foreground lg:grid", columns)}><span>读者</span><span>账号</span><span>借阅</span><span>操作</span></div>
            <ul aria-label="读者结果" className="divide-y divide-border">
              {rows.map(({ reader, active, overdue, history }) => {
                const hasAccount = Boolean(reader.username);
                const cannotDelete = active > 0;
                return (
                  <li key={reader.id} className={cn("grid grid-cols-2 gap-x-4 gap-y-3 px-4 py-4 sm:px-5 lg:items-center", columns)}>
                    <div className="col-span-2 flex min-w-0 items-center gap-3 lg:col-span-1">
                      <span className="grid size-10 shrink-0 place-items-center rounded-[4px] bg-secondary font-serif text-lg text-ink-soft">{reader.name.slice(0, 1)}</span>
                      <div className="min-w-0"><h2 className="font-serif text-base font-semibold wrap-break-word">{reader.name}</h2><p className="mt-1 font-mono text-xs text-muted-foreground wrap-break-word">{reader.studentId}</p><p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><Phone aria-hidden="true" className="size-3" />{reader.phone}</p></div>
                    </div>
                    <div className="min-w-0 text-sm"><p className={hasAccount ? "text-foreground" : "text-muted-foreground"}>{hasAccount ? "已开通账号" : "未开通账号"}</p><p className="mt-1 truncate font-mono text-xs text-muted-foreground">{hasAccount ? reader.username : "读者还不能登录"}</p></div>
                    <div className="min-w-0 text-sm"><p className="tabular-nums">在借 <strong>{active}</strong> / {LOAN_LIMIT} · 历史 {history}</p><p className={cn("mt-1 text-xs", overdue > 0 ? "font-medium text-danger" : "text-muted-foreground")}>{overdue > 0 ? `逾期 ${overdue} 本` : "无逾期"}</p></div>
                    <div className="col-span-2 flex flex-wrap gap-2 lg:col-span-1 lg:justify-end">
                      <button type="button" className={cn(btnOutline, "min-h-11")} onClick={() => setPasswordTarget(reader)}><KeyRound aria-hidden="true" className="size-4" />{hasAccount ? "重置密码" : "开通账号"}</button>
                      <button type="button" disabled={cannotDelete || pending !== null} title={cannotDelete ? "有未归还借阅，不能删除" : "删除读者"} aria-label={`删除读者 ${reader.name}`} className={cn(btnOutline, "min-h-11 text-danger")} onClick={() => setDeleteTarget(reader)}>{pending === reader.id ? "删除中…" : "删除"}</button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        ) : <EmptyState icon={query || filter !== "all" ? SearchX : Users} title={query || filter !== "all" ? "没有符合条件的读者" : "还没有读者"} description={query || filter !== "all" ? "试试其他关键词或状态。" : "登记第一位读者并创建账号。"} action={query || filter !== "all" ? <button type="button" className={btnOutline} onClick={() => { setQuery(""); setFilter("all"); }}>清除筛选</button> : <button type="button" className={btnPrimary} onClick={() => setFormOpen(true)}>新增读者与账号</button>} />}
      </section>
      <p className="mt-4 text-sm text-muted-foreground">有未归还借阅的读者不能删除。删除读者会同时移除账号和历史借阅记录。</p>
      <ReaderFormDialog open={formOpen} onOpenChange={setFormOpen} />
      <SetPasswordDialog reader={passwordTarget} onClose={() => setPasswordTarget(null)} />
      <ConfirmDialog open={deleteTarget !== null} onOpenChange={(open) => { if (!open && !deletion.current) setDeleteTarget(null); }} title={`移除读者 ${deleteTarget?.name ?? ""}？`} description="该读者的登录账号与历史借阅记录会一并删除，此操作不可撤销。" confirmLabel="移除读者" destructive onConfirm={() => void confirmDelete()} />
    </div>
  );
}
