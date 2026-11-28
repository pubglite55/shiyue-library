import { useEffect } from "react";

export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = `${title} · 拾页图书馆`;
  }, [title]);
}
