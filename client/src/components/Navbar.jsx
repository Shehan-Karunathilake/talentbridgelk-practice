import { Link, NavLink } from "react-router-dom";

const linkClass = ({ isActive }) =>
  isActive ? "text-purple-300 font-semibold" : "hover:text-purple-300";

function Navbar() {
  return (
    <header className="flex items-center justify-between p-4 px-8">
      <Link to="/" className="text-xl font-bold">Talentbridge LK</Link>
      <nav className="flex gap-6">
        <NavLink to="/" className={linkClass}>Home</NavLink>
        <NavLink to="/jobs" className={linkClass}>Jobs/Interns</NavLink>
      </nav>
      <button className="bg-white text-gray-900 px-5 py-2 rounded-full font-semibold">
        Sign in
      </button>
    </header>
  );
}

export default Navbar;