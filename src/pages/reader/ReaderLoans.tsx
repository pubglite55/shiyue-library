import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertTriangle, BookCheck, BookOpen, ChevronRight, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { BookCover } from "@/src/components/BookCover";
import { EmptyState } from "@/src/components/EmptyState";
import { LoanStatusBadge } from "@/src/components/StatusBadge";
import {
  LOAN_LIMIT,
  formatDate,
  loanDisplayStatus,
  overdueDays,
} from "@/src/lib/library";
import { btnPrimary } from "@/src/lib/styles";
import { useLibraryStore } from "@/src/store/library";
import type { Book, Loan } from "@/src/types";
import { cn } from "@/lib/utils";

type TabKey = "active" | "returned" | "overdue";

export function ReaderLoans() {
  const loans = useLibraryStore((state) => state.loans);
  const books = useLibraryStore((state) => state.books);
  const account = useLibraryStore((state) => state.account);
  const returnLoan = useLibraryStore((state) => state.returnLoan);
  const [returningId, setReturningId] = useState<string | null>(null);
  const [params] = useSearchParams();
  const initialTab = (["overdue", "returned", "active"] as const).find(
    (key) => key === params.get("tab"),
  );
  const [tab, setTab] = useState<TabKey>(initialTab ?? "active");

  const readerId = account?.readerId ?? "";
  const mine = loans.filter((loan) => loan.readerId === readerId);
  const overdue = mine
    .filter((loan) => loanDisplayStatus(loan) === "overdue")
    .sort((a, b) => overdueDays(b) - overdueDays(a));
  const active = mine
    .filter((loan) => loanDisplayStatus(loan) === "borrowed")
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const returned = mine
    .filter((loan) => loan.status === "returned")
    .sort((a, b) => (b.returnDate ?? "").localeCompare(a.returnDate ?? ""));
  const bookMap = new Map<string, Book>(books.map((book) => [book.id, book]));
  const activeTotal = mine.filter((loan) => loan.status === "borrowed").length;

  const handleReturn = async (loan: Loan) => {
    if (returningId) return;
    setReturningId(loan.id);
    const result = await returnLoan(loan.id);
    setReturningId(null);
    if (result.ok) toast.success(result.message);
    else toast.error(result.message);
  };

  const renderLoan = (loan: Loan) => {
    const book = bookMap.get(loan.bookId);
    if (!book) return null;
    const isOverdue = loanDisplayStatus(loan) === "overdue";
    return (
      <article
        key={loan.id}
        className={cn(
          "border-b border-border px-1 py-4 transition-colors sm:px-2",
          isOverdue ? "bg-danger-soft/25" : "hover:bg-muted/25",
        )}
      >
        <div className="flex gap-3.5">
          <Link to={`/reader/book/${book.id}`} className="w-[44px] shrink-0 sm:w-[50px]">
            <BookCover variant="thumb" book={book} />
          </Link>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <Link
                  to={`/reader/book/${book.id}`}
                  className="line-clamp-1 font-serif text-[15.5px] font-medium transition-colors hover:text-primary"
                >
                  {book.title}
                </Link>
                <p className="mt-0.5 truncate text-[11px] text-stone">{book.author}</p>
              </div>
              {isOverdue ? (
                <span className="shrink-0 rounded-[3px] bg-danger-soft px-1.5 py-0.5 text-[10.5px] font-medium text-danger">
                  逾期 {overdueDays(loan)} 天
                </span>
              ) : (
                <LoanStatusBadge loan={loan} />
              )}
            </div>

            <dl className="mt-2.5 flex flex-wrap gap-x-6 gap-y-1 text-[10.5px]">
              <div className="flex gap-1.5">
                <dt className="text-stone">借出</dt>
                <dd className="text-ink-soft">{formatDate(loan.borrowDate)}</dd>
              </div>
              <div className="flex gap-1.5">
                <dt className="text-stone">应还</dt>
                <dd className={isOverdue ? "font-medium text-danger" : "text-ink-soft"}>
                  {formatDate(loan.dueDate)}
                </dd>
              </div>
              {loan.returnDate ? (
                <div className="flex gap-1.5">
                  <dt className="text-stone">归还</dt>
                  <dd className="text-ink-soft">{formatDate(loan.returnDate)}</dd>
                </div>
              ) : null}
            </dl>

            {loan.status === "borrowed" ? (
              <div className="mt-3 flex items-center justify-between gap-3">
                <span className="text-[10px] text-stone">
                  {isOverdue ? "请尽快归还" : "读完后请及时归还"}
                </span>
                <button
                  type="button"
                  onClick={() => void handleReturn(loan)}
                  disabled={returningId === loan.id}
                  className="inline-flex h-8 items-center gap-1.5 rounded-[4px] border border-border bg-card px-3 text-[11px] text-ink-soft transition-colors hover:bg-muted disabled:opacity-50"
                >
                  <Undo2 className="size-3.5" />
                  {returningId === loan.id ? "归还中…" : "归还图书"}
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="mx-auto max-w-[1040px] px-5 pt-5 pb-16 lg:px-8 lg:pt-7">
      <nav className="flex items-center gap-1.5 text-[11px] text-stone" aria-label="面包屑">
        <Link to="/reader" className="transition-colors hover:text-foreground">
          首页
        </Link>
        <ChevronRight className="size-3" />
        <span className="text-ink-soft">我的借阅</span>
      </nav>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] leading-tight font-medium tracking-tight">我的借阅</h1>
          <p className="mt-1.5 text-[12px] text-muted-foreground">
            借期 30 天，同时最多借阅 {LOAN_LIMIT} 本。读完后请及时归还。
          </p>
        </div>
        <Link
          to="/reader/search"
          className="inline-flex items-center gap-1 text-[11.5px] text-muted-foreground transition-colors hover:text-foreground"
        >
          继续找书
          <ChevronRight className="size-3.5" />
        </Link>
      </div>

      <div className="mt-5 grid grid-cols-4 divide-x divide-border border-y border-border">
        {[
          { label: "在借", value: activeTotal, danger: false },
          { label: "借阅上限", value: LOAN_LIMIT, danger: false },
          { label: "逾期", value: overdue.length, danger: overdue.length > 0 },
          { label: "历史借阅", value: mine.length, danger: false },
        ].map((item) => (
          <div key={item.label} className="px-3 py-3 sm:px-4">
            <p
              className={cn(
                "text-[20px] leading-none font-medium tabular-nums",
                item.danger && "text-danger",
              )}
            >
              {item.value}
              <span className="ml-1 text-[10.5px] font-normal text-stone">本</span>
            </p>
            <p className="mt-1.5 text-[10.5px] text-stone">{item.label}</p>
          </div>
        ))}
      </div>

      {overdue.length > 0 && tab !== "overdue" ? (
        <button
          type="button"
          onClick={() => setTab("overdue")}
          className="mt-4 flex w-full items-center gap-3 border border-danger/25 bg-danger-soft px-4 py-3 text-left text-danger transition-colors hover:bg-[#f3dcd5]"
        >
          <AlertTriangle className="size-4 shrink-0" strokeWidth={2} />
          <span className="flex-1 text-[11.5px] leading-relaxed">
            有 {overdue.length} 本图书超过应还日期，已标红并置顶。
          </span>
          <span className="text-[11px]">去处理</span>
        </button>
      ) : null}

      <div className="mt-6 flex gap-6 border-b border-border">
        {[
          { key: "active" as const, label: "借阅中", count: active.length },
          { key: "returned" as const, label: "已归还", count: returned.length },
          { key: "overdue" as const, label: "逾期", count: overdue.length },
        ].map((item) => {
          const isActive = tab === item.key;
          const danger = item.key === "overdue" && overdue.length > 0;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={cn(
                "-mb-px border-b-2 px-1 pt-1 pb-2.5 text-[12.5px] transition-colors",
                isActive
                  ? danger
                    ? "border-danger font-medium text-danger"
                    : "border-primary font-medium text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
                !isActive && danger && "text-danger/80",
              )}
            >
              {item.label}
              <span className="ml-1 text-[10px] opacity-70">{item.count}</span>
            </button>
          );
        })}
      </div>

      {tab === "active" ? (
        active.length === 0 ? (
          <div className="mt-4 border border-border bg-card">
            <EmptyState
              icon={BookOpen}
              title="还没有借阅中的图书"
              description="馆藏中有不少可借图书，去目录里挑一本。"
              action={
                <Link to="/reader/search" className={cn(btnPrimary, "h-auto px-4 py-2 text-xs")}>
                  前往馆藏目录
                </Link>
              }
            />
          </div>
        ) : (
          <div>{active.map(renderLoan)}</div>
        )
      ) : null}

      {tab === "returned" ? (
        returned.length === 0 ? (
          <div className="mt-4 border border-border bg-card">
            <EmptyState
              icon={BookCheck}
              title="还没有归还记录"
              description="归还图书后，记录会保留在这里。"
            />
          </div>
        ) : (
          <div>{returned.map(renderLoan)}</div>
        )
      ) : null}

      {tab === "overdue" ? (
        overdue.length === 0 ? (
          <div className="mt-4 border border-border bg-card">
            <EmptyState
              icon={BookCheck}
              title="没有逾期图书"
              description="当前借阅均在期限内。"
            />
          </div>
        ) : (
          <div>{overdue.map(renderLoan)}</div>
        )
      ) : null}
    </div>
  );
}
