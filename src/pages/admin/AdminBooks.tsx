import { useMemo, useState } from "react";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Pencil,
  Plus,
  Search,
  SearchX,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { BookCover } from "@/src/components/BookCover";
import { BookFormDialog } from "@/src/components/admin/BookFormDialog";
import { ConfirmDialog } from "@/src/components/ConfirmDialog";
import { EmptyState } from "@/src/components/EmptyState";
import { PageHeader } from "@/src/components/PageHeader";
import { BookStatusBadge } from "@/src/components/StatusBadge";
import { CATEGORIES, type Book } from "@/src/types";
import {
  btnIcon,
  btnPrimary,
  inputClass,
  selectClass,
} from "@/src/lib/styles";
import { useLibraryStore } from "@/src/store/library";
import { cn } from "@/lib/utils";

type StatusFilter = "all" | "available" | "out" | "offline";

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "全部状态" },
  { value: "available", label: "可借" },
  { value: "out", label: "借完" },
  { value: "offline", label: "已下架" },
];

export function AdminBooks() {
  const books = useLibraryStore((state) => state.books);
  const loans = useLibraryStore((state) => state.loans);
  const toggleBookActive = useLibraryStore((state) => state.toggleBookActive);
  const deleteBook = useLibraryStore((state) => state.deleteBook);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("全部");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Book | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Book | null>(null);

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return books.filter((book) => {
      if (
        keyword &&
        !book.title.toLowerCase().includes(keyword) &&
        !book.author.toLowerCase().includes(keyword) &&
        !book.isbn.includes(keyword)
      ) {
        return false;
      }
      if (category !== "全部" && book.category !== category) return false;
      if (status === "available" && (!book.active || book.availableCopies === 0)) return false;
      if (status === "out" && (!book.active || book.availableCopies > 0)) return false;
      if (status === "offline" && book.active) return false;
      return true;
    });
  }, [books, query, category, status]);

  const hasFilter = query.trim() !== "" || category !== "全部" || status !== "all";
  const activeLoanTotal = loans.filter((loan) => loan.status === "borrowed").length;

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (book: Book) => {
    setEditing(book);
    setFormOpen(true);
  };

  const handleToggle = async (book: Book) => {
    const result = await toggleBookActive(book.id);
    if (result.ok) toast.success(result.message);
    else toast.error(result.message);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const result = await deleteBook(deleteTarget.id);
    if (result.ok) toast.success(result.message);
    else toast.error(result.message);
    setDeleteTarget(null);
  };

  return (
    <div>
      <PageHeader
        overline="馆藏管理"
        title="图书管理"
        description="维护馆藏图书、上下架状态与馆藏数量，搜索结果实时更新。"
        actions={
          <button type="button" className={btnPrimary} onClick={openCreate}>
            <Plus className="size-4" />
            新增图书
          </button>
        }
      />

      <div className="mb-4 rounded-lg border border-border bg-card p-3.5">
        <div className="flex flex-col gap-2.5 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索书名 / 作者 / ISBN"
              aria-label="搜索图书"
              className={cn(inputClass, "pl-9")}
            />
          </div>
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            aria-label="按分类筛选"
            className={cn(selectClass, "md:w-[132px]")}
          >
            <option value="全部">全部分类</option>
            {CATEGORIES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value as StatusFilter)}
            aria-label="按状态筛选"
            className={cn(selectClass, "md:w-[132px]")}
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 px-1">
        <p className="text-xs text-stone">
          共 {filtered.length} 种图书
          {hasFilter ? "（已筛选）" : ""} · 当前在借 {activeLoanTotal} 本
        </p>
        {hasFilter ? (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setCategory("全部");
              setStatus("all");
            }}
            className="text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
          >
            清除筛选
          </button>
        ) : null}
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        {filtered.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="没有符合条件的图书"
            description="调整关键词或筛选条件试试，也可以直接新增一本图书。"
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setCategory("全部");
                    setStatus("all");
                  }}
                  className="rounded-lg border border-border bg-card px-3.5 py-2 text-xs text-ink-soft hover:bg-muted"
                >
                  清除筛选
                </button>
                <button
                  type="button"
                  onClick={openCreate}
                  className="rounded-lg bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground"
                >
                  新增图书
                </button>
              </div>
            }
          />
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/70 text-[11px] text-stone">
                  <th className="px-4 py-2.5 font-medium">图书</th>
                  <th className="px-3 py-2.5 font-medium">分类</th>
                  <th className="px-3 py-2.5 font-medium">ISBN</th>
                  <th className="px-3 py-2.5 text-center font-medium">可借 / 馆藏</th>
                  <th className="px-3 py-2.5 font-medium">状态</th>
                  <th className="px-4 py-2.5 text-right font-medium">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {filtered.map((book) => (
                  <tr key={book.id} className="transition-colors hover:bg-secondary/30">
                    <td className="max-w-[300px] px-4 py-3">
                      <div className="flex items-center gap-3">
                        <BookCover variant="thumb" book={book} className="w-8 shrink-0" />
                        <div className="min-w-0">
                          <p className="truncate font-serif text-[14px] font-medium">
                            {book.title}
                          </p>
                          <p className="truncate text-[11px] text-stone">
                            {book.author} · {book.publisher}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-ink-soft">
                        {book.category}
                      </span>
                    </td>
                    <td className="px-3 py-3 font-mono text-[11px] tracking-tight text-stone">
                      {book.isbn}
                    </td>
                    <td className="px-3 py-3 text-center">
                      <span className="font-serif text-[15px]">{book.availableCopies}</span>
                      <span className="text-[11px] text-stone"> / {book.totalCopies}</span>
                    </td>
                    <td className="px-3 py-3">
                      <BookStatusBadge book={book} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-0.5">
                        <button
                          type="button"
                          className={btnIcon}
                          aria-label={`编辑《${book.title}》`}
                          title="编辑"
                          onClick={() => openEdit(book)}
                        >
                          <Pencil className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          className={btnIcon}
                          aria-label={book.active ? `下架《${book.title}》` : `上架《${book.title}》`}
                          title={book.active ? "下架" : "重新上架"}
                          onClick={() => void handleToggle(book)}
                        >
                          {book.active ? (
                            <ArrowDownToLine className="size-3.5" />
                          ) : (
                            <ArrowUpFromLine className="size-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          className={cn(btnIcon, "hover:bg-danger-soft hover:text-danger")}
                          aria-label={`删除《${book.title}》`}
                          title="删除"
                          onClick={() => setDeleteTarget(book)}
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>

            <div className="divide-y divide-border/70 md:hidden">
              {filtered.map((book) => (
                <article key={book.id} className="p-4">
                  <div className="flex gap-3">
                    <BookCover variant="thumb" book={book} className="w-10 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="line-clamp-1 font-serif text-[15px] font-medium">
                            {book.title}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-stone">
                            {book.author} · {book.publisher}
                          </p>
                        </div>
                        <BookStatusBadge book={book} />
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] text-stone">
                        <span className="rounded-full bg-muted px-2 py-0.5 text-ink-soft">
                          {book.category}
                        </span>
                        <span className="font-mono tracking-tight">{book.isbn}</span>
                      </div>
                      <p className="mt-2 text-[11px] text-stone">
                        可借{" "}
                        <span className="font-serif text-[15px] text-ink-soft">
                          {book.availableCopies}
                        </span>{" "}
                        / {book.totalCopies} 册
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-end gap-1 border-t border-border/60 pt-2.5">
                    <button
                      type="button"
                      onClick={() => openEdit(book)}
                      className="inline-flex h-9 items-center gap-1 rounded-md px-3 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground"
                    >
                      <Pencil className="size-3.5" />
                      编辑
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggle(book)}
                      className="inline-flex h-9 items-center gap-1 rounded-md px-3 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground"
                    >
                      {book.active ? (
                        <ArrowDownToLine className="size-3.5" />
                      ) : (
                        <ArrowUpFromLine className="size-3.5" />
                      )}
                      {book.active ? "下架" : "上架"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(book)}
                      className="inline-flex h-9 items-center gap-1 rounded-md px-3 text-xs text-muted-foreground hover:bg-danger-soft hover:text-danger"
                    >
                      <Trash2 className="size-3.5" />
                      删除
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </div>

      <p className="mt-3 px-1 text-[11px] leading-relaxed text-stone">
        提示：有未归还借阅的图书不能删除；下架后读者端不再展示，但已有借阅记录不受影响。
      </p>

      <BookFormDialog open={formOpen} onOpenChange={setFormOpen} book={editing} />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={`删除《${deleteTarget?.title ?? ""}》？`}
        description="该书的历史借阅记录会一并删除，此操作不可撤销。若仍有未归还的借阅，请先登记归还。"
        confirmLabel="删除图书"
        destructive
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
