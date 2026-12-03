import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/src/components/Field";
import { LOAN_LIMIT, LOAN_PERIOD_DAYS, readerActiveLoans } from "@/src/lib/library";
import { btnOutline, btnPrimary, selectClass } from "@/src/lib/styles";
import { useLibraryStore } from "@/src/store/library";
import { cn } from "@/lib/utils";

export function BorrowDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const readers = useLibraryStore((state) => state.readers);
  const books = useLibraryStore((state) => state.books);
  const loans = useLibraryStore((state) => state.loans);
  const adminBorrow = useLibraryStore((state) => state.adminBorrow);
  const formId = useId();
  const [readerId, setReaderId] = useState("");
  const [bookId, setBookId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [failure, setFailure] = useState("");
  const pending = useRef(false);

  useEffect(() => {
    if (!open) return;
    setReaderId("");
    setBookId("");
    setFailure("");
  }, [open]);

  const reader = readers.find((item) => item.id === readerId);
  const available = books.filter((book) => book.active && book.availableCopies > 0);
  const book = available.find((item) => item.id === bookId);
  const active = reader ? readerActiveLoans(loans, reader.id) : [];
  const alreadyBorrowed = active.some((loan) => loan.bookId === bookId);
  const atLimit = active.length >= LOAN_LIMIT;
  const canSubmit = Boolean(reader && book && !atLimit && !alreadyBorrowed);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reader || !book || !canSubmit || pending.current) return;
    pending.current = true;
    setSubmitting(true);
    setFailure("");
    try {
      const result = await adminBorrow(reader.id, book.id);
      if (result.ok) {
        toast.success(result.message);
        onOpenChange(false);
      } else setFailure(result.message);
    } finally {
      pending.current = false;
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!pending.current) onOpenChange(next); }}>
      <DialogContent className="border-border bg-popover sm:max-w-[480px]">
        <DialogHeader className="text-left">
          <DialogTitle className="font-serif text-2xl font-semibold">借出登记</DialogTitle>
          <DialogDescription>核对读者和图书后登记借出。应还日期以登记后的借阅记录为准。</DialogDescription>
        </DialogHeader>
        <form id={formId} onSubmit={(event) => void submit(event)} className="space-y-4">
          <Field label="读者" htmlFor="borrow-reader">
            <select id="borrow-reader" className={cn(selectClass, "min-h-11 text-base")} value={reader?.id ?? ""} disabled={!readers.length || submitting} onChange={(event) => { setReaderId(event.target.value); setFailure(""); }}>
              <option value="" disabled>{readers.length ? "选择读者" : "暂无读者"}</option>
              {readers.map((item) => <option key={item.id} value={item.id}>{item.name}（{item.studentId}）</option>)}
            </select>
          </Field>
          <Field label="图书" htmlFor="borrow-book">
            <select id="borrow-book" className={cn(selectClass, "min-h-11 text-base")} value={book?.id ?? ""} disabled={!available.length || submitting} onChange={(event) => { setBookId(event.target.value); setFailure(""); }}>
              <option value="" disabled>{available.length ? "选择可借图书" : "当前没有可借图书"}</option>
              {available.map((item) => <option key={item.id} value={item.id}>{item.title} · {item.isbn} · 可借 {item.availableCopies} 册</option>)}
            </select>
          </Field>
          <dl className="grid grid-cols-2 gap-4 border border-border bg-card p-4 text-sm">
            <div><dt className="text-xs text-muted-foreground">借期</dt><dd className="mt-1">{LOAN_PERIOD_DAYS} 天</dd></div>
            <div><dt className="text-xs text-muted-foreground">读者在借</dt><dd className={cn("mt-1 tabular-nums", atLimit && "text-danger")}>{reader ? `${active.length} / ${LOAN_LIMIT} 本` : "—"}</dd></div>
          </dl>
          {(failure || alreadyBorrowed || atLimit) && <p role="alert" className="text-sm text-danger">{failure || (alreadyBorrowed ? "该读者已借阅此书，未归还前不能重复登记。" : "该读者已达借阅上限。")}</p>}
        </form>
        <DialogFooter>
          <button type="button" className={cn(btnOutline, "min-h-11")} onClick={() => onOpenChange(false)} disabled={submitting}>取消</button>
          <button type="submit" form={formId} disabled={!canSubmit || submitting} aria-busy={submitting} className={cn(btnPrimary, "min-h-11")}>{submitting ? "登记中…" : "确认借出"}</button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
