import { useEffect, useState } from "react";
import { CalendarDays } from "lucide-react";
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
import {
  LOAN_LIMIT,
  LOAN_PERIOD_DAYS,
  addDays,
  formatDateCN,
  readerActiveLoans,
  todayISO,
} from "@/src/lib/library";
import { btnOutline, btnPrimary, selectClass } from "@/src/lib/styles";
import { useLibraryStore } from "@/src/store/library";
import { cn } from "@/lib/utils";

export function BorrowDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const readers = useLibraryStore((state) => state.readers);
  const books = useLibraryStore((state) => state.books);
  const loans = useLibraryStore((state) => state.loans);
  const adminBorrow = useLibraryStore((state) => state.adminBorrow);
  const [readerId, setReaderId] = useState("");
  const [bookId, setBookId] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const availableBooks = books.filter((book) => book.active && book.availableCopies > 0);

  useEffect(() => {
    if (!open) return;
    setReaderId(readers[0]?.id ?? "");
    setBookId(availableBooks[0]?.id ?? "");
  }, [open]);

  const reader = readers.find((item) => item.id === readerId);
  const book = availableBooks.find((item) => item.id === bookId);
  const activeCount = reader ? readerActiveLoans(loans, reader.id).length : 0;
  const overLimit = activeCount >= LOAN_LIMIT;
  const dueDate = addDays(todayISO(), LOAN_PERIOD_DAYS);
  const canSubmit = Boolean(reader && book) && !overLimit;

  const submit = async () => {
    if (!reader || !book || submitting) {
      if (!reader || !book) toast.error("请选择读者和图书");
      return;
    }
    setSubmitting(true);
    const result = await adminBorrow(reader.id, book.id);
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
      <DialogContent className="rounded-xl border-border bg-popover sm:max-w-[460px]">
        <DialogHeader className="text-left">
          <DialogTitle className="text-lg font-medium">借出登记</DialogTitle>
          <DialogDescription>
            为读者登记借阅，系统自动生成应还日期与借阅记录。
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3.5">
          <Field label="读者" htmlFor="borrow-reader">
            <select
              id="borrow-reader"
              value={readerId}
              onChange={(event) => setReaderId(event.target.value)}
              className={selectClass}
              disabled={readers.length === 0}
            >
              {readers.length === 0 ? <option value="">暂无读者</option> : null}
              {readers.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}（{item.studentId}）· 在借{" "}
                  {readerActiveLoans(loans, item.id).length}/{LOAN_LIMIT}
                </option>
              ))}
            </select>
          </Field>

          <Field label="图书（仅列出可借馆藏）" htmlFor="borrow-book">
            <select
              id="borrow-book"
              value={bookId}
              onChange={(event) => setBookId(event.target.value)}
              className={selectClass}
              disabled={availableBooks.length === 0}
            >
              {availableBooks.length === 0 ? (
                <option value="">当前没有可借图书</option>
              ) : null}
              {availableBooks.map((item) => (
                <option key={item.id} value={item.id}>
                  《{item.title}》· 可借 {item.availableCopies} 册
                </option>
              ))}
            </select>
          </Field>

          <div className="rounded-lg border border-border bg-muted/60 px-3.5 py-3">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>借期</span>
              <span className="text-ink-soft">{LOAN_PERIOD_DAYS} 天</span>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-xs text-muted-foreground">
              <span>应还日期</span>
              <span className="inline-flex items-center gap-1 text-ink-soft">
                <CalendarDays className="size-3.5 text-stone" />
                {formatDateCN(dueDate)}
              </span>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-xs text-muted-foreground">
              <span>读者在借</span>
              <span className={cn(overLimit ? "font-medium text-danger" : "text-ink-soft")}>
                {activeCount} / {LOAN_LIMIT} 本
              </span>
            </div>
          </div>

          {overLimit ? (
            <p className="text-xs text-danger">该读者已达同时借阅上限，请先归还一本。</p>
          ) : null}
          {availableBooks.length === 0 ? (
            <p className="text-xs text-danger">馆藏暂时全部借出，归还后才能登记新的借阅。</p>
          ) : null}
        </div>

        <DialogFooter>
          <button type="button" className={btnOutline} onClick={() => onOpenChange(false)} disabled={submitting}>
            取消
          </button>
          <button
            type="button"
            disabled={!canSubmit || submitting}
            onClick={() => void submit()}
            className={cn(btnPrimary, "disabled:opacity-45")}
          >
            {submitting ? "登记中…" : "确认借出"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
