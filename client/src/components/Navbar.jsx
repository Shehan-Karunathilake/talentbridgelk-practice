import { useState } from "react";
import { NavLink, useNavigate, useLocation } from "react-router-dom";
import { Menu, X, LogOut, LogIn } from "lucide-react";
import { useAuth } from "../context/useAuth";
import toast from "react-hot-toast";
import Button from "./ui/Button";
import Brand from "./Brand";
import { PREVIEW_MODE } from "../lib/previewMode";

export default function Navbar() {
  const { user, role, profileStatus, signOut, signingOut } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [menu, setMenu] = useState(null);
  const open = menu === pathname;
  const close = () => setMenu(null);
  const links = [["/", "Home"], ["/jobs","Jobs & Interns"]];
  if (role === "student") links.push(["/dashboard","Applications"],["/saved","Saved"],["/roadmap","Roadmap"],["/profile","My profile"]);
  else {
    links.push(["/paths","Roadmap"],["/faq","FAQ"],["/about","About"]);
    if (["employer","admin"].includes(role)) links.push(["/employer","Employer"]);
    if (role === "admin") links.push(["/admin","Admin"]);
  }
  if (user && ["missing","error","expired"].includes(profileStatus)) {
    links.push(["/login",profileStatus === "missing" ? "Complete setup" : "Retry account"]);
  }
  async function handleSignOut() {
    try {
      if (!(await signOut())) return;
      close();
      navigate("/login", { replace: true });
    } catch {
      toast.error("Could not sign out. Try again.");
    }
  }
  return <header className="tb-header" onKeyDown={e => { if(e.key==="Escape") close(); }}>
    <div className="wrap tb-top">
      <Brand/>
      <button className="menu-trigger" onClick={() => setMenu(open ? null : pathname)} aria-label="Toggle menu" aria-expanded={open} aria-controls="site-nav">{open ? <X/> : <Menu/>}</button>
      <nav aria-label="Main" id="site-nav" className={open?"expanded":""}>
        {links.map(([to,label]) => <NavLink key={to} to={to} onClick={close} className="tb-link">{label}</NavLink>)}
        {!PREVIEW_MODE && user ? <div className="identity">
          <span title={user.email} aria-label={user.email}>{user.email?.[0]?.toUpperCase()}</span>
          <Button variant="secondary" size="sm" disabled={signingOut} onClick={handleSignOut}>
            <LogOut size={16}/>{signingOut ? "Signing out..." : "Sign out"}
          </Button>
        </div> : !PREVIEW_MODE && <Button to="/login" onClick={close}><LogIn size={16}/> Log in</Button>}
      </nav>
    </div>
  </header>;
}
