import { lazy, Suspense, useEffect } from "react";
import { Routes, Route, useLocation } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import ProtectedRoute from "./components/ProtectedRoute";
import PreviewNotice, { PreviewBanner } from "./components/PreviewNotice";
import Home from "./pages/Home";
import RouteErrorBoundary from "./components/RouteErrorBoundary";
import { PREVIEW_MODE } from "./lib/previewMode";
const Jobs = lazy(() => import("./pages/Jobs"));
const JobDetails = lazy(() => import("./pages/JobDetails"));
const Login = lazy(() => import("./pages/Login"));
const About = lazy(() => import("./pages/About"));
const FAQ = lazy(() => import("./pages/FAQ"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Profile = lazy(() => import("./pages/Profile"));
const Roadmap = lazy(() => import("./pages/Roadmap"));
const SavedJobs = lazy(() => import("./pages/SavedJobs"));
const EmployerDashboard = lazy(() => import("./pages/EmployerDashboard"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const NotFound = lazy(() => import("./pages/NotFound"));

function App() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <div className="min-h-screen flex flex-col bg-bg text-text">
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: "#1d1d2e",
            color: "#f4f4f8",
            border: "1px solid #2e2e45",
          },
        }}
      />

      <Navbar />
      {PREVIEW_MODE && <PreviewBanner />}

      <main className="flex-1">
        <RouteErrorBoundary key={pathname}>
          <Suspense fallback={<p className="p-8 text-muted" role="status">Loading page...</p>}>
        <Routes>
          {/* සැමට විවෘත */}
          <Route path="/" element={<Home />} />
          <Route path="/jobs" element={<Jobs />} />
          <Route path="/jobs/:id" element={<JobDetails />} />
          <Route path="/login" element={PREVIEW_MODE ? <PreviewNotice /> : <Login />} />
          <Route path="/about" element={<About />} />
          <Route path="/faq" element={<FAQ />} />
          <Route path="/paths" element={<Roadmap publicOnly />} />

          {/* Student ට පමණයි */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute roles={["student"]}>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute roles={["student"]}>
                <Profile />
              </ProtectedRoute>
            }
          />
          <Route
            path="/roadmap"
            element={
              <ProtectedRoute roles={["student"]}>
                <Roadmap />
              </ProtectedRoute>
            }
          />
          <Route
            path="/saved"
            element={
              <ProtectedRoute roles={["student"]}>
                <SavedJobs />
              </ProtectedRoute>
            }
          />

          {/* Employer / Admin ට පමණයි */}
          <Route
            path="/employer"
            element={
              <ProtectedRoute roles={["employer", "admin"]}>
                <EmployerDashboard />
              </ProtectedRoute>
            }
          />

          {/* Admin ට පමණයි */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute roles={["admin"]}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />

          {/* 404 සැමවිටම අවසානයට */}
          <Route path="*" element={<NotFound />} />
        </Routes>
          </Suspense>
        </RouteErrorBoundary>
      </main>

      <Footer />
    </div>
  );
}

export default App;