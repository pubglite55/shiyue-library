import { Suspense, lazy, useEffect } from "react";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { Loader2 } from "lucide-react";
import { Toaster } from "@/components/ui/sonner";
import { BootScreen } from "@/src/components/BootScreen";
import { ServiceError } from "@/src/components/ServiceError";
import { ADMIN_HOME, READER_HOME, ReaderSurface, RequireAdmin, RequireReader } from "@/src/components/AuthGuards";
import { ReaderLayout } from "@/src/components/reader/ReaderLayout";
import { ReaderHome } from "@/src/pages/reader/ReaderHome";
import { ReaderSearch } from "@/src/pages/reader/ReaderSearch";
import { ReaderBookDetail } from "@/src/pages/reader/ReaderBookDetail";
import { ReaderLoans } from "@/src/pages/reader/ReaderLoans";
import { ReaderMe } from "@/src/pages/reader/ReaderMe";
import { ReaderReport } from "@/src/pages/reader/ReaderReport";
import { LoginPage } from "@/src/pages/auth/LoginPage";
import { RegisterPage } from "@/src/pages/auth/RegisterPage";
import { useLibraryStore } from "@/src/store/library";

const AdminLayout = lazy(() =>
  import("@/src/components/admin/AdminLayout").then((module) => ({
    default: module.AdminLayout,
  })),
);
const AdminBooks = lazy(() =>
  import("@/src/pages/admin/AdminBooks").then((module) => ({ default: module.AdminBooks })),
);
const AdminLoans = lazy(() =>
  import("@/src/pages/admin/AdminLoans").then((module) => ({ default: module.AdminLoans })),
);
const AdminReaders = lazy(() =>
  import("@/src/pages/admin/AdminReaders").then((module) => ({
    default: module.AdminReaders,
  })),
);
const AdminStats = lazy(() =>
  import("@/src/pages/admin/AdminStats").then((module) => ({ default: module.AdminStats })),
);
const ReaderStory = lazy(() =>
  import("@/src/pages/reader/ReaderStory").then((module) => ({
    default: module.ReaderStory,
  })),
);

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);
  return null;
}

function RouteFallback() {
  return (
    <div className="grid min-h-dvh place-items-center bg-background">
      <div className="flex items-center gap-2 text-sm text-stone">
        <Loader2 className="size-4 animate-spin text-primary" />
        正在打开…
      </div>
    </div>
  );
}

export default function App() {
  const ready = useLibraryStore((state) => state.ready);
  const error = useLibraryStore((state) => state.error);
  const init = useLibraryStore((state) => state.init);

  useEffect(() => {
    void init();
  }, [init]);

  if (!ready && error) {
    return (
      <>
        <ServiceError message={error} onRetry={() => void init()} />
        <Toaster position="top-center" theme="light" duration={2800} offset={{ top: 16 }} />
      </>
    );
  }

  if (!ready) {
    return <BootScreen />;
  }

  return (
    <BrowserRouter>
      <ScrollToTop />
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/" element={<Navigate to={READER_HOME} replace />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route element={<ReaderSurface />}>
            <Route path="/reader/story" element={<ReaderStory />} />
            <Route path={READER_HOME} element={<ReaderLayout />}>
              <Route index element={<ReaderHome />} />
              <Route path="search" element={<ReaderSearch />} />
              <Route path="book/:bookId" element={<ReaderBookDetail />} />
              <Route element={<RequireReader />}>
                <Route path="loans" element={<ReaderLoans />} />
                <Route path="me" element={<ReaderMe />} />
                <Route path="report" element={<ReaderReport />} />
              </Route>
            </Route>
          </Route>

          <Route
            path="/admin"
            element={
              <RequireAdmin>
                <AdminLayout />
              </RequireAdmin>
            }
          >
            <Route index element={<Navigate to={ADMIN_HOME} replace />} />
            <Route path="books" element={<AdminBooks />} />
            <Route path="loans" element={<AdminLoans />} />
            <Route path="readers" element={<AdminReaders />} />
            <Route path="stats" element={<AdminStats />} />
          </Route>

          <Route path="*" element={<Navigate to="/reader" replace />} />
        </Routes>
      </Suspense>
      <Toaster
        position="top-center"
        theme="light"
        duration={2800}
        offset={{ top: 16 }}
      />
    </BrowserRouter>
  );
}
