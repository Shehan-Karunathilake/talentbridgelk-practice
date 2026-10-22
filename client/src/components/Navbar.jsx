import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { Briefcase, Menu, X, LogOut, LogIn } from "lucide-react";
import { useAuth } from "../context/useAuth";
import { supabase } from "../lib/supabase";
import Button from "./ui/Button";

const linkClass = ({ isActive }) =>
  `px-3 py-2 rounded-lg text-sm font-medium transition ${
    isActive
      ? "bg-brand-600/20 text-brand-400"
      : "text-muted hover:text-text hover:bg-surface-2"
  }`;

function Navbar() {
  const { user, role } = useAuth();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  const links = (
    <>
      <NavLink to="/" className={linkClass} onClick={close}>Home</NavLink>
      <NavLink to="/jobs" className={linkClass} onClick={close}>Jobs / Interns</NavLink>
      <NavLink to="/about" className={linkClass} onClick={close}>About</NavLink>
      <NavLink to="/faq" className={linkClass} onClick={close}>FAQ</NavLink>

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
      <div className="max-w-6xl mx-auto flex items-center justify-between px-4 h-16">
        <Link to="/" className="flex items-center gap-2 text-lg font-bold">
          <span className="bg-brand-600 p-1.5 rounded-lg">
            <Briefcase size={18} />
          </span>
          Talentbridge<span className="text-brand-400">LK</span>
        </Link>

        {/* Desktop */}
        <nav className="hidden md:flex items-center gap-1">{links}</nav>

        <div className="hidden md:flex items-center gap-3">
          {user ? (
            <>
              <span className="text-sm text-muted max-w-[160px] truncate">{user.email}</span>
              <Button variant="secondary" size="sm" onClick={() => supabase.auth.signOut()}>
                <LogOut size={16} /> Sign out
              </Button>
            </>
          ) : (
            <Link to="/login">
              <Button size="sm"><LogIn size={16} /> Sign in</Button>
            </Link>
          )}
        </div>

        {/* Mobile toggle */}
        <button
          className="md:hidden p-2 rounded-lg hover:bg-surface-2"
          onClick={() => setOpen(!open)}
          aria-label="Toggle menu"
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>

      {/* Mobile menu */}
      {open && (
        <div className="md:hidden border-t border-border bg-surface px-4 py-3 flex flex-col gap-1">
          {links}
          <div className="pt-3 mt-2 border-t border-border">
            {user ? (
              <Button
                variant="secondary"
                className="w-full"
                onClick={() => {
                  supabase.auth.signOut();
                  close();
                }}
              >
                <LogOut size={16} /> Sign out
              </Button>
            ) : (
              <Link to="/login" onClick={close}>
                <Button className="w-full"><LogIn size={16} /> Sign in</Button>
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

export default Navbar;