import { BarChart3 } from "lucide-react";
import { BookCover } from "@/src/components/BookCover";
import { EmptyState } from "@/src/components/EmptyState";
import { PageHeader } from "@/src/components/PageHeader";
import { CATEGORIES } from "@/src/types";
import {
  loanDisplayStatus,
  percent,
} from "@/src/lib/library";
import { overlineClass } from "@/src/lib/styles";
import { useLibraryStore } from "@/src/store/library";
import { cn } from "@/lib/utils";

export function AdminStats() {
  const books = useLibraryStore((state) => state.books);
  const loans = useLibraryStore((state) => state.loans);
  const readers = useLibraryStore((state) => state.readers);

  const totalCopies = books.reduce((sum, book) => sum + book.totalCopies, 0);
  const availableCopies = books.reduce((sum, book) => sum + book.availableCopies, 0);
  const activeLoans = loans.filter((loan) => loan.status === "borrowed");
  const overdueLoans = activeLoans.filter(
    (loan) => loanDisplayStatus(loan) === "overdue",
  );
  const overdueReaders = new Set(overdueLoans.map((loan) => loan.readerId)).size;
  const readingReaders = new Set(activeLoans.map((loan) => loan.readerId)).size;

  const popular = books
    .map((book) => ({
      book,
      count: loans.filter((loan) => loan.bookId === book.id).length,
    }))
    .filter((item) => item.count > 0)
    .sort((a, b) => b.count - a.count || a.book.title.localeCompare(b.book.title))
    .slice(0, 5);
  const maxPopular = popular[0]?.count ?? 1;

  const bookCategory = new Map(books.map((book) => [book.id, book.category]));
  const categoryStats = CATEGORIES.map((category) => {
    const categoryBooks = books.filter((book) => book.category === category);
    const total = categoryBooks.reduce((sum, book) => sum + book.totalCopies, 0);
    const active = activeLoans.filter(
      (loan) => bookCategory.get(loan.bookId) === category,
    ).length;
    return { category, total, active, titles: categoryBooks.length };
  });
  const maxCategoryTotal = Math.max(...categoryStats.map((item) => item.total), 1);

  const kpis = [
    {
      label: "馆藏总量",
      value: totalCopies,
      unit: "册",
      note: `${books.length} 种图书 · 可借 ${availableCopies} 册`,
    },
    {
      label: "当前在借",
      value: activeLoans.length,
      unit: "册",
      note: `馆藏可借率 ${percent(availableCopies, totalCopies)}%`,
    },
    {
      label: "逾期未还",
      value: overdueLoans.length,
      unit: "册",
      note:
        overdueLoans.length > 0
          ? `涉及 ${overdueReaders} 位读者，请及时提醒`
          : "状态良好，暂无逾期",
      danger: overdueLoans.length > 0,
    },
    {
      label: "注册读者",
      value: readers.length,
      unit: "位",
      note: `${readingReaders} 位读者当前有在借`,
    },
  ];

  return (
    <div>
      <PageHeader
        overline="数据看板"
        title="统计分析"
        description="馆藏与借阅的实时概览，数据随借阅记录更新。"
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className={cn(
              "rounded-lg border bg-card p-4",
              kpi.danger ? "border-danger/20" : "border-border",
            )}
          >
            <p className={overlineClass}>{kpi.label}</p>
            <p
              className={cn(
                "mt-2.5 text-[28px] leading-none font-medium tabular-nums",
                kpi.danger && "text-danger",
              )}
            >
              {kpi.value}
              <span className="ml-1 text-[12px] font-normal text-stone">{kpi.unit}</span>
            </p>
            <p className="mt-2 text-[11px] leading-relaxed text-stone">{kpi.note}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="rounded-lg border border-border bg-card p-5">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className={overlineClass}>借阅热度</p>
              <h2 className="mt-1 text-[15px] font-medium">热门借阅 Top 5</h2>
            </div>
            <span className="text-[11px] text-stone">按累计借阅次数</span>
          </div>

          {popular.length === 0 ? (
            <EmptyState
              icon={BarChart3}
              title="暂无借阅数据"
              description="登记借出后，这里会显示最受欢迎的图书。"
              className="py-10"
            />
          ) : (
            <div className="mt-4 space-y-3.5">
              {popular.map((item, index) => (
                <div key={item.book.id} className="flex items-center gap-3">
                  <span className="w-5 shrink-0 text-[12px] tabular-nums text-stone">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <BookCover variant="thumb" book={item.book} className="w-7 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="truncate font-serif text-[13px] font-medium">
                        {item.book.title}
                      </p>
                      <span className="shrink-0 text-[11px] text-stone">
                        {item.count} 次
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                      <div
                        className={cn(
                          "bar-grow h-full rounded-full",
                          index === 0 ? "bg-primary" : "bg-primary/55",
                        )}
                        style={{
                          width: `${(item.count / maxPopular) * 100}%`,
                          animationDelay: `${index * 90}ms`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-lg border border-border bg-card p-5">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className={overlineClass}>馆藏结构</p>
              <h2 className="mt-1 text-[15px] font-medium">分类馆藏分布</h2>
            </div>
            <span className="text-[11px] text-stone">总册数 / 在借</span>
          </div>

          <div className="mt-4 space-y-3.5">
            {categoryStats.map((item) => (
              <div key={item.category}>
                <div className="flex items-baseline justify-between gap-2 text-[12px]">
                  <span className="text-ink-soft">
                    {item.category}
                    <span className="ml-1.5 text-[10px] text-stone">
                      {item.titles} 种
                    </span>
                  </span>
                  <span className="text-stone">
                    {item.total} 册
                    <span className="ml-1.5 text-[10px]">· 在借 {item.active}</span>
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className="bar-grow h-full rounded-full bg-primary/60"
                    style={{
                      width: `${(item.total / maxCategoryTotal) * 100}%`,
                      animationDelay: "120ms",
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <p className="mt-4 px-1 text-[11px] leading-relaxed text-stone">
        统计口径：馆藏总量为各图书馆藏册数之和；在借与逾期按未归还记录计算；热门借阅包含历史借阅次数。
      </p>
    </div>
  );
}
