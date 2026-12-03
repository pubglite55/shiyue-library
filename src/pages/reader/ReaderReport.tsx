import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, BarChart3, BookOpen, CalendarDays } from "lucide-react";
import { BookCard } from "@/src/components/reader/BookCard";
import { EmptyState } from "@/src/components/EmptyState";
import { usePageTitle } from "@/src/lib/usePageTitle";
import { loanDisplayStatus } from "@/src/lib/library";
import { btnOutline } from "@/src/lib/styles";
import { useLibraryStore } from "@/src/store/library";
import type { Loan } from "@/src/types";
import { cn } from "@/lib/utils";

const MONTHS = Array.from({ length: 12 }, (_, index) => index + 1);

function yearOf(loan: Loan): string {
  return loan.borrowDate.slice(0, 4);
}

export function ReaderReport() {
  usePageTitle("年度阅读报告");
  const loans = useLibraryStore((state) => state.loans);
  const books = useLibraryStore((state) => state.books);
  const account = useLibraryStore((state) => state.account);
  const [params, setParams] = useSearchParams();
  const readerId = account?.role === "reader" ? account.readerId : null;
  const mine = readerId ? loans.filter((loan) => loan.readerId === readerId) : [];
  const years = [...new Set(mine.map(yearOf))].sort((a, b) => b.localeCompare(a));
  const fallbackYear = years[0] ?? String(new Date().getFullYear());
  const year = params.get("year") && years.includes(params.get("year") as string) ? params.get("year") as string : fallbackYear;
  const yearLoans = mine.filter((loan) => yearOf(loan) === year);
  const booksById = new Map(books.map((book) => [book.id, book]));
  const uniqueBooks = [...new Set(yearLoans.map((loan) => loan.bookId))].map((id) => booksById.get(id)).filter((book) => book !== undefined);
  const active = mine.filter((loan) => loanDisplayStatus(loan) === "borrowed" || loanDisplayStatus(loan) === "overdue");
  const returned = yearLoans.filter((loan) => loan.status === "returned").length;
  const overdue = active.filter((loan) => loanDisplayStatus(loan) === "overdue").length;
  const categoryCounts = new Map<string, number>();
  for (const loan of yearLoans) {
    const category = booksById.get(loan.bookId)?.category;
    if (category) categoryCounts.set(category, (categoryCounts.get(category) ?? 0) + 1);
  }
  const categories = [...categoryCounts.entries()].sort((a, b) => b[1] - a[1]);
  const monthly = MONTHS.map((month) => yearLoans.filter((loan) => Number(loan.borrowDate.slice(5, 7)) === month).length);
  const maxMonth = Math.max(...monthly, 1);
  const maxCategory = Math.max(...categories.map(([, count]) => count), 1);

  function selectYear(value: string) {
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      next.set("year", value);
      return next;
    });
  }

  return (
    <div className="mx-auto max-w-[1000px] px-5 pt-8 pb-16 sm:px-8 sm:pt-12">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
        <div>
          <p className="flex items-center gap-2 text-xs font-medium text-primary"><BarChart3 aria-hidden="true" className="size-4" />读者年度报告</p>
          <h1 className="mt-2 font-serif text-4xl leading-tight font-semibold">{year} 阅读记录</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">只统计已有借阅记录，不推断阅读时长或完成度。</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {years.length > 1 && <label className="sr-only" htmlFor="report-year">选择年份</label>}
          {years.length > 1 && <select id="report-year" value={year} onChange={(event) => selectYear(event.target.value)} className="min-h-11 rounded-md border border-input bg-field px-3 text-sm">{years.map((item) => <option key={item}>{item}</option>)}</select>}
          <Link to="/reader/loans" className={cn(btnOutline, "min-h-11")}>我的借阅<ArrowRight aria-hidden="true" className="size-4" /></Link>
        </div>
      </header>

      <section aria-label="年度借阅概览" className="mt-6 bg-ink px-5 py-6 text-[#efe9dc] sm:px-8 sm:py-8">
        <div className="grid gap-6 sm:grid-cols-[1.2fr_1fr] sm:items-end">
          <div><p className="text-xs text-white/55">本年度借阅</p><p className="mt-2 font-serif text-6xl leading-none font-semibold tabular-nums">{yearLoans.length}<span className="ml-2 text-lg font-normal text-white/55">次</span></p><p className="mt-3 text-sm text-white/55">{uniqueBooks.length} 本书 · {returned} 次已归还</p></div>
          <dl className="grid grid-cols-2 gap-3 border-t border-white/15 pt-4 text-sm sm:border-0 sm:pt-0">
            <div><dt className="text-white/45">当前在借</dt><dd className="mt-1 text-2xl font-semibold tabular-nums">{active.length} 本</dd></div>
            <div><dt className="text-white/45">当前逾期</dt><dd className={cn("mt-1 text-2xl font-semibold tabular-nums", overdue > 0 && "text-[#f0b3a7]")}>{overdue} 本</dd></div>
          </dl>
        </div>
      </section>

      {yearLoans.length === 0 ? (
        <div className="mt-6 border border-border bg-card"><EmptyState icon={CalendarDays} title={`${year} 年还没有借阅记录`} description="从馆藏目录挑一本书，新的记录会出现在这里。" action={<Link to="/reader/search" className={btnOutline}>浏览馆藏</Link>} /></div>
      ) : (
        <>
          <div className="mt-6 grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
            <section aria-labelledby="category-report" className="border border-border bg-card p-5">
              <div className="flex items-end justify-between gap-3"><div><p className="text-xs font-medium text-primary">分类分布</p><h2 id="category-report" className="mt-1 font-serif text-2xl font-semibold">读过的类别</h2></div><span className="text-xs text-muted-foreground">按借阅次数</span></div>
              <dl className="mt-5 space-y-4">
                {categories.map(([category, count]) => <div key={category}><div className="flex items-center justify-between gap-3 text-sm"><dt>{category}</dt><dd className="text-muted-foreground tabular-nums">{count} 次</dd></div><div className="mt-2 h-2 bg-muted"><div className="h-full bg-primary" style={{ width: `${(count / maxCategory) * 100}%` }} /></div></div>)}
              </dl>
            </section>
            <section aria-labelledby="month-report" className="border border-border bg-card p-5">
              <div><p className="text-xs font-medium text-primary">借阅节奏</p><h2 id="month-report" className="mt-1 font-serif text-2xl font-semibold">按月分布</h2></div>
              <div className="mt-5 flex h-28 items-end gap-1.5" aria-label="按月借阅次数">
                {MONTHS.map((month, index) => <div key={month} className="flex min-w-0 flex-1 flex-col items-center gap-1"><div className="flex h-24 w-full items-end"><div className="w-full bg-primary" style={{ height: `${Math.max(monthly[index] / maxMonth * 100, monthly[index] ? 12 : 2)}%` }} title={`${month} 月：${monthly[index]} 次`} /></div><span className="text-[10px] text-muted-foreground">{month}</span></div>)}
              </div>
            </section>
          </div>

          <section aria-labelledby="report-books" className="mt-8 border-t border-border pt-5">
            <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-medium text-primary">年度书单</p><h2 id="report-books" className="mt-1 font-serif text-2xl font-semibold">{year} 年借过的书</h2></div><Link to="/reader/search" className="inline-flex min-h-11 items-center gap-1 text-sm text-primary hover:underline">继续找书<ArrowRight aria-hidden="true" className="size-4" /></Link></div>
            <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">{uniqueBooks.slice(0, 8).map((book) => <BookCard key={book.id} book={book} />)}</div>
          </section>
        </>
      )}

      {active.length > 0 && (
        <section aria-labelledby="report-active" className="mt-8 border-t border-border pt-5">
          <h2 id="report-active" className="font-serif text-2xl font-semibold">正在阅读</h2>
          <ul className="mt-3 divide-y divide-border border-y border-border">{active.map((loan) => { const book = booksById.get(loan.bookId); const isOverdue = loanDisplayStatus(loan) === "overdue"; return <li key={loan.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"><div className="flex min-w-0 items-center gap-2"><BookOpen aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" /><span className="font-medium wrap-break-word">{book?.title ?? "书目信息已不可见"}</span></div><span className={cn("text-muted-foreground", isOverdue && "text-danger")}>{isOverdue ? "已逾期" : `应还 ${loan.dueDate}`}</span></li>; })}</ul>
        </section>
      )}

      <p className="mt-6 text-xs leading-6 text-muted-foreground">这份报告只反映账号中的借阅记录。阅读时长、完成度和笔记不会从借阅数据中推断。报告会随借阅记录更新。</p>
    </div>
  );
}
