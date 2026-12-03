import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertTriangle, ArrowRight, ArrowUpRight, CalendarDays, Search } from "lucide-react";
import { BookCover } from "@/src/components/BookCover";
import { BookCard } from "@/src/components/reader/BookCard";
import { CATEGORIES } from "@/src/types";
import { DUE_SOON_DAYS, LOAN_LIMIT, LOAN_PERIOD_DAYS, daysUntilDue, dueSoonLoans, loanDisplayStatus, readerActiveLoans } from "@/src/lib/library";
import { useLibraryStore } from "@/src/store/library";

const sectionWidth = "mx-auto max-w-[1180px] px-5 sm:px-8";
const textLink = "inline-flex min-h-11 items-center gap-2 text-sm font-medium underline-offset-4 hover:underline";

export function ReaderHome() {
  const books = useLibraryStore((state) => state.books);
  const loans = useLibraryStore((state) => state.loans);
  const account = useLibraryStore((state) => state.account);
  const navigate = useNavigate();
  const [keyword, setKeyword] = useState("");

  const readerId = account?.role === "reader" ? account.readerId : null;
  const activeLoans = readerId ? readerActiveLoans(loans, readerId) : [];
  const overdueCount = activeLoans.filter((loan) => loanDisplayStatus(loan) === "overdue").length;
  const dueSoon = readerId ? dueSoonLoans(loans, readerId) : [];
  const nextDue = dueSoon[0];
  const nextDueBook = nextDue ? books.find((book) => book.id === nextDue.bookId) : undefined;
  const catalog = books.filter((book) => book.active);
  const available = catalog.filter((book) => book.availableCopies > 0);
  const featured = available.find((book) => book.isbn === "9787020090006") ?? available[0];
  const shelf = featured ? available.filter((book) => book.id !== featured.id).slice(0, 4) : [];

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = keyword.trim();
    navigate(query ? `/reader/search?q=${encodeURIComponent(query)}` : "/reader/search");
  }

  return (
    <div className="bg-background">
      <section className="border-b border-border bg-card" aria-labelledby="catalog-heading">
        <div className={`${sectionWidth} grid gap-8 py-8 sm:py-12 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:gap-16 lg:py-16`}>
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-xs font-medium text-primary"><span aria-hidden="true" className="h-px w-6 bg-seal" />读者服务</p>
            <h1 id="catalog-heading" className="mt-3 font-serif text-4xl leading-[1.15] font-semibold tracking-tight sm:text-6xl">馆藏检索</h1>
            <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">按书名、作者或 ISBN 查找馆藏。</p>
            <form className="mt-6 flex max-w-xl" onSubmit={submitSearch} role="search" aria-label="首页馆藏检索">
              <div className="relative min-w-0 flex-1">
                <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-stone" />
                <input type="search" aria-label="检索馆藏" placeholder="书名、作者或 ISBN" value={keyword} onChange={(event) => setKeyword(event.target.value)} className="h-12 w-full rounded-l-md border border-input bg-field pr-3 pl-10 text-base outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary" />
              </div>
              <button className="h-12 shrink-0 rounded-r-md bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary-deep" type="submit">检索</button>
            </form>
            <nav aria-label="馆藏快捷入口" className="mt-2 flex flex-wrap gap-x-5 text-primary">
              <Link className={textLink} to="/reader/search?only=1">只看可借<ArrowRight aria-hidden="true" className="size-3.5" /></Link>
              <a className={textLink} href="#categories">分类浏览</a>
              <a className={textLink} href="#rules">借阅规则</a>
            </nav>
            <p className="mt-4 border-t border-border pt-4 text-sm text-muted-foreground tabular-nums">馆藏 {catalog.length} 种 <span aria-hidden="true" className="px-1">·</span> 可借 {available.reduce((sum, book) => sum + book.availableCopies, 0)} 册</p>
          </div>

          {featured && (
            <Link to={`/reader/book/${featured.id}`} className="group grid min-w-0 grid-cols-[6rem_minmax(0,1fr)] items-center gap-5 border border-border bg-background p-4 hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary sm:grid-cols-[8rem_minmax(0,1fr)] sm:p-6 lg:grid-cols-[10rem_minmax(0,1fr)] lg:gap-7">
              <BookCover book={featured} />
              <div className="min-w-0">
                <p className="text-xs font-medium text-primary">在架选读 <span aria-hidden="true">/</span> {featured.category}</p>
                <h2 className="mt-2 font-serif text-2xl leading-tight font-semibold wrap-break-word group-hover:underline lg:text-3xl">{featured.title}</h2>
                <p className="mt-2 text-sm text-muted-foreground">{featured.author}</p>
                <span className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-primary">可借 {featured.availableCopies} 册 <ArrowUpRight aria-hidden="true" className="size-4" /></span>
              </div>
            </Link>
          )}
        </div>
      </section>

      <div className={`${sectionWidth} flex flex-wrap items-center justify-between gap-x-5 border-b border-border py-3 text-sm`}>
        {readerId ? <p className="text-muted-foreground">我的在借 <strong className="text-foreground tabular-nums">{activeLoans.length}</strong> / {LOAN_LIMIT} 本</p> : <p className="text-muted-foreground">登录后即可在线借阅</p>}
        <div className="flex flex-wrap items-center gap-x-5">
          {readerId ? (
            <>
              {overdueCount > 0 && <Link to="/reader/loans?tab=overdue" className={`${textLink} text-danger`}><AlertTriangle aria-hidden="true" className="size-4" />{overdueCount} 本逾期</Link>}
              <Link to="/reader/loans" className={`${textLink} text-primary`}>我的借阅 <ArrowRight aria-hidden="true" className="size-4" /></Link>
            </>
          ) : <><Link to="/login" className={textLink}>登录</Link><Link to="/register" className={`${textLink} text-primary`}>注册读者证</Link></>}
        </div>
      </div>

      {dueSoon.length > 0 && (
        <div className="border-b border-ochre/25 bg-ochre-soft/60">
          <div className={`${sectionWidth} flex min-h-12 flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm`}>
            <CalendarDays aria-hidden="true" className="size-4 shrink-0 text-ochre" />
            <p className="min-w-0 flex-1"><strong>{dueSoon.length}</strong> 本图书将在 {DUE_SOON_DAYS} 天内到期{nextDueBook ? <span className="text-muted-foreground">，最近《{nextDueBook.title}》{daysUntilDue(nextDue)} 天后应还</span> : null}</p>
            <Link to="/reader/loans" className="inline-flex min-h-11 items-center gap-1 font-medium text-ink-soft hover:text-primary">查看借阅<ArrowRight aria-hidden="true" className="size-3.5" /></Link>
          </div>
        </div>
      )}

      <section className={`${sectionWidth} py-8 sm:py-12`} aria-labelledby="shelf-heading">
        <div className="flex items-center justify-between gap-4">
          <h2 id="shelf-heading" className="font-serif text-2xl font-semibold">{shelf.length ? "更多可借馆藏" : "可借馆藏"}</h2>
          <Link to="/reader/search?only=1" className={`${textLink} shrink-0 text-primary`}>查看可借图书 <ArrowRight aria-hidden="true" className="size-4" /></Link>
        </div>
        {shelf.length > 0 ? <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-4 sm:gap-x-6">{shelf.map((book) => <BookCard key={book.id} book={book} />)}</div> : <p className="mt-2 text-sm text-muted-foreground">{featured ? "当前仅有上方这本图书可借。" : "当前没有可借图书，你仍可浏览全部馆藏。"}</p>}
      </section>

      <section id="categories" className={`${sectionWidth} scroll-mt-24 pb-10`} aria-labelledby="category-heading">
        <h2 id="category-heading" className="font-serif text-2xl font-semibold">分类目录</h2>
        <ul className="mt-4 grid grid-cols-2 border-y border-border sm:grid-cols-3 lg:grid-cols-6">
          {CATEGORIES.map((category) => <li key={category}><Link to={`/reader/search?cat=${encodeURIComponent(category)}`} className="flex min-h-12 items-center justify-between gap-2 px-3 py-3 text-sm hover:bg-secondary/60"><span className="font-medium">{category}</span><span className="text-muted-foreground tabular-nums">{catalog.filter((book) => book.category === category).length} 种</span></Link></li>)}
        </ul>
      </section>

      <section className="border-y border-border bg-ink text-[#efe9dc]" aria-labelledby="story-heading">
        <div className={`${sectionWidth} flex flex-wrap items-end justify-between gap-4 py-8`}>
          <div><p className="text-xs text-white/75">馆藏专题 · 001</p><h2 id="story-heading" className="mt-1 font-serif text-2xl font-semibold">三种尺度</h2><p className="mt-1 text-sm text-white/75">一座城、一个朝代、一百三十八亿年。</p></div>
          <Link to="/reader/story" className={textLink}>进入专题 <ArrowUpRight aria-hidden="true" className="size-4" /></Link>
        </div>
      </section>

      <section id="rules" className={`${sectionWidth} scroll-mt-24 py-9 sm:py-12`} aria-labelledby="rules-heading">
        <h2 id="rules-heading" className="font-serif text-2xl font-semibold">借阅规则</h2>
        <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-3">
          {[
            ["借阅期限", `自借出当日起 ${LOAN_PERIOD_DAYS} 天`],
            ["借阅上限", `每位读者同时最多 ${LOAN_LIMIT} 本`],
            ["在线归还", "在「我的借阅」中归还；超期未还的图书会标记为逾期。"],
          ].map(([term, detail]) => (
            <div className="border-t border-border pt-3" key={term}>
              <dt className="font-semibold">{term}</dt>
              <dd className="mt-1 leading-6 text-muted-foreground">{detail}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
