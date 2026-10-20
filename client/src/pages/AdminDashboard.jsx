import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";

function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [users, setUsers] = useState([]);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const load = async () => {
      try {
        const [s, j, u] = await Promise.all([
          apiFetch("/api/admin/stats"),
          apiFetch("/api/admin/jobs"),
          apiFetch("/api/admin/users"),
        ]);
        setStats(s);
        setJobs(j);
        setUsers(u);
      } catch (err) {
        setError(err.message);
      }
    };
    load();
  }, [refresh]);

  const deleteJob = async (id) => {
    if (!window.confirm("Delete this job?")) return;
    try {
      await apiFetch(`/api/admin/jobs/${id}`, { method: "DELETE" });
      setRefresh((n) => n + 1);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-8">
      <h1 className="text-3xl font-bold">Admin Dashboard</h1>
      {error && <p className="text-red-300">{error}</p>}

      {stats && (
        <div className="grid grid-cols-3 gap-4">
          {Object.entries(stats).map(([k, v]) => (
            <div key={k} className="bg-slate-800 rounded-xl p-4 text-center">
              <p className="text-3xl font-bold">{v}</p>
              <p className="capitalize text-slate-300">{k}</p>
            </div>
          ))}
        </div>
      )}

      <div>
        <h2 className="text-2xl font-bold mb-3">All jobs</h2>
        <div className="space-y-2">
          {jobs.map((job) => (
            <div key={job._id} className="bg-white text-gray-900 rounded-xl p-3 flex justify-between items-center">
              <div>
                <p className="font-semibold">{job.title}</p>
                <p className="text-sm text-gray-600">{job.company} • {job.type}</p>
              </div>
              <button onClick={() => deleteJob(job._id)} className="bg-red-600 text-white px-3 py-1 rounded-full text-sm">
                Delete
              </button>
            </div>
          ))}
        </div>
      </div>

      <div>
        <h2 className="text-2xl font-bold mb-3">Users</h2>
        <div className="space-y-2">
          {users.map((u) => (
            <div key={u._id} className="bg-slate-800 rounded-xl p-3 flex justify-between">
              <span>{u.email}</span>
              <span className="text-purple-300">{u.role}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default AdminDashboard;