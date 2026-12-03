import { useRef, useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { AuthShell } from "@/src/components/auth/AuthShell";
import { postLoginPath } from "@/src/components/AuthGuards";
import { Field } from "@/src/components/Field";
import { usePageTitle } from "@/src/lib/usePageTitle";
import { btnPrimary, inputClass } from "@/src/lib/styles";
import { useLibraryStore } from "@/src/store/library";
import { cn } from "@/lib/utils";

export function LoginPage() {
  const account = useLibraryStore((state) => state.account);
  const login = useLibraryStore((state) => state.login);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const inFlight = useRef(false);
  usePageTitle("登录");

  const rawNext = params.get("next") ?? "";
  const next = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "";

  if (account) {
    return <Navigate to={postLoginPath(account.role, next)} replace />;
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true;
    setError("");
    setPending(true);
    try {
      const result = await login(username, password);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      const current = useLibraryStore.getState().account;
      if (!current) {
        setError("登录状态异常，请重试。");
        return;
      }
      toast.success(`欢迎回来，${current.name}。`);
      navigate(postLoginPath(current.role, next), { replace: true });
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  };

  return (
    <AuthShell
      eyebrow="账号登录"
      title="登录图书馆账号"
      subtitle="使用学号或馆员用户名登录，系统会按账号进入读者端或馆务台。"
      footer={
        <>
          还没有账号？
          <Link to="/register" className="ml-1 text-ink-soft underline underline-offset-4 hover:text-primary">
            注册读者证
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="登录名 / 学号" htmlFor="login-username">
          <input
            id="login-username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            autoComplete="username"
            placeholder="请输入登录名或学号"
            className={inputClass}
          />
        </Field>
        <Field label="密码" htmlFor="login-password">
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              placeholder="请输入密码"
              className={cn(inputClass, "pr-10")}
            />
            <button
              type="button"
              aria-label={showPassword ? "隐藏密码" : "显示密码"}
              onClick={() => setShowPassword((value) => !value)}
              className="absolute top-1/2 right-2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-stone hover:bg-secondary hover:text-foreground"
            >
              {showPassword ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
            </button>
          </div>
        </Field>

        {error ? (
          <p role="alert" className="rounded-[3px] bg-danger-soft px-3 py-2 text-sm leading-5 text-danger">
            {error}
          </p>
        ) : null}

        <button type="submit" disabled={pending} className={cn(btnPrimary, "h-11 w-full")}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : null}
          {pending ? "登录中…" : "登录"}
        </button>
        <p className="text-center text-[10.5px] leading-5 text-stone">
          忘记密码请联系馆员重置。
        </p>
      </form>
    </AuthShell>
  );
}
