import type { ReactNode } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { BookOpen, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { btnOutline, btnPrimary, overlineClass } from "@/src/lib/styles";
import { useLibraryStore } from "@/src/store/library";
import { cn } from "@/lib/utils";

function nextPath(pathname: string, search: string) {
  const target = `${pathname}${search}`;
  return target.startsWith("/") && !target.startsWith("//") ? target : "/reader";
}

function AccessDenied() {
  const account = useLibraryStore((state) => state.account);
  const logout = useLibraryStore((state) => state.logout);
  const navigate = useNavigate();

  const signOut = async () => {
    await logout();
    toast.success("已退出当前账号。");
    navigate("/login", { replace: true });
  };

  return (
    <div className="grid min-h-dvh place-items-center bg-background px-5">
      <div className="w-full max-w-md rounded-[6px] border border-border bg-card p-8 text-center">
        <div className="mx-auto grid size-12 place-items-center rounded-[4px] bg-danger-soft text-danger">
          <ShieldAlert className="size-5" />
        </div>
        <p className={cn(overlineClass, "mt-4")}>馆务台 · 访问受限</p>
        <h1 className="mt-2 text-[22px] leading-tight font-medium">需要馆员账号</h1>
        <p className="mt-3 text-[12px] leading-6 text-muted-foreground">
          当前登录的是读者「{account?.name ?? "读者"}」，馆务台仅限馆员账号使用。如需馆务管理，请退出后使用馆员账号登录。
        </p>
        <div className="mt-6 flex flex-col gap-2">
          <button type="button" onClick={signOut} className={cn(btnPrimary, "h-10 w-full")}>
            退出当前账号
          </button>
          <Link to="/reader" className={cn(btnOutline, "h-10 w-full")}>
            <BookOpen className="size-4" />
            返回馆藏目录
          </Link>
        </div>
      </div>
    </div>
  );
}

export function RequireReader({ children }: { children: ReactNode }) {
  const account = useLibraryStore((state) => state.account);
  const location = useLocation();
  if (!account) {
    return (
      <Navigate
        to={`/login?next=${encodeURIComponent(nextPath(location.pathname, location.search))}`}
        replace
      />
    );
  }
  if (account.role !== "reader") return <Navigate to="/admin/books" replace />;
  return <>{children}</>;
}

export function RequireAdmin({ children }: { children: ReactNode }) {
  const account = useLibraryStore((state) => state.account);
  const location = useLocation();
  if (!account) {
    return (
      <Navigate
        to={`/login?next=${encodeURIComponent(nextPath(location.pathname, location.search))}`}
        replace
      />
    );
  }
  if (account.role !== "admin") return <AccessDenied />;
  return <>{children}</>;
}
