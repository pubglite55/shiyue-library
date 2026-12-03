import type { ReactNode } from "react";
import { Link, Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import type { Account } from "@/src/types";
import { BookOpen, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { btnOutline, btnPrimary, overlineClass } from "@/src/lib/styles";
import { useLibraryStore } from "@/src/store/library";
import { cn } from "@/lib/utils";

export const ADMIN_HOME = "/admin/books";
export const READER_HOME = "/reader";

const adminPaths = /^\/admin(?:\/(?:books|loans|readers|stats))?\/?$/;
const readerPaths = /^\/reader(?:\/(?:search|story|loans|me|report|book\/[\w-]+))?\/?$/;

export function postLoginPath(role: Account["role"], next: string | null = null): string {
  const fallback = role === "admin" ? ADMIN_HOME : READER_HOME;
  if (!next || /[\\\s]/.test(next)) return fallback;
  const pathname = next.split(/[?#]/, 1)[0];
  return (role === "admin" ? adminPaths : readerPaths).test(pathname) ? next : fallback;
}

export function loginPath(next: string): string {
  return `/login?next=${encodeURIComponent(next)}`;
}

export function ReaderSurface() {
  const role = useLibraryStore((state) => state.account?.role);
  return role === "admin" ? <Navigate to={ADMIN_HOME} replace /> : <Outlet />;
}

function SignInRequired() {
  const { pathname, search, hash } = useLocation();
  return <Navigate to={loginPath(`${pathname}${search}${hash}`)} replace />;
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

export function RequireReader() {
  const role = useLibraryStore((state) => state.account?.role);
  if (!role) return <SignInRequired />;
  return role === "reader" ? <Outlet /> : <Navigate to={ADMIN_HOME} replace />;
}

export function RequireAdmin({ children }: { children: ReactNode }) {
  const role = useLibraryStore((state) => state.account?.role);
  if (!role) return <SignInRequired />;
  return role === "admin" ? <>{children}</> : <AccessDenied />;
}
