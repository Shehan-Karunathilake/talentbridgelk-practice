import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Users, Trash2, FileText } from "lucide-react";
import { apiFetch } from "../lib/api";
import Card from "../components/ui/Card";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import Input from "../components/ui/Input";
import { statusTone } from "../components/ui/statusTone";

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
  const [form, setForm] = useState(emptyForm);
  const [refresh, setRefresh] = useState(0);

  const [selectedJob, setSelectedJob] = useState(null);
  const [applications, setApplications] = useState([]);

  // Jobs ගැනීම
  useEffect(() => {
    const load = async () => {
      try {
        setJobs(await apiFetch("/api/employer/jobs"));
      } catch (err) {
        toast.error(err.message || "Unable to load jobs");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [refresh]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  // Job post කිරීම
  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await apiFetch("/api/employer/jobs", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          stipend: form.stipend ? Number(form.stipend) : undefined,
          skills: form.skills.split(",").map((s) => s.trim()).filter(Boolean),
        }),
      });
      setForm(emptyForm);
      toast.success("Job posted!");
      setRefresh((n) => n + 1);
    } catch (err) {
      toast.error(err.message || "Unable to post job");
    }
  };

  // Applicants බැලීම
  const viewApplicants = async (job) => {
    try {
      setSelectedJob(job);
      setApplications(await apiFetch(`/api/employer/jobs/${job._id}/applications`));
    } catch (err) {
      toast.error(err.message);
    }
  };

  // Shortlist / Reject
  const updateStatus = async (appId, status) => {
    try {
      await apiFetch(`/api/employer/applications/${appId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      toast.success(`Marked as ${status}`);
      viewApplicants(selectedJob);
    } catch (err) {
      toast.error(err.message);
    }
  };

  // Job මැකීම
  const deleteJob = async (id) => {
    if (!window.confirm("Delete this job and its applications?")) return;
    try {
      await apiFetch(`/api/employer/jobs/${id}`, { method: "DELETE" });
      if (selectedJob?._id === id) setSelectedJob(null);
      toast.success("Job deleted");
      setRefresh((n) => n + 1);
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (loading) return <p className="p-8 text-muted">Loading employer dashboard...</p>;

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Employer Dashboard</h1>
        <p className="text-muted">Post and manage your listings.</p>
      </div>

      {/* Post job */}
      <Card>
        <h2 className="text-xl font-semibold mb-4">Post a new job</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <Input id="title" name="title" label="Job title" required value={form.title} onChange={handleChange} />
            <Input id="company" name="company" label="Company" required value={form.company} onChange={handleChange} />
            <Input id="location" name="location" label="Location" required value={form.location} onChange={handleChange} />
            <div>
              <label htmlFor="type" className="block text-sm font-medium text-muted mb-1.5">Type</label>
              <select
                id="type"
                name="type"
                value={form.type}
                onChange={handleChange}
                className="w-full px-4 py-2.5 rounded-lg bg-surface-2 border border-border text-text"
              >
                <option value="internship">Internship</option>
                <option value="job">Job</option>
                <option value="part-time">Part-time</option>
              </select>
            </div>
            <Input id="stipend" name="stipend" label="Stipend (Rs.)" type="number" value={form.stipend} onChange={handleChange} />
            <Input id="skills" name="skills" label="Skills (comma separated)" placeholder="React, HTML, CSS" value={form.skills} onChange={handleChange} />
          </div>
          <Button>Post job</Button>
        </form>
      </Card>

      {/* My jobs */}
      <div className="space-y-3">
        <h2 className="text-2xl font-bold">Your jobs</h2>
        {jobs.length === 0 ? (
          <Card className="text-center text-muted">No jobs posted yet.</Card>
        ) : (
          jobs.map((job) => (
            <Card key={job._id} className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="font-semibold text-lg">{job.title}</h3>
                <p className="text-sm text-muted">{job.company} • {job.location}</p>
                <div className="flex gap-2 mt-2">
                  <Badge tone="brand">{job.type}</Badge>
                  <Badge>{job.stipend ? `Rs. ${job.stipend.toLocaleString()}` : "No stipend"}</Badge>
                </div>
              </div>
              <div className="flex gap-2">
                <Button size="sm" onClick={() => viewApplicants(job)}>
                  <Users size={16} /> Applicants
                </Button>
                <Button size="sm" variant="danger" onClick={() => deleteJob(job._id)}>
                  <Trash2 size={16} /> Delete
                </Button>
              </div>
            </Card>
          ))
        )}
      </div>

      {/* Applicants */}
      {selectedJob && (
        <div className="space-y-3">
          <h2 className="text-2xl font-bold">Applicants for {selectedJob.title}</h2>
          {applications.length === 0 && <Card className="text-center text-muted">No applicants yet.</Card>}
          {applications.map((app) => (
            <Card key={app._id} className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="font-semibold">{app.studentEmail}</p>
                <div className="flex items-center gap-3 mt-1">
                  <Badge tone={statusTone[app.status]}>{app.status}</Badge>
                  {app.resumeLink && (
                    <a
                      href={app.resumeLink}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-sm text-brand-400 hover:underline"
                    >
                      <FileText size={14} /> View CV
                    </a>
                  )}
                </div>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="success" onClick={() => updateStatus(app._id, "shortlisted")}>
                  Shortlist
                </Button>
                <Button size="sm" variant="danger" onClick={() => updateStatus(app._id, "rejected")}>
                  Reject
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export default EmployerDashboard;