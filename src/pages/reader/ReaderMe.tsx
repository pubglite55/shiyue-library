import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  ChevronRight,
  Database,
  Info,
  KeyRound,
  LogOut,
  Pencil,
  Phone,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SealMark } from "@/src/components/Brand";
import { ChangePasswordDialog } from "@/src/components/ChangePasswordDialog";
import { Field } from "@/src/components/Field";
import { loanDisplayStatus } from "@/src/lib/library";
import { btnOutline, btnPrimary, inputClass, overlineClass } from "@/src/lib/styles";
import { useLibraryStore } from "@/src/store/library";
import { cn } from "@/lib/utils";

const RULES = [
  "每位读者同时最多借阅 5 本图书。",
  "借期 30 天，应还日期自借出当日起计算。",
  "超过应还日期即为逾期，借阅记录会自动标红。",
  "归还后，馆藏可借数量自动恢复。",
  "同一本书在归还前不能重复借阅。",
];

function SettingRow({
  icon: Icon,
  label,
  description,
  tone = "default",
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  description: string;
  tone?: "default" | "danger";
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-muted/45"
    >
      <Icon
        className={cn(
          "size-4 shrink-0",
          tone === "danger" ? "text-danger" : "text-stone-light",
        )}
        strokeWidth={1.8}
      />
      <span className="min-w-0 flex-1">
        <span className={cn("block text-[12.5px] font-medium", tone === "danger" && "text-danger")}>
          {label}
        </span>
        <span className="mt-0.5 block text-[10.5px] text-stone">{description}</span>
      </span>
      <ChevronRight className="size-3.5 shrink-0 text-stone-light transition-transform group-hover:translate-x-0.5 group-hover:text-stone" />
    </button>
  );
}

