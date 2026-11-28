import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field } from "@/src/components/Field";
import { btnOutline, btnPrimary, inputClass } from "@/src/lib/styles";
import { useLibraryStore } from "@/src/store/library";

export function ReaderFormDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const addReader = useLibraryStore((state) => state.addReader);
  const [form, setForm] = useState({ name: "", studentId: "", phone: "", password: "" });
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (open) {
      setForm({ name: "", studentId: "", phone: "", password: "" });
      setConfirm("");
      setErrors({});
      setPending(false);
    }
  }, [open]);

  const update = (key: keyof typeof form, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const submit = async () => {
    if (pending) return;
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = "请填写读者姓名";
    if (!/^[A-Za-z0-9]{4,20}$/.test(form.studentId.trim())) {
      next.studentId = "学号需为 4-20 位字母或数字";
    }
    if (!/^[0-9]{6,20}$/.test(form.phone.trim())) next.phone = "请填写有效的联系电话";
    if (form.password.length < 8) next.password = "初始密码至少 8 个字符";
    if (confirm !== form.password) next.confirm = "两次输入的密码不一致";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setPending(true);
    const result = await addReader({
      name: form.name,
      studentId: form.studentId,
      phone: form.phone,
      password: form.password,
    });
    setPending(false);
    if (result.ok) {
      toast.success(`${result.message} 登录名：${form.studentId.trim().toLowerCase()}`);
      onOpenChange(false);
    } else {
      toast.error(result.message);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-xl border-border bg-popover sm:max-w-[460px]">
        <DialogHeader className="text-left">
          <DialogTitle className="text-lg font-medium">新增读者与账号</DialogTitle>
          <DialogDescription>
            会同时创建读者档案和登录账号；登录名即学号，读者可用初始密码登录后自行修改。
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <Field label="姓名" htmlFor="reader-name" error={errors.name}>
              <input
                id="reader-name"
                value={form.name}
                onChange={(event) => update("name", event.target.value)}
                placeholder="例如：林小满"
                className={inputClass}
              />
            </Field>
            <Field label="学号" htmlFor="reader-student-id" error={errors.studentId}>
              <input
                id="reader-student-id"
                value={form.studentId}
                onChange={(event) => update("studentId", event.target.value)}
                placeholder="同时作为登录名"
                className={inputClass}
              />
            </Field>
          </div>
          <Field label="联系电话" htmlFor="reader-phone" error={errors.phone}>
            <input
              id="reader-phone"
              value={form.phone}
              onChange={(event) => update("phone", event.target.value)}
              placeholder="6-20 位数字"
              inputMode="tel"
              className={inputClass}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="初始密码" htmlFor="reader-password" error={errors.password}>
              <input
                id="reader-password"
                type="password"
                value={form.password}
                onChange={(event) => update("password", event.target.value)}
                placeholder="至少 8 个字符"
                autoComplete="new-password"
                className={inputClass}
              />
            </Field>
            <Field label="确认密码" htmlFor="reader-confirm" error={errors.confirm}>
              <input
                id="reader-confirm"
                type="password"
                value={confirm}
                onChange={(event) => {
                  setConfirm(event.target.value);
                  setErrors((current) => {
                    if (!current.confirm) return current;
                    const copy = { ...current };
                    delete copy.confirm;
                    return copy;
                  });
                }}
                placeholder="再输入一次"
                autoComplete="new-password"
                className={inputClass}
              />
            </Field>
          </div>
        </div>
        <DialogFooter>
          <button type="button" className={btnOutline} onClick={() => onOpenChange(false)} disabled={pending}>
            取消
          </button>
          <button type="button" className={btnPrimary} onClick={() => void submit()} disabled={pending}>
            {pending ? "创建中…" : "创建读者与账号"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
