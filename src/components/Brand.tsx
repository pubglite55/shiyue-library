import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

export function SealMark({
  className,
  label = "拾",
}: {
  className?: string;
  label?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-grid shrink-0 place-items-center rounded-[3px] bg-seal font-serif leading-none text-[#f8f2e6]",
        className,
      )}
    >
      {label}
    </span>
  );
}

export function Brand({
  to = "/reader",
  subtitle = "线上借阅服务",
  tone = "light",
  onClick,
  className,
}: {
  to?: string;
  subtitle?: string | null;
  tone?: "light" | "dark";
  onClick?: () => void;
  className?: string;
}) {
  return (
    <Link to={to} onClick={onClick} className={cn("flex items-center gap-2.5", className)}>
      <SealMark className="size-9 text-[15px]" />
      <span>
        <span
          className={cn(
            "block font-serif text-[16px] leading-tight font-medium tracking-[0.02em]",
            tone === "dark" ? "text-[#f3efe2]" : "text-foreground",
          )}
        >
          拾页图书馆
        </span>
        {subtitle ? (
          <span
            className={cn(
              "mt-0.5 block text-[9.5px] tracking-[0.08em]",
              tone === "dark" ? "text-white/45" : "text-stone",
            )}
          >
            {subtitle}
          </span>
        ) : null}
      </span>
    </Link>
  );
}
