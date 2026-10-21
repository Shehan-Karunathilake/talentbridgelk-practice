import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";

const emptyForm = {
  title: "",
  company: "",
  location: "",
  type: "internship",
  stipend: "",
  skills: "",
};

function EmployerDashboard() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [refresh, setRefresh] = useState(0); // වෙනස් වූ විට jobs නැවත ගනී

  const [selectedJob, setSelectedJob] = useState(null);
  const [applications, setApplications] = useState([]);

  // Jobs ගැනීම (async function එක effect ඇතුළේම)
  useEffect(() => {
    const load = async () => {
      try {
        const data = await apiFetch("/api/employer/jobs");
        setJobs(data);
        setError("");
      } catch (err) {
        setError(err.message || "Unable to load jobs.");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [refresh]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  // Job post කිරීම
  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");

    try {
      await apiFetch("/api/employer/jobs", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          stipend: form.stipend ? Number(form.stipend) : undefined,
          skills: form.skills
            .split(",")
            .map((skill) => skill.trim())
            .filter(Boolean),
        }),
      });

      setForm(emptyForm);
      setMessage("Job posted ✔");
      setRefresh((n) => n + 1);
    } catch (err) {
      setError(err.message || "Unable to post job.");
    }
  };

  // Applicants බැලීම
  const viewApplicants = async (job) => {
    try {
      setSelectedJob(job);
      const data = await apiFetch(`/api/employer/jobs/${job._id}/applications`);
      setApplications(data);
    } catch (err) {
      setError(err.message);
    }
  };

  // Shortlist / Reject
  const updateStatus = async (appId, status) => {
    try {
      await apiFetch(`/api/employer/applications/${appId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      viewApplicants(selectedJob);
    } catch (err) {
      setError(err.message);
    }
  };

  // Job මැකීම
  const deleteJob = async (id) => {
    if (!window.confirm("Delete this job and its applications?")) return;
    try {
      await apiFetch(`/api/employer/jobs/${id}`, { method: "DELETE" });
      if (selectedJob?._id === id) setSelectedJob(null);
      setRefresh((n) => n + 1);
    } catch (err) {
      setError(err.message);
    }
  };

  const inputClass = "w-full p-3 rounded text-gray-900 bg-white";

  if (loading) return <p className="p-8">Loading employer dashboard...</p>;

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Employer Dashboard</h1>
        <p className="text-slate-300">Post and manage your listings.</p>
      </div>

      {/* Post job form */}
      <form onSubmit={handleSubmit} className="bg-slate-800 p-6 rounded-xl space-y-4">
        <div className="grid md:grid-cols-2 gap-4">
          <input name="title" value={form.title} onChange={handleChange} required placeholder="Job title" className={inputClass} />
          <input name="company" value={form.company} onChange={handleChange} required placeholder="Company" className={inputClass} />
          <input name="location" value={form.location} onChange={handleChange} required placeholder="Location" className={inputClass} />
          <select name="type" value={form.type} onChange={handleChange} className={inputClass}>
            <option value="internship">Internship</option>
            <option value="job">Job</option>
            <option value="part-time">Part-time</option>
          </select>
          <input name="stipend" type="number" value={form.stipend} onChange={handleChange} placeholder="Stipend (Rs.)" className={inputClass} />
          <input name="skills" value={form.skills} onChange={handleChange} placeholder="Skills (comma separated)" className={inputClass} />
        </div>

        {error && <p className="text-sm text-red-300">{error}</p>}
        {message && <p className="text-sm text-green-300">{message}</p>}

        <button className="bg-purple-700 hover:bg-purple-800 rounded-full px-5 py-2 font-semibold">
          Post job
        </button>
      </form>

      {/* My jobs */}
      <div className="space-y-3">
        <h2 className="text-2xl font-bold">Your jobs</h2>
        {jobs.length === 0 ? (
          <p className="text-slate-300">No jobs posted yet.</p>
        ) : (
          jobs.map((job) => (
            <div key={job._id} className="bg-slate-800 p-4 rounded-xl">
              <div className="flex justify-between items-center gap-4">
                <div>
                  <h3 className="font-semibold text-lg">{job.title}</h3>
                  <p className="text-slate-300">{job.company} • {job.location}</p>
                  <p className="text-sm text-slate-300">
                    {job.stipend ? `Rs. ${job.stipend.toLocaleString()}` : "Stipend not specified"}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => viewApplicants(job)}
                    className="bg-purple-700 hover:bg-purple-800 px-3 py-1 rounded-full text-sm"
                  >
                    Applicants
                  </button>
                  <button
                    onClick={() => deleteJob(job._id)}
                    className="bg-red-600 hover:bg-red-700 px-3 py-1 rounded-full text-sm"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Applicants */}
      {selectedJob && (
        <div className="space-y-3">
          <h2 className="text-2xl font-bold">Applicants for {selectedJob.title}</h2>
          {applications.length === 0 && <p className="text-slate-300">No applicants yet.</p>}
          {applications.map((app) => (
            <div key={app._id} className="bg-white text-gray-900 rounded-xl p-3 flex items-center justify-between">
              <div>
                <p className="font-semibold">{app.studentEmail}</p>
                <p className="text-sm text-gray-600">Status: {app.status}</p>
                {app.resumeLink && (
                  <a
                    href={app.resumeLink}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sm text-purple-700 underline"
                  >
                    View CV
                  </a>
                )}
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => updateStatus(app._id, "shortlisted")}
                  className="bg-green-600 text-white px-3 py-1 rounded-full text-sm"
                >
                  Shortlist
                </button>
                <button
                  onClick={() => updateStatus(app._id, "rejected")}
                  className="bg-red-600 text-white px-3 py-1 rounded-full text-sm"
                >
                  Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default EmployerDashboard;