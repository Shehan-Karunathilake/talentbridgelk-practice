import { Link } from "react-router-dom";
import { useTitle } from "../lib/useTitle";
import Button from "../components/ui/Button";

function NotFound() {
  useTitle("Page not found");

  return (
    <div className="text-center py-28 px-4">
      <p className="text-7xl font-bold text-brand-400">404</p>
      <h1 className="text-2xl font-semibold mt-4">Page not found</h1>
      <p className="text-muted mt-2">The page you are looking for does not exist.</p>
      <Link to="/" className="inline-block mt-6">
        <Button>Back to home</Button>
      </Link>
    </div>
  );
}

export default NotFound;