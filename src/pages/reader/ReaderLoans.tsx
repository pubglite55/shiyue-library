import { useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertTriangle, ArrowRight, BookCheck, BookOpen, CalendarDays, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { BookCover } from "@/src/components/BookCover";
import { EmptyState } from "@/src/components/EmptyState";
import { DUE_SOON_DAYS, formatDate, loanDisplayStatus, overdueDays, LOAN_LIMIT, LOAN_PERIOD_DAYS, daysUntilDue } from "@/src/lib/library";
import { btnOutline } from "@/src/lib/styles";
import { useLibraryStore } from "@/src/store/library";
import type { Loan } from "@/src/types";
import { cn } from "@/lib/utils";

const tabs = [
  { key: "active", status: "borrowed", label: "期限内", empty: "没有期限内的图书" },
  { key: "overdue", status: "overdue", label: "逾期", empty: "没有逾期图书" },
  { key: "returned", status: "returned", label: "已归还", empty: "还没有归还记录" },
] as const;

export function ReaderLoans() {
  const loans = useLibraryStore((state) => state.loans);
  const books = useLibraryStore((state) => state.books);
  const readerId = useLibraryStore((state) => state.account?.readerId);
  const returnLoan = useLibraryStore((state) => state.returnLoan);
  const [params, setParams] = useSearchParams();
  const [pending, setPending] = useState<string | null>(null);
  const [failure, setFailure] = useState<{ id: string; message: string } | null>(null);
  const returning = useRef(false);
  const tab = tabs.find((item) => item.key === params.get("tab")) ?? tabs[0];
  const groups = { borrowed: [] as Loan[], overdue: [] as Loan[], returned: [] as Loan[] };
  for (const loan of loans) {
    if (readerId && loan.readerId === readerId) groups[loanDisplayStatus(loan)].push(loan);
  }
  const current = [...groups[tab.status]].sort((a, b) => tab.status === "returned"
    ? (b.returnDate ?? "").localeCompare(a.returnDate ?? "")
    : a.dueDate.localeCompare(b.dueDate));
  const dueSoon = groups.borrowed.filter((loan) => {
    const remaining = daysUntilDue(loan);
    return remaining >= 0 && remaining <= DUE_SOON_DAYS;
  });
  const booksById = new Map(books.map((book) => [book.id, book]));
  const outstanding = groups.borrowed.length + groups.overdue.length;

  function selectTab(key: (typeof tabs)[number]["key"]) {
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      if (key === "active") next.delete("tab");
      else next.set("tab", key);
      return next;
    });
  }

  async function registerReturn(id: string) {
    if (returning.current) return;
    returning.current = true;
    setPending(id);
    setFailure(null);
    try {
      const result = await returnLoan(id);
      if (result.ok) toast.success(result.message);
      else setFailure({ id, message: result.message });
    } finally {
      returning.current = false;
      setPending(null);
    }
  }

  return (
    <div className="mx-auto max-w-[1000px] px-5 pt-8 pb-14 sm:px-8 sm:pt-12">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-5">
        <div><p className="text-xs font-medium text-primary">读者服务</p><h1 className="mt-2 font-serif text-4xl leading-tight font-semibold">我的借阅</h1><p className="mt-3 text-sm leading-6 text-muted-foreground">在借 <strong className="text-foreground tabular-nums">{outstanding} / {LOAN_LIMIT}</strong> 本 · 借期 {LOAN_PERIOD_DAYS} 天</p></div>
        <Link to="/reader/search" className={cn(btnOutline, "min-h-11")}>继续找书<ArrowRight aria-hidden="true" className="size-4" /></Link>
      </header>
      {groups.overdue.length > 0 && tab.key !== "overdue" && (
        <button type="button" onClick={() => selectTab("overdue")} className="mt-5 flex min-h-12 w-full items-center gap-3 border border-danger/25 bg-danger-soft px-4 py-3 text-left text-sm font-medium text-danger">
          <AlertTriangle aria-hidden="true" className="size-4 shrink-0" /><span className="flex-1">{groups.overdue.length} 本图书已过应还日期</span><span>查看逾期</span>
        </button>
      )}
      {dueSoon.length > 0 && tab.key !== "overdue" && (
        <div role="status" className="mt-3 flex min-h-12 flex-wrap items-center gap-x-3 gap-y-1 border border-ochre/25 bg-ochre-soft/60 px-4 py-2 text-sm">
          <CalendarDays aria-hidden="true" className="size-4 shrink-0 text-ochre" />
          <p className="min-w-0 flex-1"><strong>{dueSoon.length}</strong> 本图书将在 {DUE_SOON_DAYS} 天内到期</p>
          <button type="button" onClick={() => selectTab("active")} className="min-h-11 text-primary hover:underline">查看借阅</button>
        </div>
      )}
      <section aria-label="我的借阅记录" className="mt-5 border border-border bg-card">
        <div role="group" aria-label="筛选我的借阅" className="flex flex-wrap gap-1 border-b border-border p-2 sm:px-4">
          {tabs.map((item) => <button type="button" key={item.key} aria-pressed={tab.key === item.key} onClick={() => selectTab(item.key)} className={cn("min-h-11 rounded-md px-3 text-sm", tab.key === item.key ? "bg-primary font-medium text-primary-foreground" : "text-muted-foreground hover:bg-secondary")}>
            {item.label} <span className="tabular-nums">{groups[item.status].length}</span>
          </button>)}
        </div>
        {current.length ? (
          <ul aria-label="读者借阅结果" className="divide-y divide-border">
            {current.map((loan) => {
              const book = booksById.get(loan.bookId);
              const overdue = tab.status === "overdue";
              return (
                <li key={loan.id} className={cn("grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-3 gap-y-3 p-4 sm:grid-cols-[3.25rem_minmax(0,1fr)_auto] sm:gap-x-5 sm:p-5", overdue && "bg-danger-soft/20")}>
                  <div aria-hidden="true">{book ? <BookCover variant="thumb" book={book} /> : <BookOpen className="mx-auto mt-1 size-6 text-muted-foreground" />}</div>
                  <div className="min-w-0">
                    {book?.active ? <Link to={`/reader/book/${book.id}`} className="font-serif text-lg leading-snug font-semibold wrap-break-word hover:underline">{book.title}</Link> : <p className="font-serif text-lg leading-snug font-semibold wrap-break-word">{book?.title ?? "书目信息已不可见"}</p>}
                    {book?.author && <p className="mt-1 text-sm text-muted-foreground">{book.author}</p>}
                    {loan.status === "borrowed" && daysUntilDue(loan) >= 0 && daysUntilDue(loan) <= DUE_SOON_DAYS && (
                      <p className="mt-2 inline-flex items-center gap-1 border border-ochre/25 bg-ochre-soft px-2 py-0.5 text-xs font-medium text-ochre"><CalendarDays aria-hidden="true" className="size-3" />还有 {daysUntilDue(loan)} 天到期</p>
                    )}
                    <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm tabular-nums">
                      <div><dt className="text-xs text-muted-foreground">{loan.returnDate ? "归还日期" : "应还日期"}</dt><dd className={cn("font-semibold", overdue && "text-danger")}>{formatDate(loan.returnDate ?? loan.dueDate)}{overdue ? ` · 逾期 ${overdueDays(loan)} 天` : ""}</dd></div>
                      <div><dt className="text-xs text-muted-foreground">借出日期</dt><dd>{formatDate(loan.borrowDate)}</dd></div>
                    </dl>
                  </div>
                  {loan.status === "borrowed" && <button type="button" aria-label={`归还图书：${book?.title ?? "书目信息已不可见"}`} aria-busy={pending === loan.id} disabled={pending !== null} onClick={() => void registerReturn(loan.id)} className={cn(btnOutline, "col-start-2 min-h-11 justify-self-start sm:col-start-3 sm:self-center")}><Undo2 aria-hidden="true" className="size-4" />{pending === loan.id ? "归还中…" : "归还图书"}</button>}
                  {failure?.id === loan.id && <p role="alert" className="col-start-2 text-sm text-danger">{failure.message}</p>}
                </li>
              );
            })}
          </ul>
        ) : <EmptyState icon={tab.key === "active" ? BookOpen : BookCheck} title={tab.empty} action={tab.key === "active" ? <Link to="/reader/search" className={btnOutline}>前往馆藏目录</Link> : undefined} />}
      </section>
    </div>
  );
}
