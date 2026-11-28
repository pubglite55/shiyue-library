import type { ReactNode } from "react";
import type { Book, Loan } from "@/src/types";
import { loanDisplayStatus } from "@/src/lib/library";
import { cn } from "@/lib/utils";

function Pill({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-[3px] px-1.5 py-0.5 text-[10.5px] font-medium whitespace-nowrap",
        className,
      )}
    >
      <span className="size-1 rounded-full bg-current opacity-60" />
      {children}
    </span>
  );
}

export function LoanStatusBadge({ loan }: { loan: Loan }) {
  const status = loanDisplayStatus(loan);
  if (status === "overdue") {
    return <Pill className="bg-danger-soft text-danger">逾期</Pill>;
  }
  if (status === "returned") {
    return <Pill className="bg-muted text-muted-foreground">已归还</Pill>;
  }
  return <Pill className="bg-secondary text-ink-soft">借阅中</Pill>;
}

export function BookStatusBadge({ book }: { book: Book }) {
  if (!book.active) {
    return <Pill className="bg-muted text-stone">已下架</Pill>;
  }
  if (book.availableCopies > 0) {
    return <Pill className="bg-success-soft text-success">可借</Pill>;
  }
  return <Pill className="bg-ochre-soft text-ochre">借完</Pill>;
}
