import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Briefcase, Users, Trash2, FileText, Clock, CheckCircle2, XCircle, Inbox } from "lucide-react";
import { apiFetch } from "../lib/api";
import { openCv } from "../lib/openCv";
import { useTitle } from "../lib/useTitle";
import Card from "../components/ui/Card";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import Input from "../components/ui/Input";
import Tabs from "../components/ui/Tabs";
import StatCard from "../components/ui/StatCard";
import EmptyState from "../components/EmptyState";
import { statusTone } from "../components/ui/statusTone";

const emptyForm = { title: "", company: "", location: "", type: "internship", stipend: "", skills: "" };
const selectClass = "w-full px-4 py-2.5 rounded-lg bg-surface-2 border border-border text-text";

function EmployerDashboard() {
  useTitle("Employer Dashboard");
  const [tab, setTab] = useState("jobs");
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(emptyForm);
  const [refresh, setRefresh] = useState(0);

  const [selectedJob, setSelectedJob] = useState(null);
  const [applications, setApplications] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all");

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

  const handleChange = (e) => setForm((c) => ({ ...c, [e.target.name]: e.target.value }));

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
      setTab("jobs");
    } catch (err) {
      toast.error(err.message || "Unable to post job");
    }
  };

  const viewApplicants = async (job) => {
    try {
      setSelectedJob(job);
      setStatusFilter("all");
      setApplications(await apiFetch(`/api/employer/jobs/${job._id}/applications`));
      setTab("applicants");
    } catch (err) {
      toast.error(err.message);
    }
  };

  const updateStatus = async (appId, status) => {
    try {
      await apiFetch(`/api/employer/applications/${appId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      toast.success(`Marked as ${status}`);
      setApplications(await apiFetch(`/api/employer/jobs/${selectedJob._id}/applications`));
    } catch (err) {
      toast.error(err.message);
    }
  };

  const deleteJob = async (id) => {
    if (!window.confirm("Permanently delete this job and all its applications? It will also disappear from students’ saved jobs. This cannot be undone.")) return;
    try {
      await apiFetch(`/api/employer/jobs/${id}`, { method: "DELETE" });
      if (selectedJob?._id === id) {
        setSelectedJob(null);
        setApplications([]);
      }
      toast.success("Job deleted");
      setRefresh((n) => n + 1);
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (loading) return <p className="p-8 text-muted">Loading employer dashboard...</p>;

  const count = (s) => applications.filter((a) => a.status === s).length;
  const visibleApps = statusFilter === "all" ? applications : applications.filter((a) => a.status === statusFilter);

  const tabs = [
    { id: "jobs", label: "My jobs", count: jobs.length },
    { id: "post", label: "Post a job" },
    { id: "applicants", label: "Applicants", count: selectedJob ? applications.length : undefined },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Employer Dashboard</h1>
        <p className="text-muted">Post jobs and manage applicants.</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard icon={Briefcase} label="Jobs posted" value={jobs.length} />
        <StatCard icon={Clock} label="Pending (selected job)" value={count("pending")} color="text-warning" />
        <StatCard icon={CheckCircle2} label="Shortlisted" value={count("shortlisted")} color="text-success" />
        <StatCard icon={XCircle} label="Rejected" value={count("rejected")} color="text-danger" />
      </div>

      <Tabs tabs={tabs} active={tab} onChange={setTab} />

      {tab === "jobs" && (
        <div className="space-y-3">
          {jobs.length === 0 ? (
            <EmptyState
              icon={Briefcase}
              title="No jobs posted yet"
              text="Post your first job to start receiving applicants."
              action={<Button onClick={() => setTab("post")}>Post a job</Button>}
            />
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
      )}

      {tab === "post" && (
        <Card>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid md:grid-cols-2 gap-4">
              <Input id="title" name="title" label="Job title" required value={form.title} onChange={handleChange} />
              <Input id="company" name="company" label="Company" required value={form.company} onChange={handleChange} />
              <Input id="location" name="location" label="Location" required value={form.location} onChange={handleChange} />
              <div>
                <label htmlFor="type" className="block text-sm font-medium text-muted mb-1.5">Type</label>
                <select id="type" name="type" value={form.type} onChange={handleChange} className={selectClass}>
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
      )}

      {tab === "applicants" &&
        (!selectedJob ? (
          <EmptyState icon={Inbox} title="Select a job" text="Choose a job from 'My jobs' to see its applicants." />
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold">Applicants for {selectedJob.title}</h2>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-lg bg-surface-2 border border-border text-text text-sm"
                aria-label="Filter by status"
              >
                <option value="all">All statuses</option>
                <option value="pending">Pending</option>
                <option value="shortlisted">Shortlisted</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>

            {visibleApps.length === 0 && (
              <EmptyState icon={Inbox} title="No applicants" text="Nobody matches this view yet." />
            )}

            {visibleApps.map((app) => (
              <Card key={app._id} className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="font-semibold">{app.studentEmail}</p>
                  <div className="flex items-center gap-3 mt-1">
                    <Badge tone={statusTone[app.status]}>{app.status}</Badge>
                    {app.resumeLink && (
                      <button
                        type="button"
                        onClick={() => openCv(`/api/employer/applications/${app._id}/cv`)}
                        className="inline-flex items-center gap-1 text-sm text-brand-400 hover:underline"
                      >
                        <FileText size={14} /> View CV
                      </button>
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
        ))}
    </div>
  );
}

export default EmployerDashboard;