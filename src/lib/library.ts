import type { Loan, LoanDisplayStatus } from "@/src/types";

export const LOAN_LIMIT = 5;
export const LOAN_PERIOD_DAYS = 30;

export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function todayISO(): string {
  return toISODate(new Date());
}

export function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00`);
  date.setDate(date.getDate() + days);
  return toISODate(date);
}

export function diffDays(fromISO: string, toISO: string): number {
  const a = new Date(`${fromISO}T00:00:00`).getTime();
  const b = new Date(`${toISO}T00:00:00`).getTime();
  return Math.round((a - b) / 86400000);
}

export function loanDisplayStatus(loan: Loan): LoanDisplayStatus {
  if (loan.status === "returned") return "returned";
  return diffDays(todayISO(), loan.dueDate) > 0 ? "overdue" : "borrowed";
}

export function overdueDays(loan: Loan): number {
  if (loan.status === "returned") return 0;
  return Math.max(0, diffDays(todayISO(), loan.dueDate));
}

export function activeLoanCount(loans: Loan[], bookId: string): number {
  return loans.filter((loan) => loan.bookId === bookId && loan.status === "borrowed").length;
}

export function readerActiveLoans(loans: Loan[], readerId: string): Loan[] {
  return loans.filter((loan) => loan.readerId === readerId && loan.status === "borrowed");
}

export function formatDate(iso: string | null): string {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-");
  return `${y}.${m}.${d}`;
}

export function formatDateCN(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${y}年${Number(m)}月${Number(d)}日`;
}

const WEEKDAYS = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"];

export function todayLabel(): string {
  const now = new Date();
  return `${now.getMonth() + 1}月${now.getDate()}日 · ${WEEKDAYS[now.getDay()]}`;
}

export function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 9) return "早上好";
  if (hour < 12) return "上午好";
  if (hour < 14) return "午后好";
  if (hour < 18) return "下午好";
  return "晚上好";
}

export function percent(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 100);
}
