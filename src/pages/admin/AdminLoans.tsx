import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  BadgeCheck,
  Plus,
  Search,
  SearchX,
  Undo2,
} from "lucide-react";
import { toast } from "sonner";
import { BorrowDialog } from "@/src/components/admin/BorrowDialog";
import { EmptyState } from "@/src/components/EmptyState";
import { PageHeader } from "@/src/components/PageHeader";
import { LoanStatusBadge } from "@/src/components/StatusBadge";
import {
  formatDate,
  loanDisplayStatus,
  overdueDays,
} from "@/src/lib/library";
import { btnPrimary, btnSecondary, inputClass } from "@/src/lib/styles";
import { useLibraryStore } from "@/src/store/library";
import type { Book, Loan, Reader } from "@/src/types";
import { cn } from "@/lib/utils";

type StatusFilter = "all" | "active" | "overdue" | "returned";

const FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "全部" },
  { value: "active", label: "借阅中" },
  { value: "overdue", label: "逾期" },
  { value: "returned", label: "已归还" },
];

export function AdminLoans() {
  const loans = useLibraryStore((state) => state.loans);
  const books = useLibraryStore((state) => state.books);
  const readers = useLibraryStore((state) => state.readers);
  const returnLoan = useLibraryStore((state) => state.returnLoan);
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [query, setQuery] = useState("");
  const [borrowOpen, setBorrowOpen] = useState(false);

  const readerMap = new Map<string, Reader>(readers.map((reader) => [reader.id, reader]));
  const bookMap = new Map<string, Book>(books.map((book) => [book.id, book]));

  const overdueLoans = loans
    .filter((loan) => loanDisplayStatus(loan) === "overdue")
    .sort((a, b) => overdueDays(b) - overdueDays(a));

  const counts: Record<StatusFilter, number> = {
    all: loans.length,
    active: loans.filter((loan) => loanDisplayStatus(loan) === "borrowed").length,
    overdue: overdueLoans.length,
    returned: loans.filter((loan) => loan.status === "returned").length,
  };

  const keyword = query.trim().toLowerCase();
  const filtered = loans
    .filter((loan) => {
      if (filter === "active") return loanDisplayStatus(loan) === "borrowed";
      if (filter === "overdue") return loanDisplayStatus(loan) === "overdue";
      if (filter === "returned") return loan.status === "returned";
      return true;
    })
    .filter((loan) => {
      if (!keyword) return true;
      const reader = readerMap.get(loan.readerId);
      const book = bookMap.get(loan.bookId);
      return (
        (reader?.name.toLowerCase().includes(keyword) ?? false) ||
        (reader?.studentId.includes(keyword) ?? false) ||
        (book?.title.toLowerCase().includes(keyword) ?? false)
      );
    })
    .sort((a, b) => {
      const rank = (loan: Loan) =>
        loan.status === "returned" ? 2 : loanDisplayStatus(loan) === "overdue" ? 0 : 1;
      const diff = rank(a) - rank(b);
      if (diff !== 0) return diff;
      if (a.status === "returned") {
        return (b.returnDate ?? "").localeCompare(a.returnDate ?? "");
      }
      return a.dueDate.localeCompare(b.dueDate);
    });

  const handleReturn = async (loan: Loan) => {
    const result = await returnLoan(loan.id);
    if (result.ok) toast.success(result.message);
    else toast.error(result.message);
  };

  return (
    <div>
      <PageHeader
        overline="流通管理"
        title="借阅管理"
        description="登记借出与归还，逾期记录自动标红并置顶提醒。"
        actions={
          <button type="button" className={btnPrimary} onClick={() => setBorrowOpen(true)}>
            <Plus className="size-4" />
            借出登记
          </button>
        }
      />

      <div
        className={cn(
          "mb-4 rounded-lg border p-4",
          overdueLoans.length > 0
            ? "border-danger/20 bg-danger-soft"
            : "border-border bg-card",
        )}
      >
        {overdueLoans.length > 0 ? (
          <>
            <div className="flex items-center gap-2 text-danger">
              <AlertTriangle className="size-4" strokeWidth={2} />
              <p className="text-[13px] font-medium">
                逾期提醒 · {overdueLoans.length} 本图书未按期归还
              </p>
            </div>
            <div className="mt-2.5 space-y-1.5">
              {overdueLoans.map((loan) => {
                const reader = readerMap.get(loan.readerId);
                const book = bookMap.get(loan.bookId);
                return (
                  <div
                    key={loan.id}
                    className="flex flex-wrap items-center justify-between gap-2 text-xs text-danger"
                  >
                    <span className="min-w-0 truncate">
                      <span className="font-medium">{reader?.name ?? "未知读者"}</span>
                      {" · "}《{book?.title ?? "未知图书"}》已逾期 {overdueDays(loan)} 天
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleReturn(loan)}
                      className="shrink-0 text-[11px] underline underline-offset-2 hover:opacity-75"
                    >
                      登记归还
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <div className="flex items-center gap-2 text-success">
            <BadgeCheck className="size-4" />
            <p className="text-xs">当前没有逾期记录，所有借阅都在期限内。</p>
          </div>
        )}
      </div>

      <div className="mb-4 rounded-lg border border-border bg-card p-3.5">
        <div className="flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-1">
            {FILTERS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setFilter(option.value)}
                className={cn(
                  "rounded-md px-3 py-1.5 text-xs transition-colors",
                  filter === option.value
                    ? "bg-secondary font-medium text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {option.label}
                <span
                  className={cn(
                    "ml-1.5 text-[10px]",
                    option.value === "overdue" && counts.overdue > 0
                      ? "text-danger"
                      : "text-stone",
                  )}
                >
                  {counts[option.value]}
                </span>
              </button>
            ))}
          </div>
          <div className="relative w-full md:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索读者或图书"
              aria-label="搜索借阅记录"
              className={cn(inputClass, "pl-9")}
            />
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        {filtered.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="没有符合条件的借阅记录"
            description="调整筛选条件，或为该读者登记一笔新的借出。"
            action={
              <button
                type="button"
                onClick={() => {
                  setFilter("all");
                  setQuery("");
                }}
                className="rounded-lg border border-border bg-card px-3.5 py-2 text-xs text-ink-soft hover:bg-muted"
              >
                清除筛选
              </button>
            }
          />
        ) : (
          <>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/70 text-[11px] text-stone">
                  <th className="px-4 py-2.5 font-medium">读者</th>
                  <th className="px-3 py-2.5 font-medium">图书</th>
                  <th className="px-3 py-2.5 font-medium">借出</th>
                  <th className="px-3 py-2.5 font-medium">应还</th>
                  <th className="px-3 py-2.5 font-medium">归还</th>
                  <th className="px-3 py-2.5 font-medium">状态</th>
                  <th className="px-4 py-2.5 text-right font-medium">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {filtered.map((loan) => {
                  const reader = readerMap.get(loan.readerId);
                  const book = bookMap.get(loan.bookId);
                  const overdue = loanDisplayStatus(loan) === "overdue";
                  return (
                    <tr
                      key={loan.id}
                      className={cn(
                        "transition-colors",
                        overdue
                          ? "bg-danger-soft/40 hover:bg-danger-soft/60"
                          : "hover:bg-secondary/30",
                      )}
                    >
                      <td className="px-4 py-3">
                        <p className="text-[13px] font-medium">{reader?.name ?? "未知"}</p>
                        <p className="font-mono text-[10px] text-stone">
                          {reader?.studentId ?? "—"}
                        </p>
                      </td>
                      <td className="max-w-[220px] px-3 py-3">
                        <p className="truncate font-serif text-[13px]">
                          {book?.title ?? "未知图书"}
                        </p>
                        <p className="truncate text-[11px] text-stone">{book?.author ?? ""}</p>
                      </td>
                      <td className="px-3 py-3 text-xs whitespace-nowrap text-muted-foreground">
                        {formatDate(loan.borrowDate)}
                      </td>
                      <td
                        className={cn(
                          "px-3 py-3 text-xs whitespace-nowrap",
                          overdue ? "font-medium text-danger" : "text-muted-foreground",
                        )}
                      >
                        {formatDate(loan.dueDate)}
                      </td>
                      <td className="px-3 py-3 text-xs whitespace-nowrap text-muted-foreground">
                        {formatDate(loan.returnDate)}
                      </td>
                      <td className="px-3 py-3">
                        {overdue ? (
                          <span className="rounded-full bg-danger-soft px-2 py-0.5 text-[11px] font-medium whitespace-nowrap text-danger">
                            逾期 {overdueDays(loan)} 天
                          </span>
                        ) : (
                          <LoanStatusBadge loan={loan} />
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {loan.status === "borrowed" ? (
                          <button
                            type="button"
                            onClick={() => void handleReturn(loan)}
                            className={cn(btnSecondary, "h-7 px-2.5 text-[11px]")}
                          >
                            <Undo2 className="size-3" />
                            归还
                          </button>
                        ) : (
                          <span className="text-[11px] text-stone">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="divide-y divide-border/70 md:hidden">
            {filtered.map((loan) => {
              const reader = readerMap.get(loan.readerId);
              const book = bookMap.get(loan.bookId);
              const overdue = loanDisplayStatus(loan) === "overdue";
              return (
                <article
                  key={loan.id}
                  className={cn("p-4", overdue && "bg-danger-soft/40")}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium">
                        {reader?.name ?? "未知读者"}
                        <span className="ml-1.5 font-mono text-[10px] font-normal text-stone">
                          {reader?.studentId ?? "—"}
                        </span>
                      </p>
                      <p className="mt-1 line-clamp-1 font-serif text-sm">
                        {book?.title ?? "未知图书"}
                      </p>
                      <p className="truncate text-[10px] text-stone">{book?.author ?? ""}</p>
                    </div>
                    {overdue ? (
                      <span className="shrink-0 rounded-full bg-danger-soft px-2 py-0.5 text-[11px] font-medium whitespace-nowrap text-danger">
                        逾期 {overdueDays(loan)} 天
                      </span>
                    ) : (
                      <LoanStatusBadge loan={loan} />
                    )}
                  </div>
                  <div className="mt-2.5 grid grid-cols-2 gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
                    <span>
                      借出{" "}
                      <span className="text-ink-soft">{formatDate(loan.borrowDate)}</span>
                    </span>
                    <span>
                      应还{" "}
                      <span className={cn(overdue ? "font-medium text-danger" : "text-ink-soft")}>
                        {formatDate(loan.dueDate)}
                      </span>
                    </span>
                    {loan.returnDate ? (
                      <span className="col-span-2">
                        归还 <span className="text-ink-soft">{formatDate(loan.returnDate)}</span>
                      </span>
                    ) : null}
                  </div>
                  {loan.status === "borrowed" ? (
                    <div className="mt-2.5 flex justify-end border-t border-border/60 pt-2.5">
                      <button
                        type="button"
                        onClick={() => void handleReturn(loan)}
                        className={cn(btnSecondary, "h-9 px-3.5 text-xs")}
                      >
                        <Undo2 className="size-3" />
                        登记归还
                      </button>
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
          </>
        )}
      </div>

      <p className="mt-3 flex items-center gap-1.5 px-1 text-[11px] text-stone">
        <ArrowLeftRight className="size-3.5" />
        借期 30 天；归还后馆藏可借数量自动加一，逾期记录会在读者端同步标红。
      </p>

      <BorrowDialog open={borrowOpen} onOpenChange={setBorrowOpen} />
    </div>
  );
}
