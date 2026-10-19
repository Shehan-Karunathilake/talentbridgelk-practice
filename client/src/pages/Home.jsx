import { Link } from "react-router-dom";

function Home() {
  return (
    <section className="text-center py-24 px-4">
      <h1 className="text-4xl md:text-5xl font-bold mb-3">Meet Talentbridge LK</h1>
      <p className="opacity-80 mb-8">Search for better intern or job and learn to qualified</p>
      <Link
        to="/jobs"
        className="bg-white text-gray-900 px-6 py-3 rounded-full font-semibold hover:bg-purple-200"
      >
        Browse Jobs
      </Link>
    </section>
  );
}

export default Home;