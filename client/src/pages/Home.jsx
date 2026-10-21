import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

const trending = ["DevOps Engineer", "Data Analyst", "Machine Learning", "Frontend Developer"];

const features = [
  { icon: "🔎", title: "Smart search", text: "Filter internships and jobs by type, location and skills." },
  { icon: "🗺️", title: "Career roadmap", text: "See which skills you are missing and where to learn them." },
  { icon: "📋", title: "Track applications", text: "Follow every application from pending to shortlisted." },
];

function Home() {
  const [query, setQuery] = useState("");
  const navigate = useNavigate();

  const handleSearch = (e) => {
    e.preventDefault();
    navigate(`/jobs?search=${encodeURIComponent(query)}`);
  };

  return (
    <div>
      {/* Hero */}
      <section className="text-center py-24 px-4 bg-gradient-to-b from-purple-900/40 to-transparent">
        <h1 className="text-4xl md:text-6xl font-bold mb-3">Meet Talentbridge LK</h1>
        <p className="opacity-80 mb-8">Search for better intern or job and learn to qualified</p>

        <form onSubmit={handleSearch} className="flex gap-3 max-w-xl mx-auto">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="find any job or intern you want"
            className="flex-1 p-3 px-5 rounded-full bg-white/10 border border-white/30 placeholder-white/60"
          />
          <button className="bg-white text-gray-900 px-6 rounded-full font-semibold hover:bg-purple-200">
            Search
          </button>
        </form>
        <p className="text-xs opacity-60 mt-2">Ex: React internships</p>
      </section>

      {/* Trending */}
      <section className="max-w-5xl mx-auto px-6 pb-12">
        <h2 className="text-xl font-semibold mb-4">Trending internships/jobs</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {trending.map((t) => (
            <Link
              key={t}
              to={`/jobs?search=${encodeURIComponent(t)}`}
              className="bg-white text-gray-900 rounded-xl p-4 text-center font-semibold hover:shadow-xl transition"
            >
              {t}
            </Link>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="max-w-5xl mx-auto px-6 pb-20 grid gap-4 md:grid-cols-3">
        {features.map((f) => (
          <div key={f.title} className="bg-slate-800 rounded-xl p-6">
            <div className="text-3xl mb-2">{f.icon}</div>
            <h3 className="font-bold mb-1">{f.title}</h3>
            <p className="text-sm text-slate-300">{f.text}</p>
          </div>
        ))}
      </section>

      <footer className="text-center text-sm opacity-60 pb-8">© 2026 TalentBridge LK</footer>
    </div>
  );
}

export default Home;