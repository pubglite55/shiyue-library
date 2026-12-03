import { useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowRight, BookX, ChevronLeft } from "lucide-react";
import { toast } from "sonner";
import { BookCover } from "@/src/components/BookCover";
import { BookCard } from "@/src/components/reader/BookCard";
import { BookStatusBadge } from "@/src/components/StatusBadge";
import { EmptyState } from "@/src/components/EmptyState";
import { getBorrowOffer } from "@/src/lib/library";
import { btnOutline, btnPrimary } from "@/src/lib/styles";
import { useLibraryStore } from "@/src/store/library";
import type { Book } from "@/src/types";
import { cn } from "@/lib/utils";

function BorrowPanel({ book }: { book: Book }) {
  const account = useLibraryStore((state) => state.account);
  const loans = useLibraryStore((state) => state.loans);
  const borrowBook = useLibraryStore((state) => state.borrowBook);
  const [pending, setPending] = useState(false);
  const inFlight = useRef(false);
  const offer = getBorrowOffer(book, account, loans);
  const primary = cn(btnPrimary, "min-h-11 w-full sm:w-auto");

  async function borrow() {
    if (offer.kind !== "borrow" || inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    try {
      const result = await borrowBook(book.id);
      if (result.ok) toast.success(result.message);
      else toast.error(result.message);
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }

  return (
    <section aria-labelledby="availability-heading" className="mt-6 border border-border bg-background p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="availability-heading" className="text-sm font-semibold">馆藏与借阅</h2>
        <BookStatusBadge book={book} />
      </div>
      <p className="mt-3 text-sm text-muted-foreground">可借 <strong className="text-xl font-semibold text-foreground tabular-nums">{book.availableCopies}</strong> / {book.totalCopies} 册</p>
      <p id="borrow-note" className="mt-1 text-sm leading-6 text-muted-foreground">{offer.detail}</p>
      <div className="mt-4">
        {offer.kind === "login" ? (
          <Link aria-describedby="borrow-note" to={`/login?next=${encodeURIComponent(`/reader/book/${book.id}`)}`} className={primary}>{offer.label}</Link>
        ) : offer.kind === "loans" ? (
          <Link aria-describedby="borrow-note" to="/reader/loans" className={cn(btnOutline, "min-h-11 w-full sm:w-auto")}>{offer.label}</Link>
        ) : offer.kind === "borrow" ? (
          <button type="button" aria-describedby="borrow-note" disabled={pending} className={primary} onClick={() => void borrow()}>{pending ? "借阅处理中…" : offer.label}</button>
        ) : <p className="text-sm font-medium text-foreground">{offer.label}</p>}
      </div>
    </section>
  );
}

export function ReaderBookDetail() {
  const { bookId } = useParams();
  const books = useLibraryStore((state) => state.books);
  const book = books.find((item) => item.id === bookId);

  if (!book) return (
    <div className="mx-auto max-w-[1120px] px-5 py-10 sm:px-8">
      <EmptyState icon={BookX} title="没有找到这本书" description="它可能已从馆藏中移除。" action={<Link to="/reader/search" className={btnPrimary}>返回馆藏目录</Link>} />
    </div>
  );

  const categoryPath = `/reader/search?cat=${encodeURIComponent(book.category)}`;
  const related = books.filter((item) => item.id !== book.id && item.active && item.category === book.category && item.availableCopies > 0).slice(0, 3);

  return (
    <div className="mx-auto max-w-[1120px] px-5 pt-3 pb-14 sm:px-8 sm:pt-6">
      <nav aria-label="馆藏导航" className="mb-3 flex flex-wrap items-center gap-x-4 text-sm text-muted-foreground">
        <Link to="/reader/search" className="inline-flex min-h-11 items-center gap-1 hover:text-primary"><ChevronLeft aria-hidden="true" className="size-4" />馆藏目录</Link>
        <Link to={categoryPath} className="inline-flex min-h-11 items-center hover:text-primary">{book.category}</Link>
      </nav>
      <article aria-labelledby="book-title" className="grid gap-5 border border-border bg-card p-4 sm:grid-cols-[minmax(9rem,0.54fr)_minmax(0,1fr)] sm:gap-8 sm:p-7 lg:gap-12 lg:p-10">
        <div className="grid grid-cols-[5rem_minmax(0,1fr)] items-center gap-4 sm:contents">
          <div className="self-start sm:row-span-2"><BookCover book={book} /></div>
          <header className="min-w-0 sm:col-start-2">
            <p className="text-xs font-medium text-primary">图书档案</p>
            <h1 id="book-title" className="mt-1 font-serif text-2xl leading-tight font-semibold wrap-break-word sm:text-5xl">{book.title}</h1>
            <p className="mt-2 text-sm text-muted-foreground sm:text-base">{book.author}</p>
          </header>
        </div>
        <div className="min-w-0 sm:col-start-2">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-border pt-4 text-sm">
            <div className="min-w-0"><dt className="text-xs text-muted-foreground">出版社</dt><dd className="mt-1 wrap-break-word">{book.publisher || "未登记"}</dd></div>
            <div className="min-w-0"><dt className="text-xs text-muted-foreground">ISBN</dt><dd className="mt-1 font-mono wrap-break-word">{book.isbn || "未登记"}</dd></div>
          </dl>
          <BorrowPanel key={book.id} book={book} />
        </div>
      </article>
      <section className="mt-8 max-w-prose" aria-labelledby="summary-heading">
        <h2 id="summary-heading" className="font-serif text-2xl font-semibold">内容简介</h2>
        <p className="mt-3 text-base leading-7 text-ink-soft">{book.summary || "暂无简介，等待馆员补充。"}</p>
      </section>
      {related.length > 0 && (
        <section className="mt-8 border-t border-border pt-5" aria-labelledby="related-heading">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="related-heading" className="font-serif text-2xl font-semibold">同类馆藏</h2>
            <Link to={categoryPath} className="inline-flex min-h-11 items-center gap-2 text-sm text-primary hover:underline">浏览{book.category}<ArrowRight aria-hidden="true" className="size-4" /></Link>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-4 sm:max-w-2xl sm:grid-cols-3">{related.map((item) => <BookCard key={item.id} book={item} />)}</div>
        </section>
      )}
    </div>
  );
}
