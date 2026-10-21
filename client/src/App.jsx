import { Routes, Route } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import Navbar from "./components/Navbar";
import Home from "./pages/Home";
import Jobs from "./pages/Jobs";
import JobDetails from "./pages/JobDetails";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import EmployerDashboard from "./pages/EmployerDashboard";
import ProtectedRoute from "./components/ProtectedRoute";
import Profile from "./pages/Profile";
import AdminDashboard from "./pages/AdminDashboard";

function App() {
  return (
    <div className="min-h-screen bg-bg text-text">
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

      <Routes>
        {/* සැමට විවෘත */}
        <Route path="/" element={<Home />} />
        <Route path="/jobs" element={<Jobs />} />
        <Route path="/jobs/:id" element={<JobDetails />} />
        <Route path="/login" element={<Login />} />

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

        {/* 404 route එක සැමවිටම අවසානයට */}
        <Route path="*" element={<h2 className="p-8">404 - Page not found</h2>} />
      </Routes>
    </div>
  );
}

export default App;