import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { Briefcase, Menu, X, LogOut, LogIn } from "lucide-react";
import { useAuth } from "../context/useAuth";
import toast from "react-hot-toast";
import Button from "./ui/Button";

const linkClass = ({ isActive }) =>
  `px-3 py-2 rounded-lg text-sm font-medium transition whitespace-nowrap ${
    isActive
      ? "bg-brand-600/20 text-brand-400"
      : "text-muted hover:text-text hover:bg-surface-2"
  }`;

function Navbar() {
  const { user, role, profileStatus, signOut, signingOut } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  async function handleSignOut() {
    try {
      if (!(await signOut())) return;
      close();
      navigate("/login", { replace: true });
    } catch {
      toast.error("Could not sign out. Try again.");
    }
  }

  const links = (
    <>
      <NavLink to="/" className={linkClass} onClick={close}>Home</NavLink>
      <NavLink to="/jobs" className={linkClass} onClick={close}>Jobs / Interns</NavLink>
      <NavLink to="/about" className={linkClass} onClick={close}>About</NavLink>
      <NavLink to="/faq" className={linkClass} onClick={close}>FAQ</NavLink>

      {user && ["missing", "error", "expired"].includes(profileStatus) && (
        <NavLink to="/login" className={linkClass} onClick={close}>
          {profileStatus === "missing" ? "Complete setup" : "Retry account"}
        </NavLink>
      )}

      {/* Student ට පමණයි */}
      {user && role === "student" && (
        <>
          <NavLink to="/dashboard" className={linkClass} onClick={close}>My Applications</NavLink>
          <NavLink to="/roadmap" className={linkClass} onClick={close}>Roadmap</NavLink>
          <NavLink to="/saved" className={linkClass} onClick={close}>Saved</NavLink>
          <NavLink to="/profile" className={linkClass} onClick={close}>My Profile</NavLink>
        </>
      )}

      {/* Employer / Admin ට පමණයි */}
      {user && (role === "employer" || role === "admin") && (
        <NavLink to="/employer" className={linkClass} onClick={close}>Employer</NavLink>
      )}

      {/* Admin ට පමණයි */}
      {user && role === "admin" && (
        <NavLink to="/admin" className={linkClass} onClick={close}>Admin</NavLink>
      )}
    </>
  );

  return (
    <header className="sticky top-0 z-40 bg-bg/80 backdrop-blur border-b border-border">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4 px-4 h-16">
        <Link to="/" className="flex items-center gap-2 text-lg font-bold shrink-0">
          <span className="bg-brand-600 p-1.5 rounded-lg">
            <Briefcase size={18} />
          </span>
          Talentbridge<span className="text-brand-400">LK</span>
        </Link>

        {/* Desktop (xl සහ ඉහළ) */}
        <nav className="hidden xl:flex items-center gap-1">{links}</nav>

        <div className="hidden xl:flex items-center gap-3 shrink-0">
          {user ? (
            <>
              <span className="text-sm text-muted max-w-[160px] truncate">{user.email}</span>
              <Button variant="secondary" size="sm" disabled={signingOut} onClick={handleSignOut}>
                <LogOut size={16} /> {signingOut ? "Signing out..." : "Sign out"}
              </Button>
            </>
          ) : (
            <Button to="/login" size="sm"><LogIn size={16} /> Sign in</Button>
          )}
        </div>

        {/* Mobile / Tablet toggle (xl ට පහළ) */}
        <button
          className="xl:hidden p-2 rounded-lg hover:bg-surface-2"
          onClick={() => setOpen(!open)}
          aria-label="Toggle menu"
          aria-expanded={open}
          aria-controls="mobile-navigation"
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>

      {/* Mobile / Tablet menu */}
      {open && (
        <nav id="mobile-navigation" aria-label="Mobile navigation" className="xl:hidden max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-border bg-surface px-4 py-3 flex flex-col gap-1">
          {links}
          <div className="pt-3 mt-2 border-t border-border">
            {user && (
              <p className="text-xs text-muted mb-2 truncate">{user.email}</p>
            )}
            {user ? (
              <Button
                variant="secondary"
                className="w-full"
                disabled={signingOut}
                onClick={handleSignOut}
              >
                <LogOut size={16} /> {signingOut ? "Signing out..." : "Sign out"}
              </Button>
            ) : (
              <Button to="/login" onClick={close} className="w-full"><LogIn size={16} /> Sign in</Button>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}

export default Navbar;