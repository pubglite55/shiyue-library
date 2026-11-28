import { cn } from "@/lib/utils";

export const inputClass =
  "h-9 w-full rounded-[4px] border border-input bg-field px-3 text-sm text-foreground outline-none transition-[border-color,box-shadow] placeholder:text-stone focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/15 disabled:cursor-not-allowed disabled:opacity-50";

export const textareaClass =
  "min-h-20 w-full resize-y rounded-[4px] border border-input bg-field px-3 py-2 text-sm leading-relaxed text-foreground outline-none transition-[border-color,box-shadow] placeholder:text-stone focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/15 disabled:cursor-not-allowed disabled:opacity-50";

export const selectClass =
  "h-9 w-full appearance-none rounded-[4px] border border-input bg-field bg-[url('data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2212%22%20height%3D%2212%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%236a675d%22%20stroke-width%3D%222.5%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpath%20d%3D%22m6%209%206%206%206-6%22%2F%3E%3C%2Fsvg%3E')] bg-[position:right_12px_center] bg-no-repeat px-3 pr-8 text-sm text-foreground outline-none transition-[border-color,box-shadow] focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/15 disabled:cursor-not-allowed disabled:opacity-50";

export const labelClass = "mb-1.5 block text-[13px] font-medium text-ink-soft";

export const errorClass = "mt-1 text-xs text-danger";

const btnBase =
  "inline-flex items-center justify-center gap-2 rounded-[4px] text-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary/25 focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-45";

export const btnPrimary = cn(
  btnBase,
  "h-9 px-4 bg-primary text-primary-foreground hover:bg-primary-deep",
);

export const btnSecondary = cn(
  btnBase,
  "h-9 px-3.5 bg-secondary text-secondary-foreground hover:bg-[#dfdacd]",
);

export const btnOutline = cn(
  btnBase,
  "h-9 border border-border bg-card px-3.5 text-ink-soft hover:border-[#c9c2b2] hover:bg-muted",
);

export const btnGhost = cn(
  btnBase,
  "h-9 px-3 text-muted-foreground hover:bg-muted hover:text-foreground",
);

export const btnDanger = cn(
  btnBase,
  "h-9 px-3.5 bg-danger text-white hover:bg-[#8c2d23]",
);

export const btnIcon = cn(
  btnBase,
  "size-8 rounded-[4px] text-muted-foreground hover:bg-muted hover:text-foreground",
);

export const cardClass = "rounded-[6px] border border-border bg-card";

export const overlineClass =
  "text-[10.5px] font-medium tracking-[0.12em] text-stone uppercase";
