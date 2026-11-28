import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Brand, SealMark } from "@/src/components/Brand";
import { overlineClass } from "@/src/lib/styles";

const serviceRows = [
  ["开放时间", "周一至周日 08:00–22:00"],
  ["借阅期限", "30 天"],
  ["同时借阅", "最多 5 本"],
  ["归还方式", "在线归还，馆藏即时恢复"],
];

export function AuthShell({
  eyebrow,
  title,
  subtitle,
  children,
  footer,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-background lg:grid lg:grid-cols-[0.82fr_1.18fr]">
      <aside className="hidden flex-col justify-between bg-[#1b2b24] px-12 py-12 text-[#efe9dc] lg:flex">
        <Brand tone="dark" subtitle="线上借阅服务" />

        <div className="max-w-[360px]">
          <SealMark className="size-14 text-[23px]" />
          <h2 className="mt-5 font-serif text-[30px] leading-tight font-medium">拾页图书馆</h2>
          <p className="mt-2 text-[12px] text-white/55">馆藏检索 · 在线借阅 · 读者服务</p>

          <dl className="mt-8 border-t border-white/15 text-[12px]">
            {serviceRows.map(([term, detail]) => (
              <div
                key={term}
                className="flex items-center justify-between gap-4 border-b border-white/10 py-3"
              >
                <dt className="text-white/45">{term}</dt>
                <dd className="text-right text-white/85">{detail}</dd>
              </div>
            ))}
          </dl>
        </div>

        <p className="text-[11px] text-white/45">
          读者可自行注册，也可由馆员开通账号
        </p>
      </aside>

      <main className="flex min-h-dvh flex-col px-5 py-6 sm:px-8">
        <div className="flex items-center justify-between">
          <Brand subtitle={null} className="lg:hidden" />
          <Link
            to="/reader"
            className="ml-auto text-[11.5px] text-muted-foreground transition-colors hover:text-foreground"
          >
            返回馆藏检索
          </Link>
        </div>

        <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-10">
          <p className={overlineClass}>{eyebrow}</p>
          <h1 className="mt-2 text-[28px] leading-tight font-medium tracking-tight">{title}</h1>
          <p className="mt-2 text-[12.5px] leading-6 text-muted-foreground">{subtitle}</p>

          <div className="mt-6 rounded-[6px] border border-border bg-card p-5 sm:p-6">
            {children}
          </div>
          {footer ? (
            <div className="mt-5 text-center text-[11.5px] text-stone">{footer}</div>
          ) : null}
        </div>

        <p className="text-center text-[10.5px] text-stone-light">
          图书馆账号用于借阅服务与馆务管理
        </p>
      </main>
    </div>
  );
}
