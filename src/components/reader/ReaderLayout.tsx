import { useEffect, useState, type FormEvent } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { BookMarked, Home, Search, UserRound } from "lucide-react";
import { Brand } from "@/src/components/Brand";
import { SiteFooter } from "@/src/components/SiteFooter";
import { loanDisplayStatus } from "@/src/lib/library";
import { usePageTitle } from "@/src/lib/usePageTitle";
import { useLibraryStore } from "@/src/store/library";
import { cn } from "@/lib/utils";

const mobileNav = [
  { to: "/reader", label: "首页", icon: Home, end: true },
  { to: "/reader/search", label: "馆藏目录", icon: Search, end: false },
  { to: "/reader/loans", label: "我的借阅", icon: BookMarked, end: false },
  { to: "/reader/me", label: "我的账户", icon: UserRound, end: false },
];

const desktopNav = [
  { to: "/reader", label: "首页", exact: true },
  { to: "/reader/search", label: "馆藏目录" },
  { to: "/reader/loans", label: "我的借阅" },
];

export function ReaderLayout() {
  const loans = useLibraryStore((state) => state.loans);
  const books = useLibraryStore((state) => state.books);
  const account = useLibraryStore((state) => state.account);
  const location = useLocation();
  const navigate = useNavigate();
  const [headerQuery, setHeaderQuery] = useState("");

  const isReader = account?.role === "reader";
  const isAdmin = account?.role === "admin";
  const overdueCount =
    isReader && account?.readerId
      ? loans.filter(
          (loan) => loan.readerId === account.readerId && loanDisplayStatus(loan) === "overdue",
        ).length
      : 0;

  useEffect(() => {
    if (location.pathname === "/reader/search") {
      const params = new URLSearchParams(location.search);
      setHeaderQuery(params.get("q") ?? "");
    }
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (isAdmin) navigate("/admin/books", { replace: true });
  }, [isAdmin, navigate]);

  const bookId = location.pathname.startsWith("/reader/book/")
    ? location.pathname.split("/")[3]
    : null;
  const currentBook = bookId ? books.find((book) => book.id === bookId) : null;
  const pageTitle =
    location.pathname === "/reader/search"
      ? "馆藏目录"
      : location.pathname === "/reader/loans"
        ? "我的借阅"
        : location.pathname === "/reader/me"
          ? "我的账户"
          : bookId
            ? currentBook
              ? `《${currentBook.title}》`
              : "图书详情"
            : "首页";
  usePageTitle(pageTitle);

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    const keyword = headerQuery.trim();
    navigate(keyword ? `/reader/search?q=${encodeURIComponent(keyword)}` : "/reader/search");
  };

  const isNavActive = (to: string, exact?: boolean) =>
    exact ? location.pathname === to : location.pathname.startsWith(to);

  if (isAdmin) return null;

  return (
    <div className="min-h-dvh bg-background">
      <div className="hidden bg-[#1b2b24] text-[#e9e4d7] lg:block">
        <div className="mx-auto flex h-8 max-w-[1180px] items-center justify-between px-8 text-[11px]">
          <div className="flex items-center gap-5">
            <span>开放时间 · 周一至周日 08:00–22:00</span>
            <span className="h-3 w-px bg-white/20" />
            <span className="text-white/65">借期 30 天 · 同时最多 5 本</span>
          </div>
          <div className="flex items-center gap-5 text-white/55">
            <span>馆藏检索 · 在线借阅</span>
            <span className="h-3 w-px bg-white/20" />
            <span>借阅与归还均在本站完成</span>
          </div>
        </div>
      </div>

      <header className="sticky top-0 z-40 hidden border-b border-border bg-background lg:block">
        <div className="mx-auto flex h-[68px] max-w-[1180px] items-center gap-9 px-8">
          <Brand />

          <nav className="flex h-full items-center gap-7 text-[13px]">
            {desktopNav.map((item) => {
              const active = isNavActive(item.to, item.exact);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={cn(
                    "relative flex h-full items-center gap-1.5 border-b-2 border-transparent transition-colors",
                    active
                      ? "border-primary text-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {item.label}
                  {item.to === "/reader/loans" && overdueCount > 0 ? (
                    <span className="size-1.5 rounded-full bg-danger" />
                  ) : null}
                </Link>
              );
            })}
            <Link
              to="/reader#rules"
              className="flex h-full items-center border-b-2 border-transparent text-muted-foreground transition-colors hover:text-foreground"
            >
              借阅规则
            </Link>
          </nav>

          <div className="ml-auto flex items-center gap-3">
            <form
              onSubmit={submitSearch}
              className={cn(
                "relative w-[248px]",
                location.pathname === "/reader/search" && "hidden",
              )}
            >
              <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-stone" />
              <input
                value={headerQuery}
                onChange={(event) => setHeaderQuery(event.target.value)}
                placeholder="书名 / 作者 / ISBN"
                aria-label="在馆藏中搜索"
                className="h-9 w-full rounded-[4px] border border-input bg-field pr-3 pl-9 text-[12.5px] text-foreground outline-none transition-[border-color,box-shadow] placeholder:text-stone focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/15"
              />
            </form>

            {account ? (
              <Link
                to="/reader/me"
                className="group flex items-center gap-2"
                aria-label="我的账户"
              >
                <span className="relative grid size-8 place-items-center rounded-[4px] bg-secondary text-[12px] font-medium text-ink-soft transition-colors group-hover:bg-cream">
                  {account.name.slice(0, 1)}
                  {overdueCount > 0 ? (
                    <span className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-danger ring-2 ring-background" />
                  ) : null}
                </span>
                <span className="max-w-[76px] truncate text-[12px] text-muted-foreground group-hover:text-foreground">
                  {account.name}
                </span>
              </Link>
            ) : (
              <Link
                to="/login"
                className="inline-flex h-9 items-center gap-1.5 rounded-[4px] border border-border bg-card px-3 text-[12px] text-ink-soft transition-colors hover:border-[#c9c2b2] hover:bg-muted"
              >
                <UserRound className="size-3.5" />
                登录
              </Link>
            )}
          </div>
        </div>
      </header>

      <header className="sticky top-0 z-40 border-b border-border bg-background lg:hidden">
        <div className="flex h-14 items-center justify-between gap-2 px-4">
          <Brand subtitle={null} />

          <div className="flex items-center gap-2.5">
            {account ? (
              <Link
                to="/reader/me"
                aria-label="我的账户"
                className="relative grid size-8 place-items-center rounded-[4px] bg-secondary text-[12px] font-medium text-ink-soft"
              >
                {account.name.slice(0, 1)}
                {overdueCount > 0 ? (
                  <span className="absolute -top-0.5 -right-0.5 size-1.5 rounded-full bg-danger ring-2 ring-background" />
                ) : null}
              </Link>
            ) : (
              <Link
                to="/login"
                className="inline-flex h-8 items-center rounded-[4px] border border-border bg-card px-3 text-[11px] text-ink-soft"
              >
                登录
              </Link>
            )}
          </div>
        </div>
      </header>

      <main>
        <Outlet />
      </main>

      <SiteFooter />

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card lg:hidden">
        <div className="mx-auto grid max-w-[560px] grid-cols-4 px-2 pt-1 pb-[max(env(safe-area-inset-bottom),6px)]">
          {mobileNav.map((item) => {
            const Icon = item.icon;
            const showDot = item.to === "/reader/loans" && overdueCount > 0;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    "relative flex flex-col items-center gap-1 rounded-[4px] py-1.5 text-[10.5px] transition-colors",
                    isActive ? "text-primary" : "text-stone hover:text-ink-soft",
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={cn(
                        "absolute top-0 h-[2px] w-7 bg-primary transition-opacity",
                        isActive ? "opacity-100" : "opacity-0",
                      )}
                    />
                    <span className="relative">
                      <Icon className="size-[19px]" strokeWidth={isActive ? 2 : 1.7} />
                      {showDot ? (
                        <span className="absolute -top-0.5 -right-1 size-1.5 rounded-full bg-danger ring-2 ring-card" />
                      ) : null}
                    </span>
                    <span className={cn("leading-none", isActive && "font-medium")}>
                      {item.label}
                    </span>
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
