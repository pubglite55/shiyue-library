import { create } from "zustand";
import type {
  ActionResult,
  AdminReader,
  Book,
  BookInput,
  LibrarySnapshot,
  Loan,
  ReaderInput,
  ReaderProfileInput,
  RegisterInput,
} from "@/src/types";
import type { Account } from "@/src/types";
import {
  ApiError,
  callRpc,
  getSessionToken,
  setSessionToken,
  type RpcEnvelope,
} from "@/src/lib/supabase";

interface LibraryState {
  books: Book[];
  readers: AdminReader[];
  loans: Loan[];
  account: Account | null;
  ready: boolean;
  error: string | null;
  init: () => Promise<void>;
  refresh: () => Promise<ActionResult>;
  login: (username: string, password: string) => Promise<ActionResult>;
  register: (input: RegisterInput) => Promise<ActionResult>;
  logout: () => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<ActionResult>;
  updateProfile: (input: ReaderProfileInput) => Promise<ActionResult>;
  borrowBook: (bookId: string) => Promise<ActionResult>;
  returnLoan: (loanId: string) => Promise<ActionResult>;
  addBook: (input: BookInput) => Promise<ActionResult>;
  updateBook: (id: string, input: BookInput) => Promise<ActionResult>;
  toggleBookActive: (id: string) => Promise<ActionResult>;
  deleteBook: (id: string) => Promise<ActionResult>;
  addReader: (input: ReaderInput) => Promise<ActionResult>;
  deleteReader: (id: string) => Promise<ActionResult>;
  setReaderPassword: (readerId: string, password: string) => Promise<ActionResult>;
  adminBorrow: (readerId: string, bookId: string) => Promise<ActionResult>;
}

let initPromise: Promise<void> | null = null;

const fail = (message: string): ActionResult => ({ ok: false, message });
const done = (message: string): ActionResult => ({ ok: true, message });

const BOOTSTRAP_ATTEMPTS = 3;

const delay = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

async function requestSnapshot(token: string | null, timeoutMs?: number): Promise<LibrarySnapshot> {
  const snapshot = await callRpc<LibrarySnapshot>("api_bootstrap", { p_token: token }, timeoutMs);
  if (
    snapshot.ok !== true ||
    !Array.isArray(snapshot.books) ||
    !Array.isArray(snapshot.readers) ||
    !Array.isArray(snapshot.loans) ||
    (snapshot.user !== null && snapshot.user?.role !== "reader" && snapshot.user?.role !== "admin")
  ) {
    throw new ApiError("服务返回的数据不完整。", "invalid_snapshot", 200);
  }
  return snapshot;
}

async function fetchBootstrap(token: string | null): Promise<LibrarySnapshot> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= BOOTSTRAP_ATTEMPTS; attempt += 1) {
    try {
      return await requestSnapshot(token, 12000);
    } catch (error) {
      lastError = error;
      if (attempt < BOOTSTRAP_ATTEMPTS) await delay(attempt * 900);
    }
  }
  throw lastError;
}

function bootstrapFailureMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === "timeout") return "服务响应超时，请检查网络后再试。";
    if (error.code === "network_error") return "网络连接失败，请检查网络后再试。";
    if (error.status === 429 || error.status >= 500) {
      return `图书馆服务暂时不可用（HTTP ${error.status}），请稍后再试。`;
    }
    if (error.code === "invalid_response" || error.code === "invalid_snapshot") {
      return "服务返回了异常数据，请稍后再试。";
    }
  }
  return "无法连接图书馆账号服务，请稍后重试。";
}

