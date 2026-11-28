export const CATEGORIES = ["文学", "计算机", "历史", "艺术", "科学", "哲学"] as const;
export type BookCategory = (typeof CATEGORIES)[number];

export const COVER_COLORS = [
  "#A2482F",
  "#3E4B3F",
  "#A97B3F",
  "#6B4553",
  "#3A3A38",
  "#4B5D5C",
  "#7E5339",
  "#55603F",
  "#713E36",
  "#6E6248",
] as const;

export interface Book {
  id: string;
  title: string;
  author: string;
  isbn: string;
  category: BookCategory;
  publisher: string;
  totalCopies: number;
  availableCopies: number;
  coverColor: string;
  summary: string;
  active: boolean;
}

export interface Reader {
  id: string;
  name: string;
  studentId: string;
  phone: string;
}

export interface AdminReader extends Reader {
  username: string | null;
  accountId: string | null;
  accountDisabled: boolean;
  activeLoanCount: number;
}

export interface Account {
  id: string;
  username: string;
  role: "reader" | "admin";
  readerId: string | null;
  name: string;
  studentId: string | null;
  phone: string | null;
}

export type StoredLoanStatus = "borrowed" | "returned";
export type LoanDisplayStatus = StoredLoanStatus | "overdue";

export interface Loan {
  id: string;
  readerId: string;
  bookId: string;
  borrowDate: string;
  dueDate: string;
  returnDate: string | null;
  status: StoredLoanStatus;
}

export interface LibrarySnapshot {
  ok: true;
  user: Account | null;
  books: Book[];
  readers: AdminReader[];
  loans: Loan[];
  serverToday?: string;
}

export type BookInput = Pick<
  Book,
  "title" | "author" | "isbn" | "category" | "publisher" | "totalCopies" | "coverColor" | "summary"
>;

export interface ReaderInput {
  name: string;
  studentId: string;
  phone: string;
  password: string;
}

export interface ReaderProfileInput {
  name: string;
  phone: string;
}

export interface RegisterInput {
  name: string;
  studentId: string;
  phone: string;
  password: string;
}

export type ActionResult = { ok: boolean; message: string };
