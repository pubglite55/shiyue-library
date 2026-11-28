import type { Book } from "@/src/types";
import { cn } from "@/lib/utils";

type CoverBook = Pick<Book, "title" | "author" | "publisher" | "coverColor" | "category">;

export function BookCover({
  book,
  variant = "cover",
  className,
}: {
  book: CoverBook;
  variant?: "cover" | "thumb";
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "@container relative aspect-[2/3] overflow-hidden rounded-[3px] border border-black/15",
        "shadow-[0_1px_2px_rgba(20,20,19,0.16),0_10px_18px_-14px_rgba(20,20,19,0.35)]",
        className,
      )}
      style={{ backgroundColor: book.coverColor }}
    >
      <div className="absolute inset-[4.5%] border border-white/25" />

      {variant === "thumb" ? (
        <div className="relative flex h-full flex-col items-center justify-center gap-[9cqw] px-[10%] text-center text-[#f8f3e7]">
          <span className="line-clamp-4 font-serif text-[19cqw] leading-[1.25] tracking-[0.01em]">
            {book.title}
          </span>
          <span className="grid size-[15cqw] place-items-center rounded-[1px] border border-white/35 font-serif text-[8cqw] leading-none opacity-80">
            拾
          </span>
        </div>
      ) : (
        <div className="relative flex h-full flex-col justify-between px-[11%] py-[9%] text-[#f8f3e7]">
          <div className="flex items-start justify-between gap-2 text-[4.4cqw] tracking-[0.12em] opacity-70">
            <span>拾页图书馆</span>
            <span>{book.category}</span>
          </div>

          <div className="my-auto py-[3cqw]">
            <p className="line-clamp-4 font-serif text-[13cqw] leading-[1.3] tracking-[0.01em]">
              {book.title}
            </p>
            <div className="mt-[7%] h-px w-[30%] bg-white/35" />
            <p className="mt-[4%] truncate text-[5.6cqw] opacity-80">{book.author}</p>
          </div>

          <div className="flex items-end justify-between gap-[5%]">
            <span className="line-clamp-2 text-[4.4cqw] leading-snug opacity-60">
              {book.publisher}
            </span>
            <span className="grid size-[11cqw] shrink-0 place-items-center rounded-[1px] border border-white/30 font-serif text-[6.5cqw] leading-none opacity-80">
              拾
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
