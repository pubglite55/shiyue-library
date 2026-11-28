export function BootScreen() {
  return (
    <div className="grid min-h-dvh place-items-center bg-background px-6">
      <div className="w-full max-w-xs text-center">
        <div className="mx-auto grid size-11 animate-pulse place-items-center rounded-[3px] bg-seal font-serif text-lg text-[#f8f2e6]">
          拾
        </div>
        <p className="mt-4 font-serif text-[17px] text-foreground">拾页图书馆</p>
        <p className="mt-1 text-[11px] text-stone">正在加载馆藏数据…</p>
        <div className="mt-6 space-y-2">
          <div className="mx-auto h-2 w-4/5 animate-pulse rounded-full bg-muted" />
          <div className="mx-auto h-2 w-3/5 animate-pulse rounded-full bg-muted" />
        </div>
      </div>
    </div>
  );
}