export const useLibraryStore = create<LibraryState>()((set, get) => {
  const applySnapshot = (snapshot: LibrarySnapshot) => {
    set({
      books: snapshot.books ?? [],
      readers: snapshot.readers ?? [],
      loans: snapshot.loans ?? [],
      account: snapshot.user ?? null,
      ready: true,
      error: null,
    });
  };

  const authedCall = async (
    name: string,
    args: Record<string, unknown>,
    fallbackMessage: string,
  ): Promise<ActionResult> => {
    const token = getSessionToken();
    if (!token) return fail("请先登录。");
    try {
      const data = await callRpc<RpcEnvelope>(name, { p_token: token, ...args });
      if (data.token) setSessionToken(data.token);
      if (data.state) applySnapshot(data.state);
      if (!data.ok && data.code === "login_required") {
        setSessionToken(null);
        set({ account: null, readers: [], loans: [] });
      }
      return data.ok
        ? done(data.message ?? fallbackMessage)
        : fail(data.message ?? "操作失败，请稍后重试。");
    } catch {
      return fail("网络请求失败，请稍后重试。");
    }
  };

  return {
    books: [],
    readers: [],
    loans: [],
    account: null,
    ready: false,
    error: null,

    init: () => {
      if (get().ready) return Promise.resolve();
      if (initPromise) return initPromise;
      initPromise = (async () => {
        if (get().error) set({ error: null });
        const token = getSessionToken();
        try {
          const snapshot = await fetchBootstrap(token);
          if (!snapshot.user && token) setSessionToken(null);
          applySnapshot(snapshot);
        } catch (error) {
          console.error("图书馆服务连接失败", error);
          set({ ready: false, error: bootstrapFailureMessage(error) });
        } finally {
          initPromise = null;
        }
      })();
      return initPromise;
    },

    refresh: async () => {
      const token = getSessionToken();
      try {
        const snapshot = await requestSnapshot(token);
        if (getSessionToken() !== token) return fail("登录状态已变化，请重新刷新。");
        if (!snapshot.user && token) setSessionToken(null);
        applySnapshot(snapshot);
        if (!snapshot.user && token) return fail("登录已失效，请重新登录。");
        return done("数据已刷新。");
      } catch (error) {
        return fail(bootstrapFailureMessage(error));
      }
    },

    login: async (username, password) => {
      try {
        const data = await callRpc<RpcEnvelope>("api_login", {
          p_username: username.trim(),
          p_password: password,
        });
        if (data.ok && data.token && data.state) {
          setSessionToken(data.token);
          applySnapshot(data.state);
          return done(data.message ?? "登录成功。");
        }
        return fail(data.message ?? "学号或密码错误。");
      } catch {
        return fail("登录请求失败，请稍后重试。");
      }
    },

    register: async (input) => {
      try {
        const data = await callRpc<RpcEnvelope>("api_register", {
          p_password: input.password,
          p_name: input.name.trim(),
          p_student_id: input.studentId.trim(),
          p_phone: input.phone.trim(),
        });
        if (data.ok && data.token && data.state) {
          setSessionToken(data.token);
          applySnapshot(data.state);
          return done(data.message ?? "注册成功。");
        }
        return fail(data.message ?? "注册失败，请检查填写内容。");
      } catch {
        return fail("注册请求失败，请稍后重试。");
      }
    },

    logout: async () => {
      const token = getSessionToken();
      try {
        if (token) await callRpc("api_logout", { p_token: token });
      } catch {
        // Clear the local session even if the revocation request is unavailable.
      }
      setSessionToken(null);
      set({ account: null, readers: [], loans: [] });
      try {
        const snapshot = await callRpc<LibrarySnapshot>("api_bootstrap", { p_token: null });
        if (snapshot.ok) applySnapshot(snapshot);
      } catch {
        // Public catalog stays as-is; the next reload reconnects.
      }
    },

    changePassword: (currentPassword, newPassword) =>
      authedCall(
        "api_change_password",
        { p_current_password: currentPassword, p_new_password: newPassword },
        "密码已更新。",
      ),

    updateProfile: (input) =>
      authedCall(
        "api_update_profile",
        { p_name: input.name, p_phone: input.phone },
        "资料已更新。",
      ),

    borrowBook: (bookId) => authedCall("api_borrow", { p_book_id: bookId }, "借阅成功。"),

    returnLoan: (loanId) => authedCall("api_return", { p_loan_id: loanId }, "图书已归还。"),

    addBook: (input) =>
      authedCall(
        "api_admin_add_book",
        {
          p_title: input.title,
          p_author: input.author,
          p_isbn: input.isbn,
          p_category: input.category,
          p_publisher: input.publisher,
          p_total: input.totalCopies,
          p_cover_color: input.coverColor,
          p_summary: input.summary,
        },
        "图书已加入馆藏。",
      ),

    updateBook: (id, input) =>
      authedCall(
        "api_admin_update_book",
        {
          p_id: id,
          p_title: input.title,
          p_author: input.author,
          p_isbn: input.isbn,
          p_category: input.category,
          p_publisher: input.publisher,
          p_total: input.totalCopies,
          p_cover_color: input.coverColor,
          p_summary: input.summary,
        },
        "图书信息已更新。",
      ),

    toggleBookActive: (id) =>
      authedCall("api_admin_toggle_book", { p_id: id }, "馆藏状态已更新。"),

    deleteBook: (id) => authedCall("api_admin_delete_book", { p_id: id }, "图书已删除。"),

    addReader: (input) =>
      authedCall(
        "api_admin_add_reader",
        {
          p_name: input.name,
          p_student_id: input.studentId,
          p_phone: input.phone,
          p_password: input.password,
        },
        "读者与账号已创建。",
      ),

    deleteReader: (id) =>
      authedCall("api_admin_delete_reader", { p_reader_id: id }, "读者已删除。"),

    setReaderPassword: (readerId, password) =>
      authedCall(
        "api_admin_set_password",
        { p_reader_id: readerId, p_password: password },
        "账号密码已更新。",
      ),

    adminBorrow: (readerId, bookId) =>
      authedCall(
        "api_admin_borrow",
        { p_reader_id: readerId, p_book_id: bookId },
        "借出登记成功。",
      ),
  };
});
