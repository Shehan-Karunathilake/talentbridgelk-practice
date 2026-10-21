import { useState, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";

const API = "http://localhost:5000";

function Jobs() {
  const [searchParams] = useSearchParams();

  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [type, setType] = useState("");
  const [location, setLocation] = useState("");

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const params = new URLSearchParams();
        if (search) params.set("search", search);
        if (type) params.set("type", type);
        if (location) params.set("location", location);

        const res = await fetch(`${API}/api/jobs?${params}`);
        if (!res.ok) throw new Error("Failed to load jobs");
        setJobs(await res.json());
        setError(null);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    const timer = setTimeout(load, 400); // ටයිප් කර නැවතුණාම පමණක් ඉල්ලන්න
    return () => clearTimeout(timer);
  }, [search, type, location]);

  return (
    <div className="max-w-5xl mx-auto p-6">
      <div className="flex flex-wrap gap-3 mb-6">
        <input
          className="flex-1 min-w-[200px] p-3 px-5 rounded-full text-gray-900 bg-white"
          placeholder="find any job or intern you want"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="p-3 rounded-full text-gray-900 bg-white"
          value={type}
          onChange={(e) => setType(e.target.value)}
        >
          <option value="">All types</option>
          <option value="internship">Internships</option>
          <option value="job">Jobs</option>
          <option value="part-time">Part-time</option>
        </select>
        <select
          className="p-3 rounded-full text-gray-900 bg-white"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
        >
          <option value="">All locations</option>
          <option value="Colombo">Colombo</option>
          <option value="Kandy">Kandy</option>
          <option value="Galle">Galle</option>
        </select>
      </div>

      {loading && <p>Loading jobs...</p>}
      {error && <p className="text-red-400">{error}</p>}
      {!loading && !error && jobs.length === 0 && <p>No jobs found.</p>}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {jobs.map((job) => (
          <Link
            key={job._id}
            to={`/jobs/${job._id}`}
            className="bg-white text-gray-900 rounded-xl p-5 hover:shadow-xl transition"
          >
            <h3 className="font-bold">{job.title}</h3>
            <p className="text-sm text-gray-600">
              {job.company} • {job.location}
            </p>
            <p className="mt-2 font-semibold">
              {job.stipend ? `Rs. ${job.stipend.toLocaleString()}` : "Not specified"}
            </p>
            <span className="inline-block mt-2 text-xs bg-purple-100 text-purple-800 px-2 py-1 rounded-full">
              {job.type}
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}

export default Jobs;