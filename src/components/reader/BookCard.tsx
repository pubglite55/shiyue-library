import { Link } from "react-router-dom";
import type { Book } from "@/src/types";
import { BookCover } from "@/src/components/BookCover";
import { cn } from "@/lib/utils";

export function BookCard({
  book,
  className,
  compact = false,
}: {
  book: Book;
  className?: string;
  compact?: boolean;
}) {
  return (
    <Link to={`/reader/book/${book.id}`} className={cn("group block", className)}>
      <BookCover
        book={book}
        className="w-full transition-shadow duration-200 group-hover:shadow-[0_2px_4px_rgba(20,20,19,0.16),0_14px_24px_-16px_rgba(20,20,19,0.4)]"
      />
      <div className={cn("mt-3", compact && "mt-2.5")}>
        <p
          className={cn(
            "line-clamp-2 font-serif leading-snug font-medium text-foreground group-hover:text-primary",
            compact ? "text-[13.5px]" : "text-[14.5px]",
          )}
        >
          {book.title}
        </p>
        <p className="mt-1 truncate text-[11.5px] text-stone">{book.author}</p>
        <div className="mt-2 flex items-center justify-between gap-2 border-t border-border/70 pt-2 text-[10.5px]">
          <span className="truncate text-stone">{book.category}</span>
          <span
            className={cn(
              "shrink-0",
              book.availableCopies > 0 ? "text-success" : "text-stone-light",
            )}
          >
            {book.availableCopies > 0 ? `可借 ${book.availableCopies} 册` : "已借完"}
          </span>
        </div>
      </div>
    </Link>
  );
}
