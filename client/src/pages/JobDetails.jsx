import { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { apiFetch, API } from "../lib/api";

function JobDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [job, setJob] = useState(null);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState("");
  const [applied, setApplied] = useState(false);
  const [applying, setApplying] = useState(false);
  const [gap, setGap] = useState(null);

  // Job විස්තර ගැනීම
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

  // Skill gap (login වී ඇති විට පමණක්)
  useEffect(() => {
    if (!user) return;
    apiFetch(`/api/roadmap/${id}`)
      .then(setGap)
      .catch(() => setGap(null));
  }, [id, user]);

  // Apply කිරීම
  const handleApply = async () => {
    if (!user) {
      navigate("/login");
      return;
    }

    try {
      setApplying(true);
      setMessage("");
      await apiFetch("/api/applications", {
        method: "POST",
        body: JSON.stringify({ jobId: id }),
      });
      setApplied(true);
      setMessage("Applied successfully ✔");
    } catch (err) {
      setMessage(err.message);
    } finally {
      setApplying(false);
    }
  };

  if (error) return <p className="p-8 text-red-400">{error}</p>;
  if (!job) return <p className="p-8">Loading...</p>;

  return (
    <div className="max-w-3xl mx-auto p-6">
      <Link to="/jobs" className="text-purple-300 hover:underline">
        ← Back to jobs
      </Link>

      <h1 className="text-3xl font-bold mt-4">{job.title}</h1>
      <p className="opacity-80 mt-1">
        {job.company} • {job.location}
      </p>

      <span className="inline-block mt-3 text-xs bg-purple-100 text-purple-800 px-2 py-1 rounded-full">
        {job.type}
      </span>

      <p className="mt-4 font-semibold">
        {job.stipend
          ? `Rs. ${job.stipend.toLocaleString()}`
          : "Stipend not specified"}
      </p>

      <h2 className="text-xl font-bold mt-6 mb-2">Required skills</h2>
      <div className="flex flex-wrap gap-2">
        {job.skills?.map((s) => (
          <span key={s} className="bg-white/10 px-3 py-1 rounded-full text-sm">
            {s}
          </span>
        ))}
      </div>

      {/* Skill match සහ roadmap */}
      {gap && (
        <div className="mt-8 bg-slate-800 rounded-xl p-5">
          <h2 className="text-xl font-bold">
            Your skill match: {gap.matchPercent}%
          </h2>

          <div className="w-full bg-slate-700 rounded-full h-3 mt-3">
            <div
              className="bg-green-500 h-3 rounded-full"
              style={{ width: `${gap.matchPercent}%` }}
            />
          </div>

          {gap.matched.length > 0 && (
            <p className="mt-3 text-green-300">
              ✔ You have: {gap.matched.join(", ")}
            </p>
          )}

          {gap.missing.length > 0 && (
            <div className="mt-3">
              <p className="font-semibold">📚 Skills to learn (your roadmap):</p>
              <ul className="list-disc ml-6 mt-1 space-y-1">
                {gap.missing.map((m) => (
                  <li key={m.skill}>
                    {m.resource ? (
                      <a
                        href={m.resource.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-purple-300 underline"
                      >
                        {m.skill}
                      </a>
                    ) : (
                      m.skill
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <button
        onClick={handleApply}
        disabled={applied || applying}
        className="mt-8 bg-purple-700 hover:bg-purple-800 disabled:opacity-50 px-6 py-3 rounded-full font-semibold"
      >
        {applied ? "Applied ✔" : applying ? "Applying..." : "Apply Now"}
      </button>

      {message && <p className="mt-3 text-yellow-300">{message}</p>}
    </div>
  );
}

export default JobDetails;