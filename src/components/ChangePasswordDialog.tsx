import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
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

export function ChangePasswordDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const changePassword = useLibraryStore((state) => state.changePassword);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (open) {
      setCurrent("");
      setNext("");
      setConfirm("");
      setError("");
      setPending(false);
    }
  }, [open]);

  const submit = async () => {
    setError("");
    if (next.length < 8) {
      setError("新密码至少需要 8 个字符。");
      return;
    }
    if (next !== confirm) {
      setError("两次输入的新密码不一致。");
      return;
    }
    setPending(true);
    const result = await changePassword(current, next);
    setPending(false);
    if (result.ok) {
      toast.success(result.message);
      onOpenChange(false);
    } else {
      setError(result.message);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-[6px] border-border bg-popover sm:max-w-[420px]">
        <DialogHeader className="text-left">
          <DialogTitle className="text-lg font-medium">修改密码</DialogTitle>
          <DialogDescription>
            修改后，其他设备上的登录会话会失效，需要用新密码重新登录。
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3.5">
          <Field label="当前密码" htmlFor="pwd-current">
            <input
              id="pwd-current"
              type="password"
              value={current}
              onChange={(event) => setCurrent(event.target.value)}
              autoComplete="current-password"
              className={inputClass}
            />
          </Field>
          <Field label="新密码" htmlFor="pwd-new">
            <input
              id="pwd-new"
              type="password"
              value={next}
              onChange={(event) => setNext(event.target.value)}
              autoComplete="new-password"
              placeholder="至少 8 个字符"
              className={inputClass}
            />
          </Field>
          <Field label="确认新密码" htmlFor="pwd-confirm">
            <input
              id="pwd-confirm"
              type="password"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              autoComplete="new-password"
              className={inputClass}
            />
          </Field>
          {error ? (
            <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-xs text-danger">
              {error}
            </p>
          ) : null}
        </div>
        <DialogFooter>
          <button type="button" className={btnOutline} onClick={() => onOpenChange(false)}>
            取消
          </button>
          <button type="button" className={btnPrimary} onClick={submit} disabled={pending}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : null}
            {pending ? "保存中…" : "保存新密码"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
