import { useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeftRight,
  BarChart3,
  BookCopy,
  KeyRound,
  LogOut,
  Menu,
  RefreshCw,
  UserRound,
  Users,
} from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Brand } from "@/src/components/Brand";
import { ChangePasswordDialog } from "@/src/components/ChangePasswordDialog";
import { usePageTitle } from "@/src/lib/usePageTitle";
import { todayLabel } from "@/src/lib/library";
import { useLibraryStore } from "@/src/store/library";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const navItems = [
  { to: "/admin/books", label: "图书管理", icon: BookCopy },
  { to: "/admin/loans", label: "借阅管理", icon: ArrowLeftRight },
  { to: "/admin/readers", label: "读者管理", icon: Users },
  { to: "/admin/stats", label: "统计分析", icon: BarChart3 },
];

const pageTitles: Record<string, string> = {
  "/admin/books": "图书管理",
  "/admin/loans": "借阅管理",
  "/admin/readers": "读者管理",
  "/admin/stats": "统计分析",
};

function SidebarContent({
  onNavigate,
  onRefresh,
  onOpenPassword,
  onLogout,
}: {
  onNavigate?: () => void;
  onRefresh: () => void;
  onOpenPassword: () => void;
  onLogout: () => void;
}) {
  const account = useLibraryStore((state) => state.account);

  return (
    <div className="flex h-full flex-col bg-[#18241e] text-[#e9e4d7]">
      <div className="border-b border-white/10 px-5 py-5">
        <Brand to="/admin/books" tone="dark" subtitle="馆务台" onClick={onNavigate} />
      </div>

      <p className="px-5 pt-5 pb-2 text-[9.5px] tracking-[0.14em] text-white/35">馆藏与运营</p>
      <nav className="flex-1 space-y-0.5 px-3">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onNavigate}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-2.5 rounded-[4px] px-3 py-2.5 text-[12.5px] transition-colors",
                  isActive
                    ? "bg-white/[0.09] font-medium text-white"
                    : "text-white/60 hover:bg-white/[0.04] hover:text-white/90",
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={cn("size-4", isActive ? "text-[#d9b183]" : "text-white/40")}
                    strokeWidth={isActive ? 2 : 1.8}
                  />
                  {item.label}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="m-3 border-t border-white/10 pt-3">
        <div className="px-2">
          <p className="text-[9.5px] tracking-[0.14em] text-white/35">馆员账号</p>
          <p className="mt-1 truncate text-[12px] text-white/90">{account?.name ?? "馆员"}</p>
          <p className="mt-0.5 text-[10px] text-white/45">登录名 {account?.username ?? "admin"}</p>
        </div>
        <div className="mt-2 space-y-0.5">
          <button
            type="button"
            onClick={onRefresh}
            className="flex h-8 w-full items-center gap-2 rounded-[3px] px-2 text-[11.5px] text-white/60 transition-colors hover:bg-white/[0.06] hover:text-white"
          >
            <RefreshCw className="size-3.5" />
            刷新数据
          </button>
          <button
            type="button"
            onClick={onOpenPassword}
            className="flex h-8 w-full items-center gap-2 rounded-[3px] px-2 text-[11.5px] text-white/60 transition-colors hover:bg-white/[0.06] hover:text-white"
          >
            <KeyRound className="size-3.5" />
            修改密码
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="flex h-8 w-full items-center gap-2 rounded-[3px] px-2 text-[11.5px] text-[#e0a194] transition-colors hover:bg-white/[0.06] hover:text-[#f0c3b9]"
          >
            <LogOut className="size-3.5" />
            退出登录
          </button>
        </div>
      </div>

    </div>
  );
}

export function AdminLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const account = useLibraryStore((state) => state.account);
  const refresh = useLibraryStore((state) => state.refresh);
  const logout = useLibraryStore((state) => state.logout);
  const pageTitle = pageTitles[location.pathname] ?? "馆务台";
  usePageTitle(pageTitle);

  const handleRefresh = async () => {
    await refresh();
    toast.success("数据已刷新。");
  };

  const handleLogout = async () => {
    await logout();
    toast.success("已退出登录。");
    navigate("/reader", { replace: true });
  };

  return (
    <div className="min-h-dvh bg-background lg:pl-[248px]">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] lg:block">
        <SidebarContent
          onRefresh={() => void handleRefresh()}
          onOpenPassword={() => setPasswordOpen(true)}
          onLogout={() => void handleLogout()}
        />
      </aside>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" className="w-[272px] border-r border-black/20 bg-[#18241e] p-0 text-[#e9e4d7]">
          <SheetTitle className="sr-only">馆务导航</SheetTitle>
          <SheetDescription className="sr-only">后台管理端导航菜单</SheetDescription>
          <SidebarContent
            onNavigate={() => setMenuOpen(false)}
            onRefresh={() => {
              setMenuOpen(false);
              void handleRefresh();
            }}
            onOpenPassword={() => {
              setMenuOpen(false);
              setPasswordOpen(true);
            }}
            onLogout={() => {
              setMenuOpen(false);
              void handleLogout();
            }}
          />
        </SheetContent>
      </Sheet>

      <header className="sticky top-0 z-30 border-b border-border bg-background">
        <div className="flex h-14 items-center justify-between gap-3 px-4 sm:px-8">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              aria-label="打开导航菜单"
              onClick={() => setMenuOpen(true)}
              className="grid size-8 place-items-center rounded-[4px] border border-border bg-card text-ink-soft lg:hidden"
            >
              <Menu className="size-4" />
            </button>
            <span className="hidden text-[10.5px] tracking-[0.08em] text-stone sm:inline">馆务台</span>
            <span className="hidden h-3 w-px bg-border sm:inline-block" />
            <span className="text-[13px] font-medium text-ink-soft">{pageTitle}</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-[11px] text-stone md:block">{todayLabel()}</span>
            <button
              type="button"
              aria-label="刷新数据"
              onClick={() => void handleRefresh()}
              className="grid size-8 place-items-center rounded-[4px] border border-border bg-card text-stone transition-colors hover:text-foreground"
            >
              <RefreshCw className="size-3.5" />
            </button>
            {account ? (
              <span className="hidden items-center gap-1.5 text-[11.5px] text-stone sm:flex">
                <UserRound className="size-3.5" />
                {account.name}
              </span>
            ) : null}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1240px] px-4 py-6 sm:px-8 sm:py-8">
        <div key={location.pathname} className="animate-rise">
          <Outlet />
        </div>
      </main>

      <ChangePasswordDialog open={passwordOpen} onOpenChange={setPasswordOpen} />
    </div>
  );
}
