import { Link } from "react-router-dom";
import { Briefcase } from "lucide-react";

function Footer() {
  return (
    <footer className="border-t border-border bg-surface mt-20">
      <div className="max-w-6xl mx-auto px-4 py-10 grid gap-8 md:grid-cols-3">
        <div>
          <Link to="/" className="flex items-center gap-2 text-lg font-bold">
            <span className="bg-brand-600 p-1.5 rounded-lg">
              <Briefcase size={18} />
            </span>
            Talentbridge<span className="text-brand-400">LK</span>
          </Link>
          <p className="text-sm text-muted mt-3">
            Bridging the gap between academic learning and career success.
          </p>
        </div>

        <div>
          <h3 className="font-semibold mb-3">Explore</h3>
          <ul className="space-y-2 text-sm text-muted">
            <li><Link to="/jobs" className="hover:text-text">Jobs / Interns</Link></li>
            <li><Link to="/about" className="hover:text-text">About us</Link></li>
            <li><Link to="/faq" className="hover:text-text">FAQ</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="font-semibold mb-3">Account</h3>
          <ul className="space-y-2 text-sm text-muted">
            <li><Link to="/login" className="hover:text-text">Sign in / Register</Link></li>
            <li><Link to="/profile" className="hover:text-text">My Profile</Link></li>
          </ul>
        </div>
      </div>

      <div className="border-t border-border py-4 text-center text-xs text-muted">
        © 2026 TalentBridge LK. Built by students of The Open University of Sri Lanka.
      </div>
    </footer>
  );
}

export default Footer;