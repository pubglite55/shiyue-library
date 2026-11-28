import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertTriangle, ArrowRight, ArrowUpRight, Search } from "lucide-react";
import { BookCard } from "@/src/components/reader/BookCard";
import { CATEGORIES, type Book, type BookCategory } from "@/src/types";
import { greeting, loanDisplayStatus, todayLabel } from "@/src/lib/library";
import { useLibraryStore } from "@/src/store/library";

const CATEGORY_COPY: Record<BookCategory, string> = {
  文学: "小说、散文与诗歌",
  计算机: "编程、系统与工程实践",
  历史: "史料、人物与文明脉络",
  艺术: "美术、设计与观看之道",
  科学: "自然、技术与世界规律",
  哲学: "思想、伦理与存在之问",
};

export function ReaderHome() {
  const books = useLibraryStore((state) => state.books);
  const loans = useLibraryStore((state) => state.loans);
  const account = useLibraryStore((state) => state.account);
  const navigate = useNavigate();
  const [keyword, setKeyword] = useState("");

  const isReader = account?.role === "reader" && Boolean(account.readerId);
  const myActive = isReader
    ? loans.filter(
        (loan) => loan.readerId === account.readerId && loan.status === "borrowed",
      )
    : [];
  const myOverdue = myActive.filter((loan) => loanDisplayStatus(loan) === "overdue");
  const activeBooks = books.filter((book) => book.active);
  const availableBooks = activeBooks.filter((book) => book.availableCopies > 0);
  const availableTotal = activeBooks.reduce((sum, book) => sum + book.availableCopies, 0);

  const picks: Book[] = [];
  for (const category of CATEGORIES) {
    const book = availableBooks.find((item) => item.category === category);
    if (book) picks.push(book);
  }
  for (const book of availableBooks) {
    if (picks.length >= 8) break;
    if (!picks.some((item) => item.id === book.id)) picks.push(book);
  }

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    const value = keyword.trim();
    navigate(value ? `/reader/search?q=${encodeURIComponent(value)}` : "/reader/search");
  };

  return (
    <div className="pb-14 lg:pb-20">
      <section className="border-b border-border bg-[#f7f4ec]">
        <div className="mx-auto grid max-w-[1180px] gap-10 px-5 py-10 lg:grid-cols-[1.25fr_0.75fr] lg:gap-16 lg:px-8 lg:py-14">
          <div>
            <p className="text-[11px] font-medium tracking-[0.12em] text-stone">馆藏检索</p>
            <h1 className="mt-2 text-[30px] leading-tight font-medium tracking-tight sm:text-[36px]">
              在馆藏中查找图书
            </h1>
            <p className="mt-3 max-w-lg text-[13px] leading-6 text-muted-foreground">
              按书名、作者或 ISBN 检索，也可沿分类浏览全部馆藏。当前在架{" "}
              {activeBooks.length} 种、可借 {availableTotal} 册。
            </p>

            <form onSubmit={submitSearch} className="mt-6 flex max-w-xl">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-stone" />
                <input
                  value={keyword}
                  onChange={(event) => setKeyword(event.target.value)}
                  placeholder="输入书名、作者或 ISBN"
                  aria-label="检索馆藏"
                  className="h-11 w-full rounded-l-[4px] rounded-r-none border border-r-0 border-input bg-field pr-3 pl-10 text-[13px] text-foreground outline-none transition-[border-color,box-shadow] placeholder:text-stone focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/15"
                />
              </div>
              <button
                type="submit"
                className="h-11 shrink-0 rounded-r-[4px] bg-primary px-5 text-[13px] font-medium text-primary-foreground transition-colors hover:bg-primary-deep"
              >
                检索
              </button>
            </form>

            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-[12px]">
              <Link
                to="/reader/search?only=1"
                className="inline-flex items-center gap-1 text-ink-soft transition-colors hover:text-primary"
              >
                只看可借
                <ArrowRight className="size-3" />
              </Link>
              <a
                href="#categories"
                className="inline-flex items-center gap-1 text-ink-soft transition-colors hover:text-primary"
              >
                分类索引
                <ArrowRight className="size-3" />
              </a>
              <a
                href="#rules"
                className="inline-flex items-center gap-1 text-ink-soft transition-colors hover:text-primary"
              >
                借阅规则
                <ArrowRight className="size-3" />
              </a>
            </div>

            <div className="mt-8 flex max-w-md divide-x divide-border border-t border-border pt-4 text-[12px]">
              <div className="pr-6">
                <p className="text-[19px] leading-none font-medium tabular-nums">
                  {activeBooks.length}
                  <span className="ml-1 text-[11px] font-normal text-stone">种</span>
                </p>
                <p className="mt-1.5 text-[11px] text-stone">馆藏图书</p>
              </div>
              <div className="px-6">
                <p className="text-[19px] leading-none font-medium tabular-nums">
                  {availableTotal}
                  <span className="ml-1 text-[11px] font-normal text-stone">册</span>
                </p>
                <p className="mt-1.5 text-[11px] text-stone">在架可借</p>
              </div>
              <div className="pl-6">
                <p className="text-[19px] leading-none font-medium tabular-nums">
                  {isReader ? myActive.length : 30}
                  <span className="ml-1 text-[11px] font-normal text-stone">
                    {isReader ? "本" : "天"}
                  </span>
                </p>
                <p className="mt-1.5 text-[11px] text-stone">
                  {isReader ? "我的在借" : "借阅期限"}
                </p>
              </div>
            </div>
          </div>

          <div className="border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border bg-ink px-5 py-3.5">
              <span className="text-[12px] font-medium text-[#efe9dc]">今日服务</span>
              <span className="text-[11px] text-white/60">{todayLabel()}</span>
            </div>
            <dl className="divide-y divide-border text-[12px]">
              <div className="flex items-center justify-between px-5 py-3">
                <dt className="text-stone">开放时间</dt>
                <dd className="text-ink-soft">周一至周日 08:00–22:00</dd>
              </div>
              <div className="flex items-center justify-between px-5 py-3">
                <dt className="text-stone">借阅期限</dt>
                <dd className="text-ink-soft">30 天</dd>
              </div>
              <div className="flex items-center justify-between px-5 py-3">
                <dt className="text-stone">同时借阅</dt>
                <dd className="text-ink-soft">最多 5 本</dd>
              </div>
              <div className="flex items-center justify-between px-5 py-3">
                <dt className="text-stone">逾期提醒</dt>
                <dd className="text-ink-soft">自动标记并置顶</dd>
              </div>
            </dl>

            <div className="border-t border-border bg-muted/40 px-5 py-4">
              {account ? (
                <div>
                  <p className="text-[12px] text-ink-soft">
                    {greeting()}，{account.name}
                  </p>
                  <p className="mt-1 text-[11.5px] text-stone">
                    在借 {myActive.length} 本
                    {myOverdue.length > 0 ? (
                      <span className="text-danger"> · 逾期 {myOverdue.length} 本</span>
                    ) : null}
                  </p>
                  <Link
                    to="/reader/loans"
                    className="mt-3 inline-flex items-center gap-1 text-[11.5px] font-medium text-primary transition-colors hover:text-primary-deep"
                  >
                    查看我的借阅
                    <ArrowRight className="size-3" />
                  </Link>
                </div>
              ) : (
                <div>
                  <p className="text-[12px] text-ink-soft">登录后即可在线借阅</p>
                  <div className="mt-3 flex items-center gap-3">
                    <Link
                      to="/login"
                      className="inline-flex h-8 items-center rounded-[4px] bg-primary px-3 text-[11.5px] font-medium text-primary-foreground transition-colors hover:bg-primary-deep"
                    >
                      登录
                    </Link>
                    <Link
                      to="/register"
                      className="text-[11.5px] text-muted-foreground transition-colors hover:text-foreground"
                    >
                      注册读者证
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {myOverdue.length > 0 ? (
        <div className="mx-auto mt-6 max-w-[1180px] px-5 lg:px-8">
          <Link
            to="/reader/loans?tab=overdue"
            className="flex items-center gap-3 border border-danger/25 bg-danger-soft px-4 py-3 text-danger transition-colors hover:bg-[#f3dcd5]"
          >
            <AlertTriangle className="size-4 shrink-0" strokeWidth={2} />
            <span className="flex-1 text-[12px] leading-relaxed">
              有 {myOverdue.length} 本图书已超过应还日期，请尽快归还。
            </span>
            <span className="inline-flex items-center gap-1 text-[11px]">
              去处理
              <ArrowRight className="size-3" />
            </span>
          </Link>
        </div>
      ) : null}

      <section className="border-y border-border bg-ink text-[#efe9dc]">
        <div className="mx-auto flex max-w-[1180px] flex-col gap-5 px-5 py-8 sm:flex-row sm:items-end sm:justify-between lg:px-8">
          <div>
            <p className="font-mono text-[9.5px] tracking-[0.18em] text-white/40 uppercase">
              馆藏专题 · 001
            </p>
            <h2 className="mt-1.5 text-[22px] font-medium tracking-tight">三种尺度</h2>
            <p className="mt-1.5 max-w-xl text-[11.5px] leading-6 text-white/50">
              一座城、一个朝代、一百三十八亿年。从文学、历史与科学三条路径进入馆藏。
            </p>
          </div>
          <Link
            to="/reader/story"
            className="inline-flex shrink-0 items-center gap-1.5 border-b border-white/40 pb-1 text-[11.5px] text-white/85 transition-colors hover:border-white hover:text-white"
          >
            进入专题
            <ArrowRight className="size-3.5" />
          </Link>
        </div>
      </section>

      <section className="mx-auto max-w-[1180px] px-5 py-10 lg:px-8 lg:py-14">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-3">
          <div>
            <h2 className="text-[20px] font-medium tracking-tight">可借馆藏</h2>
            <p className="mt-1 text-[11.5px] text-stone">从当前在架图书中选读</p>
          </div>
          <Link
            to="/reader/search"
            className="inline-flex items-center gap-1 text-[11.5px] text-muted-foreground transition-colors hover:text-foreground"
          >
            查看全部馆藏
            <ArrowRight className="size-3.5" />
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
          {picks.map((book) => (
            <BookCard key={book.id} book={book} />
          ))}
        </div>
      </section>

      <section id="categories" className="scroll-mt-[92px] border-y border-border bg-[#f7f4ec]">
        <div className="mx-auto max-w-[1180px] px-5 py-10 lg:px-8 lg:py-14">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-[20px] font-medium tracking-tight">分类索引</h2>
              <p className="mt-1 text-[11.5px] text-stone">按馆藏分类浏览</p>
            </div>
            <Link
              to="/reader/search"
              className="inline-flex items-center gap-1 text-[11.5px] text-muted-foreground transition-colors hover:text-foreground"
            >
              全部馆藏
              <ArrowRight className="size-3.5" />
            </Link>
          </div>

          <div className="mt-5 grid gap-x-12 md:grid-cols-2">
            {CATEGORIES.map((category) => {
              const count = activeBooks.filter((book) => book.category === category).length;
              return (
                <Link
                  key={category}
                  to={`/reader/search?cat=${encodeURIComponent(category)}`}
                  className="group flex items-center justify-between gap-6 border-b border-border py-4"
                >
                  <div className="min-w-0">
                    <h3 className="text-[14px] font-medium text-ink-soft transition-colors group-hover:text-primary">
                      {category}
                    </h3>
                    <p className="mt-0.5 truncate text-[11.5px] text-stone">
                      {CATEGORY_COPY[category]}
                    </p>
                  </div>
                  <span className="flex shrink-0 items-center gap-2 text-[11px] text-stone">
                    {count} 种
                    <ArrowUpRight className="size-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <section id="rules" className="mx-auto max-w-[1180px] scroll-mt-[92px] px-5 py-10 lg:px-8 lg:py-14">
        <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <div>
            <h2 className="text-[20px] font-medium tracking-tight">借阅规则</h2>
            <p className="mt-2 max-w-sm text-[12.5px] leading-6 text-muted-foreground">
              所有借阅与归还在本站完成，借阅记录随账号保存。逾期记录会保留在借阅历史中。
            </p>
            <div className="mt-5 text-[11.5px]">
              <Link to="/register" className="text-primary transition-colors hover:text-primary-deep">
                注册读者证
              </Link>
            </div>
          </div>

          <dl className="border-t border-border text-[12.5px]">
            {[
              ["借阅期限", "自借出当日起 30 天"],
              ["借阅上限", "每位读者同时最多 5 本"],
              ["逾期处理", "超过应还日期自动标记，并在借阅列表中置顶"],
              ["归还方式", "在「我的借阅」中在线归还，馆藏即刻恢复可借"],
              ["账号说明", "使用学号登录；读者可自行注册，账号问题由馆员处理"],
            ].map(([term, detail]) => (
              <div
                key={term}
                className="grid grid-cols-[86px_1fr] gap-4 border-b border-border py-3.5 sm:grid-cols-[110px_1fr]"
              >
                <dt className="text-stone">{term}</dt>
                <dd className="text-ink-soft">{detail}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    </div>
  );
}
