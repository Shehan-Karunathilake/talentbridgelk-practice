import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Search, Map, ClipboardCheck, UserPlus, FileText, Rocket, ArrowRight } from "lucide-react";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";

const trending = ["DevOps Engineer", "Data Analyst", "Machine Learning", "Frontend Developer"];

const features = [
  { icon: Search, title: "Smart search", text: "Filter internships and jobs by title, type and location." },
  { icon: Map, title: "Career roadmap", text: "See which skills you are missing and where to learn them." },
  { icon: ClipboardCheck, title: "Track applications", text: "Follow every application from pending to shortlisted." },
];

const steps = [
  { icon: UserPlus, title: "1. Create your profile", text: "Add your skills and upload your CV." },
  { icon: Search, title: "2. Find opportunities", text: "Search internships and entry-level jobs." },
  { icon: FileText, title: "3. Apply in one click", text: "Your CV is sent to the employer instantly." },
  { icon: Rocket, title: "4. Grow your skills", text: "Follow your roadmap to qualify for dream roles." },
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
      <section className="text-center py-24 px-4 bg-gradient-to-b from-brand-700/30 to-transparent">
        <span className="inline-block text-xs font-medium text-brand-400 bg-brand-600/20 border border-brand-600/40 rounded-full px-3 py-1 mb-4">
          For Sri Lankan students & graduates
        </span>
        <h1 className="text-4xl md:text-6xl font-bold">
          Meet Talentbridge <span className="text-brand-400">LK</span>
        </h1>
        <p className="text-muted mt-4 max-w-xl mx-auto">
          Search for better internships and jobs, and learn exactly what you need to qualify.
        </p>

        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3 max-w-xl mx-auto mt-8">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find a job or internship"
            aria-label="Search jobs and internships"
            className="flex-1 min-w-0 px-5 py-3 rounded-lg bg-surface-2 border border-border text-text placeholder:text-muted/70 focus:border-brand-500 focus:outline-none"
          />
          <Button size="lg">
            <Search size={18} /> Search
          </Button>
        </form>
        <p className="text-xs text-muted mt-2">Ex: React internships</p>
      </section>

      {/* Trending */}
      <section className="max-w-6xl mx-auto px-4 py-10">
        <h2 className="text-xl font-semibold mb-4">Trending internships / jobs</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {trending.map((t) => (
            <Link
              key={t}
              to={`/jobs?search=${encodeURIComponent(t)}`}
              className="bg-surface border border-border rounded-xl p-4 text-center font-medium hover:border-brand-500 hover:text-brand-400 transition"
            >
              {t}
            </Link>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="max-w-6xl mx-auto px-4 py-10">
        <h2 className="text-2xl font-bold text-center mb-8">Why TalentBridge?</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {features.map(({ icon: Icon, title, text }) => (
            <Card key={title}>
              <div className="bg-brand-600/20 w-11 h-11 rounded-lg flex items-center justify-center mb-3">
                <Icon className="text-brand-400" size={22} />
              </div>
              <h3 className="font-semibold mb-1">{title}</h3>
              <p className="text-sm text-muted">{text}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="max-w-6xl mx-auto px-4 py-10">
        <h2 className="text-2xl font-bold text-center mb-8">How it works</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(({ icon: Icon, title, text }) => (
            <Card key={title} className="text-center">
              <Icon className="text-brand-400 mx-auto mb-3" size={28} />
              <h3 className="font-semibold mb-1">{title}</h3>
              <p className="text-sm text-muted">{text}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="max-w-4xl mx-auto px-4 py-10">
        <div className="bg-gradient-to-r from-brand-700 to-brand-500 rounded-2xl p-6 sm:p-10 text-center">
          <h2 className="text-2xl md:text-3xl font-bold">Ready to start your career journey?</h2>
          <p className="mt-2 text-white/80">Create a free account and find your first opportunity today.</p>
          <Button to="/login" className="mt-6" variant="secondary" size="lg">
            Get started <ArrowRight size={18} />
          </Button>
        </div>
      </section>
    </div>
  );
}

export default Home;