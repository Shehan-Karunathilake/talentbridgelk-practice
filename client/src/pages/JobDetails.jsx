import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";

const API = "http://localhost:5000";

function JobDetails() {
  const { id } = useParams();
  const [job, setJob] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch(`${API}/api/jobs/${id}`);
        if (!res.ok) throw new Error("Job not found");
        setJob(await res.json());
      } catch (err) {
        setError(err.message);
      }
    };
    load();
  }, [id]);

  if (error) return <p className="p-8 text-red-400">{error}</p>;
  if (!job) return <p className="p-8">Loading...</p>;

  return (
    <div className="max-w-3xl mx-auto p-6">
      <Link to="/jobs" className="text-purple-300 hover:underline">← Back to jobs</Link>
      <h1 className="text-3xl font-bold mt-4">{job.title}</h1>
      <p className="opacity-80 mt-1">{job.company} • {job.location}</p>
      <p className="mt-4 font-semibold">
        {job.stipend ? `Rs. ${job.stipend.toLocaleString()}` : "Stipend not specified"}
      </p>

      <h2 className="text-xl font-bold mt-6 mb-2">Required skills</h2>
      <div className="flex flex-wrap gap-2">
        {job.skills?.map((s) => (
          <span key={s} className="bg-white/10 px-3 py-1 rounded-full text-sm">{s}</span>
        ))}
      </div>

      <button className="mt-8 bg-purple-700 hover:bg-purple-800 px-6 py-3 rounded-full font-semibold">
        Apply Now
      </button>
    </div>
  );
}

export default JobDetails;