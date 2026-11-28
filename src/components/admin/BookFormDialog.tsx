import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field } from "@/src/components/Field";
import { CATEGORIES, COVER_COLORS, type Book, type BookInput } from "@/src/types";
import { activeLoanCount } from "@/src/lib/library";
import {
  btnOutline,
  btnPrimary,
  errorClass,
  inputClass,
  selectClass,
  textareaClass,
} from "@/src/lib/styles";
import { useLibraryStore } from "@/src/store/library";
import { cn } from "@/lib/utils";

const EMPTY_FORM: BookInput = {
  title: "",
  author: "",
  isbn: "",
  category: "文学",
  publisher: "",
  totalCopies: 1,
  coverColor: COVER_COLORS[0],
  summary: "",
};

export function BookFormDialog({
  open,
  onOpenChange,
  book,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  book: Book | null;
}) {
  const addBook = useLibraryStore((state) => state.addBook);
  const updateBook = useLibraryStore((state) => state.updateBook);
  const loans = useLibraryStore((state) => state.loans);
  const [form, setForm] = useState<BookInput>(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const editingOut = book ? activeLoanCount(loans, book.id) : 0;

  useEffect(() => {
    if (!open) return;
    if (book) {
      setForm({
        title: book.title,
        author: book.author,
        isbn: book.isbn,
        category: book.category,
        publisher: book.publisher,
        totalCopies: book.totalCopies,
        coverColor: book.coverColor,
        summary: book.summary,
      });
    } else {
      setForm({
        ...EMPTY_FORM,
        coverColor: COVER_COLORS[Math.floor(Math.random() * COVER_COLORS.length)],
      });
    }
    setErrors({});
  }, [open, book]);

  const update = <K extends keyof BookInput>(key: K, value: BookInput[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const validate = () => {
    const next: Record<string, string> = {};
    if (!form.title.trim()) next.title = "请填写书名";
    if (!form.author.trim()) next.author = "请填写作者";
    if (!form.publisher.trim()) next.publisher = "请填写出版社";
    if (!/^\d{10}$|^\d{13}$/.test(form.isbn.replace(/-/g, ""))) {
      next.isbn = "ISBN 需为 10 或 13 位数字";
    }
    if (!Number.isFinite(form.totalCopies) || form.totalCopies < 1) {
      next.totalCopies = "馆藏总数至少为 1";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async () => {
    if (submitting || !validate()) return;
    const payload: BookInput = {
      ...form,
      totalCopies: Math.floor(form.totalCopies),
    };
    setSubmitting(true);
    const result = book ? await updateBook(book.id, payload) : await addBook(payload);
    setSubmitting(false);
    if (result.ok) {
      toast.success(result.message);
      onOpenChange(false);
    } else {
      toast.error(result.message);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-xl border-border bg-popover sm:max-w-[560px]">
        <DialogHeader className="text-left">
          <DialogTitle className="text-lg font-medium">
            {book ? "编辑图书" : "新增图书"}
          </DialogTitle>
          <DialogDescription>
            {book
              ? "修改馆藏信息，封面色块会用于读者端书封展示。"
              : "登记一本新书，保存后会立即出现在读者端馆藏中。"}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-3.5 sm:grid-cols-2">
          <Field label="书名" htmlFor="book-title" error={errors.title} className="sm:col-span-2">
            <input
              id="book-title"
              value={form.title}
              onChange={(event) => update("title", event.target.value)}
              placeholder="例如：百年孤独"
              className={inputClass}
            />
          </Field>
          <Field label="作者" htmlFor="book-author" error={errors.author}>
            <input
              id="book-author"
              value={form.author}
              onChange={(event) => update("author", event.target.value)}
              placeholder="例如：加西亚·马尔克斯"
              className={inputClass}
            />
          </Field>
          <Field label="分类" htmlFor="book-category">
            <select
              id="book-category"
              value={form.category}
              onChange={(event) =>
                update("category", event.target.value as BookInput["category"])
              }
              className={selectClass}
            >
              {CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </Field>
          <Field label="ISBN" htmlFor="book-isbn" error={errors.isbn}>
            <input
              id="book-isbn"
              value={form.isbn}
              onChange={(event) => update("isbn", event.target.value)}
              placeholder="13 位数字"
              inputMode="numeric"
              className={cn(inputClass, "font-mono text-[13px] tracking-tight")}
            />
          </Field>
          <Field label="出版社" htmlFor="book-publisher" error={errors.publisher}>
            <input
              id="book-publisher"
              value={form.publisher}
              onChange={(event) => update("publisher", event.target.value)}
              placeholder="例如：人民文学出版社"
              className={inputClass}
            />
          </Field>
          <Field
            label="馆藏总数（册）"
            htmlFor="book-total"
            error={errors.totalCopies}
            className="sm:col-span-2 sm:max-w-[200px]"
          >
            <input
              id="book-total"
              type="number"
              min={1}
              max={99}
              value={form.totalCopies}
              onChange={(event) => update("totalCopies", Number(event.target.value))}
              className={inputClass}
            />
            {book ? (
              <p className={cn("mt-1 text-xs text-stone", errors.totalCopies && "hidden")}>
                当前在借 {editingOut} 本，总数不能低于该数量
              </p>
            ) : null}
          </Field>
          <Field label="封面色块" className="sm:col-span-2">
            <div className="flex flex-wrap gap-2.5">
              {COVER_COLORS.map((color) => {
                const selected = form.coverColor === color;
                return (
                  <button
                    key={color}
                    type="button"
                    aria-label={`选择封面色块 ${color}`}
                    aria-pressed={selected}
                    onClick={() => update("coverColor", color)}
                    className={cn(
                      "grid size-8 place-items-center rounded-full ring-offset-2 ring-offset-popover transition-shadow",
                      selected
                        ? "ring-2 ring-primary"
                        : "ring-1 ring-black/10 hover:ring-black/25",
                    )}
                    style={{ backgroundColor: color }}
                  >
                    {selected ? <Check className="size-3.5 text-white" /> : null}
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[11px] text-stone">
              封面色块会以纸张质感样式生成读者端书封。
            </p>
          </Field>
          <Field label="内容简介" htmlFor="book-summary" className="sm:col-span-2">
            <textarea
              id="book-summary"
              value={form.summary}
              onChange={(event) => update("summary", event.target.value)}
              rows={3}
              placeholder="一两句话介绍这本书，可留空"
              className={textareaClass}
            />
          </Field>
        </div>

        <DialogFooter>
          <button type="button" className={btnOutline} onClick={() => onOpenChange(false)} disabled={submitting}>
            取消
          </button>
          <button type="button" className={btnPrimary} onClick={() => void submit()} disabled={submitting}>
            {submitting ? "保存中…" : book ? "保存修改" : "加入馆藏"}
          </button>
        </DialogFooter>
        {Object.keys(errors).length > 0 ? (
          <p className={cn(errorClass, "text-center")}>请检查上方标红的字段</p>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
