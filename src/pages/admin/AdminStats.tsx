import { Link } from "react-router-dom";
import { ArrowRight, BarChart3, BookCopy, TriangleAlert, UserRound } from "lucide-react";
import { BookCover } from "@/src/components/BookCover";
import { EmptyState } from "@/src/components/EmptyState";
import { PageHeader } from "@/src/components/PageHeader";
import { CATEGORIES } from "@/src/types";
import { loanDisplayStatus, percent } from "@/src/lib/library";
import { btnOutline } from "@/src/lib/styles";
import { useLibraryStore } from "@/src/store/library";
import { cn } from "@/lib/utils";

export function AdminStats() {
  const books = useLibraryStore((state) => state.books);
  const loans = useLibraryStore((state) => state.loans);
  const readers = useLibraryStore((state) => state.readers);
  const totalCopies = books.reduce((sum, book) => sum + book.totalCopies, 0);
  const availableCopies = books.reduce((sum, book) => sum + book.availableCopies, 0);
  const activeLoans = loans.filter((loan) => loan.status === "borrowed");
  const overdueLoans = activeLoans.filter((loan) => loanDisplayStatus(loan) === "overdue");
  const overdueReaders = new Set(overdueLoans.map((loan) => loan.readerId)).size;
  const readingReaders = new Set(activeLoans.map((loan) => loan.readerId)).size;
  const unopenedReaders = readers.filter((reader) => !reader.username).length;
  const popular = books.map((book) => ({ book, count: loans.filter((loan) => loan.bookId === book.id).length }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count || a.book.title.localeCompare(b.book.title, "zh-CN"))
    .slice(0, 5);
  const maxPopular = popular[0]?.count ?? 1;
  const categoryOf = new Map(books.map((book) => [book.id, book.category]));
  const categoryStats = CATEGORIES.map((category) => {
    const categoryBooks = books.filter((book) => book.category === category);
    return {
      category,
      total: categoryBooks.reduce((sum, book) => sum + book.totalCopies, 0),
      active: activeLoans.filter((loan) => categoryOf.get(loan.bookId) === category).length,
      titles: categoryBooks.length,
    };
  });
  const maxCategoryTotal = Math.max(...categoryStats.map((item) => item.total), 1);
  const kpis = [
    { label: "馆藏总量", value: totalCopies, unit: "册", note: `${books.length} 种图书 · 可借 ${availableCopies} 册` },
    { label: "当前在借", value: activeLoans.length, unit: "册", note: `馆藏可借率 ${percent(availableCopies, totalCopies)}%` },
    { label: "逾期未还", value: overdueLoans.length, unit: "册", note: overdueLoans.length ? `涉及 ${overdueReaders} 位读者` : "当前没有逾期", danger: overdueLoans.length > 0 },
    { label: "注册读者", value: readers.length, unit: "位", note: `${readingReaders} 位读者当前有在借` },
  ];

  return (
    <div>
      <PageHeader overline="馆务台 / 数据" title="统计分析" description="馆藏、流通与读者的实时概览。" actions={<Link to="/admin/loans" className={btnOutline}><ArrowRight aria-hidden="true" className="size-4" />处理借阅</Link>} />
      <section aria-label="待办" className="grid gap-3 sm:grid-cols-3">
        <Link to="/admin/loans" className="flex min-h-16 items-center gap-3 border border-border bg-card px-4 py-3 hover:border-primary/40">
          <TriangleAlert aria-hidden="true" className={cn("size-5", overdueLoans.length ? "text-danger" : "text-muted-foreground")} />
          <span className="min-w-0 flex-1"><span className="block text-xs text-muted-foreground">逾期未还</span><strong className={cn("mt-0.5 block text-xl tabular-nums", overdueLoans.length && "text-danger")}>{overdueLoans.length} 册</strong></span><ArrowRight aria-hidden="true" className="size-4 text-muted-foreground" />
        </Link>
        <Link to="/admin/readers" className="flex min-h-16 items-center gap-3 border border-border bg-card px-4 py-3 hover:border-primary/40">
          <UserRound aria-hidden="true" className="size-5 text-muted-foreground" />
          <span className="min-w-0 flex-1"><span className="block text-xs text-muted-foreground">未开通账号</span><strong className="mt-0.5 block text-xl tabular-nums">{unopenedReaders} 位</strong></span><ArrowRight aria-hidden="true" className="size-4 text-muted-foreground" />
        </Link>
        <Link to="/admin/books" className="flex min-h-16 items-center gap-3 border border-border bg-card px-4 py-3 hover:border-primary/40">
          <BookCopy aria-hidden="true" className="size-5 text-muted-foreground" />
          <span className="min-w-0 flex-1"><span className="block text-xs text-muted-foreground">在架可借</span><strong className="mt-0.5 block text-xl tabular-nums">{availableCopies} 册</strong></span><ArrowRight aria-hidden="true" className="size-4 text-muted-foreground" />
        </Link>
      </section>
      <section aria-label="核心指标" className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((kpi) => (
          <div key={kpi.label} className={cn("border bg-card p-4", kpi.danger ? "border-danger/25" : "border-border")}>
            <p className="text-xs font-medium text-primary">{kpi.label}</p>
            <p className={cn("mt-2 text-3xl leading-none font-semibold tabular-nums", kpi.danger && "text-danger")}>{kpi.value}<span className="ml-1 text-xs font-normal text-muted-foreground">{kpi.unit}</span></p>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">{kpi.note}</p>
          </div>
        ))}
      </section>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="border border-border bg-card p-5">
          <div className="flex items-end justify-between gap-3"><div><p className="text-xs font-medium text-primary">借阅热度</p><h2 className="mt-1 font-serif text-2xl font-semibold">热门借阅 Top 5</h2></div><span className="text-xs text-muted-foreground">按历史借阅次数</span></div>
          {popular.length ? (
            <div className="mt-5 space-y-4">
              {popular.map(({ book, count }, index) => (
                <div key={book.id} className="flex items-center gap-3">
                  <span className="w-5 shrink-0 text-xs tabular-nums text-muted-foreground">{String(index + 1).padStart(2, "0")}</span>
                  <BookCover variant="thumb" book={book} className="w-8 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2"><p className="truncate font-serif text-sm font-semibold">{book.title}</p><span className="shrink-0 text-xs text-muted-foreground tabular-nums">{count} 次</span></div>
                    <div className="mt-2 h-1.5 bg-muted"><div className="bar-grow h-full bg-primary" style={{ width: `${count / maxPopular * 100}%` }} /></div>
                  </div>
                </div>
              ))}
            </div>
          ) : <EmptyState icon={BarChart3} title="暂无借阅数据" description="登记借出后，这里会显示热门图书。" className="py-8" />}
        </section>
        <section className="border border-border bg-card p-5">
          <div className="flex items-end justify-between gap-3"><div><p className="text-xs font-medium text-primary">馆藏结构</p><h2 className="mt-1 font-serif text-2xl font-semibold">分类馆藏分布</h2></div><span className="text-xs text-muted-foreground">总册数 / 在借</span></div>
          <div className="mt-5 space-y-4">
            {categoryStats.map((item) => <div key={item.category}><div className="flex items-baseline justify-between gap-2 text-sm"><span>{item.category}<span className="ml-2 text-xs text-muted-foreground">{item.titles} 种</span></span><span className="text-xs text-muted-foreground tabular-nums">{item.total} 册 · 在借 {item.active}</span></div><div className="mt-2 h-1.5 bg-muted"><div className="bar-grow h-full bg-primary/65" style={{ width: `${item.total / maxCategoryTotal * 100}%` }} /></div></div>)}
          </div>
        </section>
      </div>
      <p className="mt-4 text-sm leading-6 text-muted-foreground">统计口径：馆藏总量为各图书馆藏册数之和；在借与逾期按未归还记录计算；热门借阅包含历史借阅次数。</p>
    </div>
  );
}
