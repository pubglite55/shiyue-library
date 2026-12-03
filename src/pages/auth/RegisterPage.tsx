import { useRef, useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { AuthShell } from "@/src/components/auth/AuthShell";
import { postLoginPath } from "@/src/components/AuthGuards";
import { Field } from "@/src/components/Field";
import { usePageTitle } from "@/src/lib/usePageTitle";
import { btnPrimary, inputClass } from "@/src/lib/styles";
import { useLibraryStore } from "@/src/store/library";
import { cn } from "@/lib/utils";

export function RegisterPage() {
  const account = useLibraryStore((state) => state.account);
  const register = useLibraryStore((state) => state.register);
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "",
    studentId: "",
    phone: "",
    password: "",
    confirm: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const inFlight = useRef(false);
  usePageTitle("注册读者账号");

  if (account) return <Navigate to={postLoginPath(account.role)} replace />;

  const update = (key: keyof typeof form, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (inFlight.current) return;
    setError("");
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = "请填写姓名";
    if (!/^[A-Za-z0-9]{4,20}$/.test(form.studentId.trim())) {
      next.studentId = "学号需为 4-20 位字母或数字";
    }
    if (!/^[0-9]{6,20}$/.test(form.phone.trim())) next.phone = "请填写有效的联系电话";
    if (form.password.length < 8) next.password = "密码至少需要 8 个字符";
    if (form.confirm !== form.password) next.confirm = "两次输入的密码不一致";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    inFlight.current = true;
    setPending(true);
    try {
      const result = await register({
        name: form.name,
        studentId: form.studentId,
        phone: form.phone,
        password: form.password,
      });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      toast.success("注册成功，已使用学号登录。");
      navigate("/reader", { replace: true });
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  };

  return (
    <AuthShell
      eyebrow="读者注册"
      title="注册读者证"
      subtitle="注册后会创建读者档案并自动登录，可立即在线借阅。已有读者档案的，也可请馆员开通账号。"
      footer={
        <>
          已经有账号？
          <Link to="/login" className="ml-1 text-ink-soft underline underline-offset-4 hover:text-primary">
            去登录
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="姓名" htmlFor="reg-name" error={errors.name}>
            <input
              id="reg-name"
              value={form.name}
              onChange={(event) => update("name", event.target.value)}
              placeholder="请输入姓名"
              className={inputClass}
            />
          </Field>
          <Field label="学号" htmlFor="reg-student" error={errors.studentId}>
            <input
              id="reg-student"
              value={form.studentId}
              onChange={(event) => update("studentId", event.target.value)}
              placeholder="4–20 位字母或数字"
              className={inputClass}
            />
          </Field>
        </div>
        <Field label="联系电话" htmlFor="reg-phone" error={errors.phone}>
          <input
            id="reg-phone"
            value={form.phone}
            onChange={(event) => update("phone", event.target.value)}
            inputMode="tel"
            placeholder="用于馆员联系"
            className={inputClass}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="密码" htmlFor="reg-password" error={errors.password}>
            <input
              id="reg-password"
              type="password"
              value={form.password}
              onChange={(event) => update("password", event.target.value)}
              autoComplete="new-password"
              placeholder="至少 8 个字符"
              className={inputClass}
            />
          </Field>
          <Field label="确认密码" htmlFor="reg-confirm" error={errors.confirm}>
            <input
              id="reg-confirm"
              type="password"
              value={form.confirm}
              onChange={(event) => update("confirm", event.target.value)}
              autoComplete="new-password"
              placeholder="再输入一次"
              className={inputClass}
            />
          </Field>
        </div>

        {error ? (
          <p role="alert" className="rounded-[3px] bg-danger-soft px-3 py-2 text-sm leading-5 text-danger">
            {error}
          </p>
        ) : null}

        <button type="submit" disabled={pending} className={cn(btnPrimary, "h-11 w-full")}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : null}
          {pending ? "创建账号中…" : "注册并登录"}
        </button>
        <p className="text-center text-[10.5px] leading-5 text-stone">
          登录名即学号。忘记密码请联系馆员重置。
        </p>
      </form>
    </AuthShell>
  );
}
