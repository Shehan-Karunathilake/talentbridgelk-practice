import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { supabase } from "../lib/supabase";

const linkClass = ({ isActive }) =>
  isActive ? "text-purple-300 font-semibold" : "hover:text-purple-300";

function Navbar() {
  const { user, role } = useAuth();

  return (
    <header className="flex items-center justify-between p-4 px-8">
      <Link to="/" className="text-xl font-bold">Talentbridge LK</Link>

      <nav className="flex gap-6">
        <NavLink to="/" className={linkClass}>Home</NavLink>
        <NavLink to="/jobs" className={linkClass}>Jobs/Interns</NavLink>

        {/* Student ට පමණක් */}
        {user && role === "student" && (
          <>
            <NavLink to="/dashboard" className={linkClass}>
              My Applications
            </NavLink>
            <NavLink to="/profile" className={linkClass}>
              My Profile
            </NavLink>
          </>
        )}

        {/* Employer / Admin ට පමණක් */}
        {user && (role === "employer" || role === "admin") && (
          <NavLink to="/employer" className={linkClass}>
            Employer Dashboard
          </NavLink>
        )}

        {/* Admin ට පමණක් */}
        {user && role === "admin" && (
          <NavLink to="/admin" className={linkClass}>
            Admin
          </NavLink>
        )}
      </nav>

      {user ? (
        <div className="flex items-center gap-3">
          <span className="text-sm opacity-80">{user.email}</span>
          <button
            onClick={() => supabase.auth.signOut()}
            className="bg-white text-gray-900 px-5 py-2 rounded-full font-semibold"
          >
            Sign out
          </button>
        </div>
      ) : (
        <Link
          to="/login"
          className="bg-white text-gray-900 px-5 py-2 rounded-full font-semibold"
        >
          Sign in
        </Link>
      )}
    </header>
  );
}

export default Navbar;