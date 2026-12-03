import { useRef, useState } from "react";
import { AlertTriangle, Plus, Search, SearchX, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { BorrowDialog } from "@/src/components/admin/BorrowDialog";
import { EmptyState } from "@/src/components/EmptyState";
import { PageHeader } from "@/src/components/PageHeader";
import { formatDate, loanDisplayStatus, overdueDays, LOAN_PERIOD_DAYS } from "@/src/lib/library";
import { btnOutline, btnPrimary, inputClass } from "@/src/lib/styles";
import { useLibraryStore } from "@/src/store/library";
import type { LoanDisplayStatus } from "@/src/types";
import { cn } from "@/lib/utils";

const filters = [
  { value: "all", label: "全部" },
  { value: "overdue", label: "逾期" },
  { value: "borrowed", label: "借阅中" },
  { value: "returned", label: "已归还" },
] as const;
type Filter = (typeof filters)[number]["value"];
const rank: Record<LoanDisplayStatus, number> = { overdue: 0, borrowed: 1, returned: 2 };
const columns = "lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1.65fr)_6rem_7.5rem]";

export function AdminLoans() {
  const loans = useLibraryStore((state) => state.loans);
  const books = useLibraryStore((state) => state.books);
  const readers = useLibraryStore((state) => state.readers);
  const returnLoan = useLibraryStore((state) => state.returnLoan);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [borrowOpen, setBorrowOpen] = useState(false);
  const [returning, setReturning] = useState<string | null>(null);
  const returnInFlight = useRef(false);
  const [failure, setFailure] = useState<{ id: string; message: string } | null>(null);

  const readersById = new Map(readers.map((reader) => [reader.id, reader]));
  const booksById = new Map(books.map((book) => [book.id, book]));
  const counts = { all: loans.length, borrowed: 0, overdue: 0, returned: 0 };
  const records = loans.map((loan) => {
    const status = loanDisplayStatus(loan);
    counts[status]++;
    return { loan, status, reader: readersById.get(loan.readerId), book: booksById.get(loan.bookId) };
  });
  const keyword = query.trim().toLocaleLowerCase();
  const visible = records.filter(({ status, reader, book }) => (
    (filter === "all" || status === filter) &&
    (!keyword || [reader?.name, reader?.studentId, book?.title, book?.isbn].some((value) => value?.toLocaleLowerCase().includes(keyword)))
  )).sort((a, b) => rank[a.status] - rank[b.status] || (
    a.status === "returned"
      ? (b.loan.returnDate ?? "").localeCompare(a.loan.returnDate ?? "")
      : a.loan.dueDate.localeCompare(b.loan.dueDate)
  ) || a.loan.id.localeCompare(b.loan.id));

  async function registerReturn(id: string) {
    if (returnInFlight.current) return;
    returnInFlight.current = true;
    setReturning(id);
    setFailure(null);
    try {
      const result = await returnLoan(id);
      if (result.ok) toast.success(result.message);
      else setFailure({ id, message: result.message });
    } finally {
      returnInFlight.current = false;
      setReturning(null);
    }
  }

  return (
    <div>
      <PageHeader overline="馆务台 / 流通" title="借阅管理" description="登记借出与归还，按应还日期处理未归还的图书。" actions={
        <button type="button" className={cn(btnPrimary, "min-h-11 w-full sm:w-auto")} onClick={() => setBorrowOpen(true)}><Plus aria-hidden="true" className="size-4" />借出登记</button>
      } />
      <section aria-label="借阅工作台" className="border border-border bg-card">
        <div className="space-y-4 border-b border-border p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-sm font-medium" role="status">{counts.overdue ? <><AlertTriangle aria-hidden="true" className="size-4 text-danger" /><span className="text-danger">{counts.overdue} 笔逾期待处理</span></> : "当前无逾期"}</p>
            <p className="text-sm text-muted-foreground tabular-nums">在借共 {counts.borrowed + counts.overdue} 笔</p>
          </div>
          <div className="grid gap-3 md:grid-cols-[1fr_minmax(12rem,18rem)] md:items-center">
            <div role="group" aria-label="借阅状态" className="flex flex-wrap gap-1">
              {filters.map(({ value, label }) => (
                <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)} className={cn("min-h-11 rounded-md px-3 text-sm transition-colors", filter === value ? "bg-primary font-medium text-primary-foreground" : "text-muted-foreground hover:bg-secondary")}>
                  {label} <span className="ml-0.5 tabular-nums">{counts[value]}</span>
                </button>
              ))}
            </div>
            <div className="relative">
              <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone" />
              <input type="search" aria-label="搜索借阅记录" placeholder="读者、学号、书名或 ISBN" className={cn(inputClass, "min-h-11 pl-9 text-base")} value={query} onChange={(event) => setQuery(event.target.value)} />
            </div>
          </div>
        </div>
        <p className="border-b border-border px-4 py-2 text-sm text-muted-foreground sm:px-5" aria-live="polite">显示 {visible.length} 条记录</p>
        {visible.length ? (
          <>
            <div aria-hidden="true" className={cn("hidden gap-4 border-b border-border bg-muted/60 px-5 py-3 text-sm font-medium text-muted-foreground lg:grid", columns)}>
              <span>图书</span><span>读者</span><span>流通日期</span><span>状态</span><span>操作</span>
            </div>
            <ul aria-label="借阅记录" className="divide-y divide-border">
              {visible.map(({ loan, status, reader, book }) => (
                <li key={loan.id} className={cn("grid grid-cols-2 items-start gap-x-4 gap-y-3 px-4 py-4 sm:px-5 lg:items-center", columns, status === "overdue" && "bg-danger-soft/30")}>
                  <div className="min-w-0"><p className="font-serif text-base leading-snug font-semibold wrap-break-word">{book?.title ?? "未知图书"}</p><p className="mt-1 text-xs text-muted-foreground wrap-break-word">{book?.author}</p></div>
                  <div className="min-w-0"><p className="text-sm font-medium wrap-break-word">{reader?.name ?? "未知读者"}</p><p className="mt-1 font-mono text-xs text-muted-foreground wrap-break-word">{reader?.studentId ?? "—"}</p></div>
                  <dl className="col-span-2 flex flex-wrap gap-x-4 gap-y-1 text-xs tabular-nums lg:col-span-1">
                    <div><dt className="text-muted-foreground">借出</dt><dd className="mt-0.5">{formatDate(loan.borrowDate)}</dd></div>
                    <div><dt className="text-muted-foreground">应还</dt><dd className={cn("mt-0.5", status === "overdue" && "font-semibold text-danger")}>{formatDate(loan.dueDate)}</dd></div>
                    {loan.returnDate && <div><dt className="text-muted-foreground">归还</dt><dd className="mt-0.5">{formatDate(loan.returnDate)}</dd></div>}
                  </dl>
                  <span className={cn("self-center text-xs font-semibold", status === "overdue" ? "text-danger" : "text-muted-foreground")}>
                    {status === "overdue" ? `逾期 ${overdueDays(loan)} 天` : status === "returned" ? "已归还" : "借阅中"}
                  </span>
                  {status !== "returned" ? (
                    <button type="button" disabled={returning !== null} aria-busy={returning === loan.id} className={cn(btnOutline, "min-h-11 justify-self-end lg:justify-self-start")} aria-label={`登记归还：${book?.title ?? "未知图书"}，${reader?.name ?? "未知读者"}`} onClick={() => void registerReturn(loan.id)}>
                      <Undo2 aria-hidden="true" className="size-4" />{returning === loan.id ? "登记中…" : "登记归还"}
                    </button>
                  ) : <span aria-hidden="true" className="hidden text-muted-foreground lg:block">—</span>}
                  {failure?.id === loan.id && <p role="alert" className="col-span-full text-sm text-danger">{failure.message}</p>}
                </li>
              ))}
            </ul>
          </>
        ) : (
          <EmptyState icon={SearchX} title="没有符合条件的借阅记录" description="试试其他筛选条件。" action={<button type="button" className={btnOutline} onClick={() => { setFilter("all"); setQuery(""); }}>清除筛选</button>} />
        )}
      </section>
      <p className="mt-4 text-sm text-muted-foreground">借期 {LOAN_PERIOD_DAYS} 天，归还成功后，系统会更新可借库存。</p>
      <BorrowDialog open={borrowOpen} onOpenChange={setBorrowOpen} />
    </div>
  );
}