export function ReaderMe() {
  const account = useLibraryStore((state) => state.account);
  const loans = useLibraryStore((state) => state.loans);
  const logout = useLibraryStore((state) => state.logout);
  const updateProfile = useLibraryStore((state) => state.updateProfile);
  const navigate = useNavigate();
  const [rulesOpen, setRulesOpen] = useState(false);
  const [dataOpen, setDataOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [profileName, setProfileName] = useState("");
  const [profilePhone, setProfilePhone] = useState("");
  const [profileError, setProfileError] = useState("");
  const [profilePending, setProfilePending] = useState(false);

  if (!account || account.role !== "reader") return null;

  const myLoans = loans.filter((loan) => loan.readerId === account.readerId);
  const activeCount = myLoans.filter((loan) => loan.status === "borrowed").length;
  const overdueCount = myLoans.filter((loan) => loanDisplayStatus(loan) === "overdue").length;

  const openProfile = () => {
    setProfileName(account.name);
    setProfilePhone(account.phone ?? "");
    setProfileError("");
    setProfileOpen(true);
  };

  const saveProfile = async () => {
    setProfileError("");
    if (!profileName.trim()) {
      setProfileError("请填写姓名。");
      return;
    }
    if (!/^[0-9]{6,20}$/.test(profilePhone.trim())) {
      setProfileError("请填写有效的联系电话。");
      return;
    }
    setProfilePending(true);
    const result = await updateProfile({ name: profileName, phone: profilePhone });
    setProfilePending(false);
    if (result.ok) {
      toast.success(result.message);
      setProfileOpen(false);
    } else {
      setProfileError(result.message);
    }
  };

  const handleLogout = async () => {
    await logout();
    toast.success("已退出登录。");
    navigate("/reader");
  };

  return (
    <div className="mx-auto max-w-[1040px] px-5 pt-5 pb-16 lg:px-8 lg:pt-7">
      <nav className="flex items-center gap-1.5 text-[11px] text-stone" aria-label="面包屑">
        <Link to="/reader" className="transition-colors hover:text-foreground">
          首页
        </Link>
        <ChevronRight className="size-3" />
        <span className="text-ink-soft">我的账户</span>
      </nav>

      <div className="mt-4">
        <p className="text-xs font-medium text-primary">读者服务</p>
        <h1 className="mt-2 font-serif text-4xl leading-tight font-semibold">我的账户</h1>
        <p className="mt-2 text-sm text-muted-foreground">查看读者证、借阅概况与账号设置。</p>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_0.95fr] lg:items-start lg:gap-6">
        <section className="border border-border bg-card">
          <div className="flex items-center justify-between border-b border-border bg-ink px-5 py-3.5">
            <div>
              <p className="text-[9.5px] tracking-[0.16em] text-white/50">读者证 · READER CARD</p>
              <p className="mt-0.5 font-serif text-[14px] text-[#efe9dc]">拾页图书馆</p>
            </div>
            <SealMark className="size-7 text-[12px]" />
          </div>

          <div className="p-5 sm:p-6">
            <div className="flex items-center gap-4">
              <span className="grid size-14 shrink-0 place-items-center rounded-[4px] bg-secondary font-serif text-[22px] text-ink-soft">
                {account.name.slice(0, 1)}
              </span>
              <div className="min-w-0">
                <p className="font-serif text-[22px] leading-snug font-medium">{account.name}</p>
                <p className="mt-1 text-[10.5px] text-stone">学号 {account.studentId}</p>
                <p className="mt-0.5 flex items-center gap-1 text-[10.5px] text-muted-foreground">
                  <Phone className="size-3" />
                  {account.phone}
                </p>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-3 divide-x divide-border border-y border-border py-3 text-center">
              <div>
                <p className="text-[20px] leading-none font-medium tabular-nums">{activeCount}</p>
                <p className="mt-1.5 text-[10px] text-stone">在借</p>
              </div>
              <div>
                <p className="text-[20px] leading-none font-medium tabular-nums">{myLoans.length}</p>
                <p className="mt-1.5 text-[10px] text-stone">累计借阅</p>
              </div>
              <div>
                <p
                  className={cn(
                    "text-[20px] leading-none font-medium tabular-nums",
                    overdueCount > 0 && "text-danger",
                  )}
                >
                  {overdueCount}
                </p>
                <p className="mt-1.5 text-[10px] text-stone">逾期</p>
              </div>
            </div>

            <Link to="/reader/report" className="mt-4 flex min-h-11 items-center justify-between gap-3 border-y border-border py-2 text-sm font-medium text-primary hover:underline">
              <span className="inline-flex items-center gap-2"><BarChart3 aria-hidden="true" className="size-4" />查看 {new Date().getFullYear()} 阅读报告</span>
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>

            <div className="mt-4 flex items-end justify-between gap-4">
              <div>
                <div
                  aria-hidden="true"
                  className="h-10 w-[170px] opacity-80"
                  style={{
                    backgroundImage:
                      "repeating-linear-gradient(90deg, #1b1a17 0 2px, transparent 2px 4px, #1b1a17 4px 5px, transparent 5px 9px)",
                  }}
                />
                <p className="mt-1.5 font-mono text-[9.5px] tracking-[0.18em] text-stone">
                  {account.studentId}
                </p>
              </div>
              <p className="text-right text-[10px] leading-4 text-stone">
                登录名
                <br />
                <span className="text-ink-soft">{account.username}</span>
              </p>
            </div>

            <p className="mt-4 border-t border-border pt-3 text-[10px] text-stone">
              读者账号 · 借阅记录随账号保存
            </p>
          </div>
        </section>

        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 border border-border bg-card px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="size-1.5 rounded-full bg-success" />
              <span className="text-[12px] text-ink-soft">账号状态正常</span>
            </div>
            <span className="text-[10.5px] text-stone">读者账号</span>
          </div>

          <section>
            <p className={cn(overlineClass, "mb-2 px-1")}>账号设置</p>
            <div className="divide-y divide-border border border-border bg-card">
              <SettingRow
                icon={BarChart3}
                label="年度阅读报告"
                description="查看借阅统计与年度书单"
                onClick={() => navigate("/reader/report")}
              />
              <SettingRow
                icon={Info}
                label="借阅规则"
                description="借期、上限与逾期说明"
                onClick={() => setRulesOpen(true)}
              />
              <SettingRow
                icon={Database}
                label="数据说明"
                description="账号与借阅记录的保存方式"
                onClick={() => setDataOpen(true)}
              />
              <SettingRow
                icon={Pencil}
                label="修改资料"
                description="更新姓名与联系电话"
                onClick={openProfile}
              />
              <SettingRow
                icon={KeyRound}
                label="修改密码"
                description="修改后其他设备需要重新登录"
                onClick={() => setPasswordOpen(true)}
              />
              <SettingRow
                icon={LogOut}
                label="退出登录"
                description="结束当前设备上的会话"
                tone="danger"
                onClick={() => void handleLogout()}
              />
            </div>
          </section>

          <div className="border border-border bg-card px-4 py-3.5">
            <p className="text-[11px] font-medium text-ink-soft">借阅提示</p>
            <p className="mt-1 text-[10.5px] leading-5 text-stone">
              借期 30 天，同时最多借阅 5 本。逾期记录会自动标红并置顶，归还后馆藏立即恢复。
            </p>
          </div>
        </div>
      </div>

      <Dialog open={profileOpen} onOpenChange={setProfileOpen}>
        <DialogContent className="rounded-[6px] border-border bg-popover sm:max-w-[420px]">
          <DialogHeader className="text-left">
            <DialogTitle className="text-lg font-medium">修改资料</DialogTitle>
            <DialogDescription>学号与登录名不可修改，如需变更请联系馆员。</DialogDescription>
          </DialogHeader>
          <div className="space-y-3.5">
            <Field label="姓名" htmlFor="profile-name">
              <input
                id="profile-name"
                value={profileName}
                onChange={(event) => setProfileName(event.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="联系电话" htmlFor="profile-phone">
              <input
                id="profile-phone"
                value={profilePhone}
                onChange={(event) => setProfilePhone(event.target.value)}
                inputMode="tel"
                className={inputClass}
              />
            </Field>
            {profileError ? (
              <p role="alert" className="rounded-[3px] bg-danger-soft px-3 py-2 text-xs text-danger">
                {profileError}
              </p>
            ) : null}
          </div>
          <DialogFooter>
            <button type="button" className={btnOutline} onClick={() => setProfileOpen(false)}>
              取消
            </button>
            <button type="button" className={btnPrimary} onClick={saveProfile} disabled={profilePending}>
              {profilePending ? "保存中…" : "保存资料"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ChangePasswordDialog open={passwordOpen} onOpenChange={setPasswordOpen} />

      <Dialog open={rulesOpen} onOpenChange={setRulesOpen}>
        <DialogContent className="max-w-[440px] rounded-[6px] border-border bg-popover">
          <DialogHeader className="text-left">
            <DialogTitle className="text-lg font-medium">借阅规则</DialogTitle>
            <DialogDescription>拾页图书馆借阅约定。</DialogDescription>
          </DialogHeader>
          <ol className="space-y-2.5">
            {RULES.map((rule, index) => (
              <li key={rule} className="flex gap-2.5 text-[12.5px] leading-relaxed text-ink-soft">
                <span className="shrink-0 text-[11px] text-stone">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span>{rule}</span>
              </li>
            ))}
          </ol>
        </DialogContent>
      </Dialog>

      <Dialog open={dataOpen} onOpenChange={setDataOpen}>
        <DialogContent className="max-w-[460px] rounded-[6px] border-border bg-popover">
          <DialogHeader className="text-left">
            <DialogTitle className="text-lg font-medium">数据说明</DialogTitle>
            <DialogDescription>账号与借阅记录的保存方式。</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-[12.5px] leading-relaxed text-ink-soft">
            <p>
              账号与借阅记录保存在图书馆系统中。使用同一学号与密码在任意设备登录，都会看到相同的借阅记录。
            </p>
            <p>
              密码不会以明文保存。如需修改密码，可在本页操作；忘记密码时，请联系馆员在馆务台重置。
            </p>
            <p className="text-[11px] text-muted-foreground">
              馆藏由馆员在馆务台统一维护，读者不能自行更改图书信息。
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
