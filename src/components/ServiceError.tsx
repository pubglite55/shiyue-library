import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { btnPrimary, overlineClass } from "@/src/lib/styles";
import { cn } from "@/lib/utils";

export function ServiceError({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  useEffect(() => {
    const retryWhenOnline = () => onRetry();
    window.addEventListener("online", retryWhenOnline);
    return () => window.removeEventListener("online", retryWhenOnline);
  }, [onRetry]);

  return (
    <div className="grid min-h-dvh place-items-center bg-background px-5">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center">
        <div className="mx-auto grid size-14 place-items-center rounded-full bg-danger-soft text-danger">
          <AlertTriangle className="size-6" />
        </div>
        <p className={cn(overlineClass, "mt-5")}>连接失败</p>
        <h1 className="mt-2 text-[22px] leading-tight font-medium">暂时连不上图书馆服务</h1>
        <p className="mt-3 text-[12px] leading-6 text-muted-foreground">{message}</p>
        <button type="button" onClick={onRetry} className={cn(btnPrimary, "mt-6 h-10 w-full")}>
          <RotateCcw className="size-4" />
          重新连接
        </button>
        <p className="mt-4 text-[10px] text-stone">
          账号与借阅记录保存在图书馆系统，网络恢复后会自动重试。
        </p>
      </div>
    </div>
  );
}
