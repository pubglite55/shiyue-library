import { Link, useSearchParams } from "react-router-dom";
import { ChevronRight, Search, SearchX, X } from "lucide-react";
import { BookCover } from "@/src/components/BookCover";
import { BookStatusBadge } from "@/src/components/StatusBadge";
import { EmptyState } from "@/src/components/EmptyState";
import { CATEGORIES } from "@/src/types";
import { selectClass } from "@/src/lib/styles";
import { useLibraryStore } from "@/src/store/library";
import { cn } from "@/lib/utils";

export function ReaderSearch() {
  const books = useLibraryStore((state) => state.books);
  const [params, setParams] = useSearchParams();
  const query = params.get("q") ?? "";
  const category = params.get("cat") ?? "全部";
  const onlyAvailable = params.get("only") === "1";

  const patchParams = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(patch)) {
      if (value === null || value === "") next.delete(key);
      else next.set(key, value);
    }
    setParams(next, { replace: true });
  };

  const keyword = query.trim().toLowerCase();
  const activeBooks = books.filter((book) => book.active);
  const availableTotal = activeBooks.reduce((sum, book) => sum + book.availableCopies, 0);
  const results = activeBooks
    .filter((book) => category === "全部" || book.category === category)
    .filter(
      (book) =>
        !keyword ||
        book.title.toLowerCase().includes(keyword) ||
        book.author.toLowerCase().includes(keyword) ||
        book.isbn.includes(keyword),
    )
    .filter((book) => !onlyAvailable || book.availableCopies > 0);

  const hasFilter = query.trim() !== "" || category !== "全部" || onlyAvailable;

  return (
    <div className="mx-auto max-w-[1180px] px-5 pt-5 pb-16 lg:px-8 lg:pt-7">
      <nav className="flex items-center gap-1.5 text-[11px] text-stone" aria-label="面包屑">
        <Link to="/reader" className="transition-colors hover:text-foreground">
          首页
        </Link>
        <ChevronRight className="size-3" />
        <span className="text-ink-soft">馆藏目录</span>
      </nav>

      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-primary">读者服务</p>
          <h1 className="mt-2 font-serif text-4xl leading-tight font-semibold">馆藏目录</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            共 {activeBooks.length} 种馆藏 · 在架可借 {availableTotal} 册
          </p>
        </div>

        <div className="relative w-full sm:max-w-[360px]">
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-stone" />
          <input
            value={query}
            onChange={(event) => patchParams({ q: event.target.value })}
            placeholder="书名 / 作者 / ISBN"
            aria-label="搜索图书"
            className="h-12 w-full rounded-[4px] border border-input bg-field pr-9 pl-10 text-base text-foreground outline-none transition-[border-color,box-shadow] placeholder:text-stone focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/15"
          />
          {query ? (
            <button
              type="button"
              aria-label="清空搜索"
              onClick={() => patchParams({ q: null })}
              className="absolute top-1/2 right-2 grid size-6 -translate-y-1/2 place-items-center rounded-[3px] text-stone transition-colors hover:bg-muted hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          ) : null}
        </div>
      </div>

      <div className="mt-7 grid gap-8 lg:grid-cols-[204px_1fr] lg:gap-10">
        <aside className="hidden lg:block">
          <div className="sticky top-[92px]">
            <p className="text-[10.5px] font-medium tracking-[0.12em] text-stone">分类</p>
            <div className="mt-2.5">
              {["全部", ...CATEGORIES].map((item) => {
                const count =
                  item === "全部"
                    ? activeBooks.length
                    : activeBooks.filter((book) => book.category === item).length;
                const selected = category === item;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => patchParams({ cat: item === "全部" ? null : item })}
                    className={cn(
                      "flex w-full items-center justify-between border-l-2 py-2 pr-3 pl-3 text-left text-[12.5px] transition-colors",
                      selected
                        ? "border-primary bg-muted font-medium text-foreground"
                        : "border-transparent text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                    )}
                  >
                    <span>{item}</span>
                    <span className={cn("text-[10px] tabular-nums", selected ? "text-stone" : "text-stone-light")}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-5 border-t border-border pt-4">
              <label className="flex cursor-pointer items-center gap-2 text-[12px] text-ink-soft">
                <input
                  type="checkbox"
                  checked={onlyAvailable}
                  onChange={(event) => patchParams({ only: event.target.checked ? "1" : null })}
                  className="size-3.5 accent-primary"
                />
                仅显示可借馆藏
              </label>
            </div>

            <p className="mt-5 text-[10.5px] leading-5 text-stone">
              可按书名、作者或 ISBN 检索；输入书名中的两三个字即可模糊查找。
            </p>
          </div>
        </aside>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 lg:hidden">
            <select
              value={category}
              onChange={(event) => patchParams({ cat: event.target.value === "全部" ? null : event.target.value })}
              aria-label="按分类筛选"
              className={cn(selectClass, "h-9 flex-1 text-[12px]")}
            >
              <option value="全部">全部分类</option>
              {CATEGORIES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
            <label className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-[4px] border border-border bg-card px-3 text-[11.5px] text-ink-soft">
              <input
                type="checkbox"
                checked={onlyAvailable}
                onChange={(event) => patchParams({ only: event.target.checked ? "1" : null })}
                className="size-3.5 accent-primary"
              />
              仅看可借
            </label>
          </div>

          <div className="mt-3 flex items-baseline justify-between gap-3 border-b border-border pb-2 lg:mt-0">
            <p className="text-[11.5px] text-stone">共 {results.length} 条记录</p>
            <p className="text-[10.5px] text-stone-light">按馆藏顺序</p>
          </div>

          {results.length === 0 ? (
            <div className="mt-4 border border-border bg-card">
              <EmptyState
                icon={SearchX}
                title="没有找到相关图书"
                description="请缩短关键词，或去掉分类与「仅看可借」筛选后再试。"
                action={
                  hasFilter ? (
                    <button
                      type="button"
                      onClick={() => setParams(new URLSearchParams(), { replace: true })}
                      className="rounded-[4px] border border-border bg-card px-3.5 py-1.5 text-[11.5px] text-ink-soft transition-colors hover:bg-muted"
                    >
                      清除筛选
                    </button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <div className="border-t border-border">
              {results.map((book) => (
                <Link
                  key={book.id}
                  to={`/reader/book/${book.id}`}
                  className="group grid grid-cols-[42px_1fr_auto] items-start gap-3.5 border-b border-border py-4 transition-colors hover:bg-muted/30 sm:grid-cols-[54px_1fr_auto] sm:gap-4"
                >
                  <BookCover variant="thumb" book={book} className="w-full" />
                  <div className="min-w-0">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="line-clamp-2 font-serif text-[15.5px] leading-snug font-medium transition-colors group-hover:text-primary">
                          {book.title}
                        </p>
                        <p className="mt-1 truncate text-[11.5px] text-muted-foreground">
                          {book.author} · {book.publisher}
                        </p>
                      </div>
                      <BookStatusBadge book={book} />
                    </div>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[10.5px] text-stone">
                      <span>{book.category}</span>
                      <span className="font-mono tracking-tight">ISBN {book.isbn}</span>
                      <span>
                        馆藏 {book.totalCopies} 册 · 可借 {book.availableCopies} 册
                      </span>
                    </div>
                  </div>
                  <ChevronRight className="mt-4 hidden size-4 text-stone-light transition-colors group-hover:text-stone sm:block" />
                </Link>
              ))}
            </div>
          )}

          <p className="mt-5 text-[10.5px] leading-5 text-stone">
            没有找到想读的书？可尝试缩短关键词，或直接使用 ISBN 精确检索。
          </p>
        </div>
      </div>
    </div>
  );
}
