import { Link } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import Brand from "./Brand";
import { PREVIEW_MODE } from "../lib/previewMode";

export default function Footer() {
  const { role, user } = useAuth();
  const account = {student:["/profile","My profile"],employer:["/employer","Employer dashboard"],admin:["/admin","Admin dashboard"]}[role] || ["/login", user ? "Account setup" : "Log in"];
  return <footer className="tb-footer"><div className="wrap">
    <Brand/>
    <nav aria-label="Footer">
      <Link to="/jobs">Jobs & Interns</Link><Link to={role==="student"?"/roadmap":"/paths"}>Roadmap</Link>
      <Link to="/about">About</Link><Link to="/faq">Help & FAQ</Link>
      {!PREVIEW_MODE && <Link to={account[0]}>{account[1]}</Link>}
    </nav>
    <small>© {new Date().getFullYear()} TalentBridge LK · Built by students of The Open University of Sri Lanka.</small>
  </div></footer>;
}
