import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../lib/api";

const statusColor = {
  pending: "bg-yellow-100 text-yellow-800",
  shortlisted: "bg-green-100 text-green-800",
  rejected: "bg-red-100 text-red-800",
  accepted: "bg-blue-100 text-blue-800",
};

function Dashboard() {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const load = async () => {
      try {
        setApplications(await apiFetch("/api/applications/me"));
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) return <p className="p-8">Loading...</p>;
  if (error) return <p className="p-8 text-red-400">{error}</p>;

  return (
    <div className="max-w-3xl mx-auto p-6">
      <h1 className="text-3xl font-bold mb-6">My Applications</h1>

      {applications.length === 0 && (
        <p>
          You haven't applied yet.{" "}
          <Link to="/jobs" className="text-purple-300 underline">Browse jobs</Link>
        </p>
      )}

      <div className="space-y-3">
        {applications.map((app) => (
          <div key={app._id} className="bg-white text-gray-900 rounded-xl p-4 flex justify-between items-center">
            <div>
              <h3 className="font-bold">{app.job?.title}</h3>
              <p className="text-sm text-gray-600">{app.job?.company}</p>
              <p className="text-xs text-gray-500">
                Applied on {new Date(app.createdAt).toLocaleDateString()}
              </p>
            </div>
            <span className={`px-3 py-1 rounded-full text-sm ${statusColor[app.status]}`}>
              {app.status}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default Dashboard;