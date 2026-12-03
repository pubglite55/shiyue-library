import { useRef, useState } from "react";
import { Plus, Search, SearchX } from "lucide-react";
import { toast } from "sonner";
import { BookCover } from "@/src/components/BookCover";
import { BookFormDialog } from "@/src/components/admin/BookFormDialog";
import { ConfirmDialog } from "@/src/components/ConfirmDialog";
import { EmptyState } from "@/src/components/EmptyState";
import { PageHeader } from "@/src/components/PageHeader";
import { BookStatusBadge } from "@/src/components/StatusBadge";
import { CATEGORIES, type Book } from "@/src/types";
import { btnOutline, btnPrimary, inputClass, selectClass } from "@/src/lib/styles";
import { useLibraryStore } from "@/src/store/library";
import { cn } from "@/lib/utils";

const statusOptions = [["all", "全部状态"], ["available", "可借"], ["out", "借完"], ["offline", "已下架"]] as const;
const columns = "lg:grid-cols-[minmax(0,1.6fr)_minmax(0,0.8fr)_minmax(0,0.75fr)_auto]";
const rowButton = cn(btnOutline, "min-h-11 px-3 text-sm");

type Editor = { book: Book | null };

export function AdminBooks() {
  const books = useLibraryStore((state) => state.books);
  const loans = useLibraryStore((state) => state.loans);
  const toggleBookActive = useLibraryStore((state) => state.toggleBookActive);
  const deleteBook = useLibraryStore((state) => state.deleteBook);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("all");
  const [editor, setEditor] = useState<Editor | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Book | null>(null);
  const [pending, setPending] = useState<{ id: string; action: "toggle" | "delete" } | null>(null);
  const mutationInFlight = useRef(false);
  const [failure, setFailure] = useState<{ id: string; message: string } | null>(null);

  const activeBookIds = new Set(loans.filter((loan) => loan.status === "borrowed").map((loan) => loan.bookId));
  const keyword = query.trim().toLowerCase();
  const filtered = books.filter((book) => {
    const current = !book.active ? "offline" : book.availableCopies > 0 ? "available" : "out";
    return (!category || book.category === category) && (status === "all" || status === current) &&
      (!keyword || [book.title, book.author, book.isbn].some((value) => value.toLowerCase().includes(keyword)));
  });
  const hasFilter = Boolean(keyword || category || status !== "all");
  const onShelf = books.filter((book) => book.active).length;

  function clearFilters() {
    setQuery("");
    setCategory("");
    setStatus("all");
  }

  async function changeBook(book: Book, action: "toggle" | "delete") {
    if (mutationInFlight.current || (action === "delete" && activeBookIds.has(book.id))) return;
    mutationInFlight.current = true;
    setPending({ id: book.id, action });
    setFailure(null);
    try {
      const result = await (action === "toggle" ? toggleBookActive(book.id) : deleteBook(book.id));
      if (result.ok) toast.success(result.message);
      else setFailure({ id: book.id, message: result.message });
      if (action === "delete") setDeleteTarget(null);
    } finally {
      mutationInFlight.current = false;
      setPending(null);
    }
  }

  return (
    <div>
      <PageHeader overline="馆务台 / 馆藏" title="图书管理" description="按书名、作者或 ISBN 查找版本，维护可借库存和上架状态。" actions={
        <button type="button" className={cn(btnPrimary, "min-h-11")} onClick={() => setEditor({ book: null })}><Plus aria-hidden="true" className="size-4" />新增图书</button>
      } />
      <section aria-label="馆藏工作台" className="border border-border bg-card">
        <div className="space-y-4 border-b border-border p-4 sm:p-5">
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground tabular-nums"><span>馆藏 <strong className="text-foreground">{books.length}</strong> 种</span><span>已上架 {onShelf} 种</span><span>下架 {books.length - onShelf} 种</span></p>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-[minmax(0,1fr)_9rem_9rem]">
            <div className="relative col-span-2 min-w-0 md:col-span-1">
              <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone" />
              <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="书名、作者或 ISBN" aria-label="搜索图书" className={cn(inputClass, "min-h-11 pl-9 text-base")} />
            </div>
            <select aria-label="按分类筛选" className={cn(selectClass, "min-h-11 min-w-0")} value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="">全部分类</option>{CATEGORIES.map((item) => <option key={item}>{item}</option>)}
            </select>
            <select aria-label="按状态筛选" className={cn(selectClass, "min-h-11 min-w-0")} value={status} onChange={(event) => setStatus(event.target.value)}>
              {statusOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          <div className="flex items-center justify-between gap-3 text-sm"><p aria-live="polite" className="text-muted-foreground">显示 {filtered.length} 种图书</p>{hasFilter && <button type="button" className="min-h-8 text-primary underline underline-offset-4" onClick={clearFilters}>清除筛选</button>}</div>
        </div>
        {filtered.length ? (
          <>
            <div aria-hidden="true" className={cn("hidden gap-4 border-b border-border bg-muted/60 px-5 py-3 text-sm font-medium text-muted-foreground lg:grid", columns)}><span>图书与版本</span><span>分类 / ISBN</span><span>库存与状态</span><span>操作</span></div>
            <ul aria-label="馆藏结果" className="divide-y divide-border">
              {filtered.map((book) => {
                const hasActiveLoans = activeBookIds.has(book.id);
                const action = pending?.id === book.id ? pending.action : null;
                return (
                  <li key={book.id} className={cn("grid grid-cols-2 items-start gap-x-4 gap-y-3 px-4 py-4 sm:px-5 lg:items-center", columns)}>
                    <div className="col-span-2 flex min-w-0 items-start gap-3 lg:col-span-1">
                      <BookCover variant="thumb" book={book} className="w-10 shrink-0" />
                      <div className="min-w-0"><h2 className="font-serif text-base leading-snug font-semibold wrap-break-word">{book.title}</h2><p className="mt-1 text-sm text-muted-foreground wrap-break-word">{[book.author, book.publisher].filter(Boolean).join(" · ")}</p></div>
                    </div>
                    <div className="min-w-0 text-sm"><p>{book.category}</p><p className="mt-1 font-mono text-xs text-muted-foreground wrap-break-word">{book.isbn || "未登记 ISBN"}</p></div>
                    <div className="min-w-0 text-sm"><p className="mb-1 tabular-nums">可借 <strong>{book.availableCopies}</strong> / {book.totalCopies} 册</p><BookStatusBadge book={book} /></div>
                    <div className="col-span-2 flex flex-wrap gap-2 lg:col-span-1 lg:justify-end">
                      <button type="button" className={rowButton} aria-label={`编辑《${book.title}》`} onClick={() => setEditor({ book })} disabled={pending !== null}>编辑</button>
                      <button type="button" className={rowButton} aria-label={`${book.active ? "下架" : "上架"}《${book.title}》`} aria-busy={action === "toggle"} disabled={pending !== null} onClick={() => void changeBook(book, "toggle")}>{action === "toggle" ? "更新中…" : book.active ? "下架" : "上架"}</button>
                      <button type="button" className={cn(rowButton, "text-danger")} aria-label={`删除《${book.title}》`} title={hasActiveLoans ? "有未归还借阅，不能删除" : undefined} disabled={pending !== null || hasActiveLoans} onClick={() => setDeleteTarget(book)}>{action === "delete" ? "删除中…" : "删除"}</button>
                    </div>
                    {failure?.id === book.id && <p role="alert" className="col-span-full text-sm text-danger">{failure.message}</p>}
                  </li>
                );
              })}
            </ul>
          </>
        ) : <EmptyState icon={SearchX} title={hasFilter ? "没有符合条件的图书" : "还没有登记图书"} description={hasFilter ? "试试其他关键词或筛选条件。" : "新增一本图书即可开始维护馆藏。"} action={<button className={btnOutline} type="button" onClick={hasFilter ? clearFilters : () => setEditor({ book: null })}>{hasFilter ? "清除筛选" : "新增图书"}</button>} />}
      </section>
      <p className="mt-4 text-sm text-muted-foreground">有未归还借阅的图书不能删除。若只是停止流通，请下架，以保留借阅记录。</p>
      <BookFormDialog open={editor !== null} onOpenChange={(open) => { if (!open) setEditor(null); }} book={editor?.book ?? null} />
      <ConfirmDialog open={deleteTarget !== null} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }} title={`删除《${deleteTarget?.title ?? ""}》？`} description="删除图书会同时删除其历史借阅记录，无法撤销。仅需停止流通时，请取消并下架。" confirmLabel="删除图书" destructive onConfirm={() => { if (deleteTarget) void changeBook(deleteTarget, "delete"); }} />
    </div>
  );
}
