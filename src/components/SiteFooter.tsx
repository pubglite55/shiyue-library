import { Link } from "react-router-dom";
import { Brand } from "@/src/components/Brand";
import { overlineClass } from "@/src/lib/styles";

const catalogLinks = [
  { to: "/reader/search", label: "馆藏目录" },
  { to: "/reader/search?only=1", label: "可借馆藏" },
  { to: "/reader/story", label: "馆藏专题" },
  { to: "/register", label: "注册读者证" },
  { to: "/reader#rules", label: "借阅规则" },
];

const accountLinks = [
  { to: "/reader/loans", label: "我的借阅" },
  { to: "/reader/me", label: "我的账户" },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-[#f7f4ec]">
      <div className="mx-auto max-w-[1180px] px-5 pt-12 pb-[calc(96px+env(safe-area-inset-bottom))] lg:px-8 lg:py-14">
        <div className="grid gap-9 md:grid-cols-[1.6fr_1fr_1fr] lg:gap-16">
          <div>
            <Brand />
            <p className="mt-4 max-w-sm text-[12.5px] leading-6 text-muted-foreground">
              拾页图书馆提供馆藏检索、在线借阅与归还服务。借阅记录随读者账号保存，可在不同设备查看。
            </p>
            <div className="mt-5 border-l-2 border-seal pl-3">
              <p className="text-[11.5px] text-ink-soft">开放时间 · 周一至周日 08:00–22:00</p>
              <p className="mt-1 text-[11px] text-stone">借阅与归还均在本站完成</p>
            </div>
          </div>

          <div>
            <p className={overlineClass}>馆藏服务</p>
            <ul className="mt-4 space-y-2.5 text-[12.5px]">
              {catalogLinks.map((item) => (
                <li key={item.label}>
                  <Link
                    to={item.to}
                    className="text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className={overlineClass}>读者服务</p>
            <ul className="mt-4 space-y-2.5 text-[12.5px]">
              {accountLinks.map((item) => (
                <li key={item.label}>
                  <Link
                    to={item.to}
                    className="text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-5 text-[11px] leading-5 text-stone">
              忘记密码或需要开通账号，请联系馆员办理。
            </p>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-border pt-5 text-[10.5px] text-stone sm:flex-row sm:items-center sm:justify-between">
          <span>© {new Date().getFullYear()} 拾页图书馆 · 图书管理系统</span>
          <span>借阅规则以本馆公告为准</span>
        </div>
      </div>
    </footer>
  );
}
