import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center px-6 py-14 text-center", className)}>
      <div className="grid size-12 place-items-center rounded-[4px] border border-border bg-muted/70 text-stone">
        <Icon className="size-5" strokeWidth={1.6} />
      </div>
      <p className="mt-4 text-[15px] font-medium text-foreground">{title}</p>
      {description ? (
        <p className="mt-1.5 max-w-xs text-[12.5px] leading-relaxed text-muted-foreground">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
