import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowRight, BookX, ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { BookCover } from "@/src/components/BookCover";
import { BookCard } from "@/src/components/reader/BookCard";
import { BookStatusBadge } from "@/src/components/StatusBadge";
import { EmptyState } from "@/src/components/EmptyState";
import { LOAN_LIMIT, addDays, formatDateCN, todayISO } from "@/src/lib/library";
import { btnGhost, btnPrimary } from "@/src/lib/styles";
import { useLibraryStore } from "@/src/store/library";
import { cn } from "@/lib/utils";

export function ReaderBookDetail() {
  const { bookId } = useParams();
  const navigate = useNavigate();
  const books = useLibraryStore((state) => state.books);
  const loans = useLibraryStore((state) => state.loans);
  const account = useLibraryStore((state) => state.account);
  const borrowBook = useLibraryStore((state) => state.borrowBook);
  const [pending, setPending] = useState(false);

  const book = books.find((item) => item.id === bookId);
  const isReader = account?.role === "reader" && Boolean(account.readerId);
  const myActive = isReader
    ? loans.filter(
        (loan) => loan.readerId === account.readerId && loan.status === "borrowed",
      )
    : [];

  if (!book) {
    return (
      <div className="mx-auto max-w-[1120px] px-5 pt-8 pb-24 lg:px-8">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className={cn(btnGhost, "-ml-2 h-8 px-2 text-xs")}
        >
          <ChevronLeft className="size-3.5" />
          返回
        </button>
        <div className="mt-6 border border-border bg-card">
          <EmptyState
            icon={BookX}
            title="没有找到这本书"
            description="它可能已从馆藏中移除，请到馆藏目录查看其他图书。"
            action={
              <Link to="/reader/search" className={cn(btnPrimary, "h-auto px-4 py-2 text-xs")}>
                前往馆藏目录
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  const needsLogin = !account;
  const alreadyBorrowed = myActive.some((loan) => loan.bookId === book.id);
  const limitReached = myActive.length >= LOAN_LIMIT;
  const canBorrow =
    isReader &&
    book.active &&
    book.availableCopies > 0 &&
    !alreadyBorrowed &&
    !limitReached;
  const duePreview = addDays(todayISO(), 30);
  const related = books
    .filter(
      (item) =>
        item.id !== book.id &&
        item.active &&
        item.category === book.category &&
        item.availableCopies > 0,
    )
    .slice(0, 3);

  let actionLabel = "借阅这本书";
  let hint = `借期 30 天 · 应还 ${formatDateCN(duePreview)}`;
  if (needsLogin) {
    actionLabel = "登录后借阅";
    hint = "登录读者账号后即可借阅，借期 30 天";
  } else if (account?.role === "admin") {
    actionLabel = "馆员账号不可借阅";
    hint = "馆员账号仅用于馆务管理，请使用读者账号借阅";
  } else if (alreadyBorrowed) {
    actionLabel = "正在借阅 · 查看我的借阅";
    hint = "你已借阅这本书，应还日期见借阅记录";
  } else if (!book.active) {
    actionLabel = "已下架";
    hint = "馆员已暂时将这本书移出书架";
  } else if (book.availableCopies <= 0) {
    actionLabel = "暂无可用馆藏";
    hint = "所有馆藏都在读者手中，可稍后再来查看";
  } else if (limitReached) {
    actionLabel = "已达借阅上限";
    hint = `每位读者最多同时借阅 ${LOAN_LIMIT} 本，请先归还一本`;
  }

  const handleAction = async () => {
    if (!book) return;
    if (needsLogin) {
      navigate(`/login?next=${encodeURIComponent(`/reader/book/${book.id}`)}`);
      return;
    }
    if (alreadyBorrowed) {
      navigate("/reader/loans");
      return;
    }
    if (!canBorrow || pending) return;
    setPending(true);
    const result = await borrowBook(book.id);
    setPending(false);
    if (result.ok) toast.success(result.message);
    else toast.error(result.message);
  };

  const actionButton = (
    <button
      type="button"
      onClick={handleAction}
      disabled={pending || (!needsLogin && !alreadyBorrowed && !canBorrow)}
      className={cn(
        "h-11 w-full rounded-[4px] text-[13px] font-medium transition-colors",
        canBorrow || needsLogin
          ? "bg-primary text-primary-foreground hover:bg-primary-deep"
          : alreadyBorrowed
            ? "border border-border bg-card text-ink-soft hover:bg-muted"
            : "cursor-not-allowed bg-secondary text-stone",
      )}
    >
      {pending ? "处理中…" : actionLabel}
    </button>
  );

  return (
    <div className="mx-auto max-w-[1120px] px-5 pt-5 pb-32 lg:px-8 lg:pt-7 lg:pb-20">
      <div className="flex items-center justify-between gap-4">
        <nav className="flex min-w-0 items-center gap-1.5 text-[11px] text-stone" aria-label="面包屑">
          <Link to="/reader" className="shrink-0 transition-colors hover:text-foreground">
            首页
          </Link>
          <ChevronRight className="size-3 shrink-0" />
          <Link to="/reader/search" className="shrink-0 transition-colors hover:text-foreground">
            馆藏目录
          </Link>
          <ChevronRight className="size-3 shrink-0" />
          <Link
            to={`/reader/search?cat=${encodeURIComponent(book.category)}`}
            className="shrink-0 transition-colors hover:text-foreground"
          >
            {book.category}
          </Link>
          <ChevronRight className="size-3 shrink-0" />
          <span className="truncate text-ink-soft">{book.title}</span>
        </nav>
        <Link
          to="/reader/search"
          className="hidden shrink-0 items-center gap-1 text-[11px] text-muted-foreground transition-colors hover:text-foreground sm:inline-flex"
        >
          返回馆藏目录
          <ArrowRight className="size-3" />
        </Link>
      </div>

      <div className="mt-7 grid gap-10 lg:mt-9 lg:grid-cols-[300px_1fr] lg:gap-14">
        <aside className="lg:sticky lg:top-[92px] lg:self-start">
          <div className="mx-auto w-[190px] sm:w-[220px] lg:mx-0 lg:w-full">
            <BookCover book={book} />
          </div>

          <div className="mt-4 border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <span className="text-[12px] font-medium text-ink-soft">馆藏状态</span>
              <BookStatusBadge book={book} />
            </div>
            <dl className="divide-y divide-border text-[11.5px]">
              <div className="flex items-center justify-between px-4 py-2.5">
                <dt className="text-stone">可借数量</dt>
                <dd className="tabular-nums text-ink-soft">
                  {book.availableCopies} / {book.totalCopies} 册
                </dd>
              </div>
              <div className="flex items-center justify-between px-4 py-2.5">
                <dt className="text-stone">分类</dt>
                <dd className="text-ink-soft">{book.category}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 px-4 py-2.5">
                <dt className="shrink-0 text-stone">ISBN</dt>
                <dd className="truncate font-mono text-[10.5px] text-ink-soft">{book.isbn}</dd>
              </div>
            </dl>
            <div className="hidden border-t border-border p-4 lg:block">
              {actionButton}
              <p className="mt-2 text-center text-[10px] leading-4 text-stone">{hint}</p>
            </div>
          </div>
        </aside>

        <article className="min-w-0">
          <p className="text-[11px] text-stone">
            {book.category} · {book.publisher}
          </p>
          <h1 className="mt-2 font-serif text-[28px] leading-[1.25] font-medium tracking-[0.01em] sm:text-[34px]">
            {book.title}
          </h1>
          <p className="mt-2 text-[13px] text-muted-foreground">{book.author}</p>

          <div className="mt-6 border-t border-border pt-6">
            <h2 className="text-[14px] font-medium text-ink-soft">内容简介</h2>
            <p className="mt-2 max-w-[640px] text-[13.5px] leading-7 text-ink-soft">
              {book.summary || "暂无简介，等待馆员补充。"}
            </p>
          </div>

          <div className="mt-8 max-w-[640px] border-l-2 border-seal bg-muted/45 px-4 py-3 text-[11.5px] leading-5 text-stone">
            借期自借出当日起 30 天。到期前可在「我的借阅」中在线归还，归还后馆藏立即恢复可借。
          </div>

          {related.length > 0 ? (
            <section className="mt-10 border-t border-border pt-6">
              <div className="flex items-end justify-between gap-3">
                <h2 className="text-[17px] font-medium tracking-tight">同类馆藏</h2>
                <Link
                  to={`/reader/search?cat=${encodeURIComponent(book.category)}`}
                  className="inline-flex items-center gap-1 text-[11px] text-muted-foreground transition-colors hover:text-foreground"
                >
                  浏览{book.category}
                  <ArrowRight className="size-3.5" />
                </Link>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-5">
                {related.map((item) => (
                  <BookCard key={item.id} book={item} />
                ))}
              </div>
            </section>
          ) : null}
        </article>
      </div>

      <div className="fixed inset-x-0 bottom-[calc(58px+env(safe-area-inset-bottom))] z-30 border-t border-border bg-card px-4 py-3 lg:hidden">
        <div className="mx-auto max-w-[520px]">
          {actionButton}
          <p className="mt-1 text-center text-[10px] leading-4 text-stone">{hint}</p>
        </div>
      </div>
    </div>
  );
}
