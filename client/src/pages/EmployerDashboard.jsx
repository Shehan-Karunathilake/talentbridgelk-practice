import { modes, categories } from "../lib/listingOptions";
import { useCallback, useState } from "react";
import toast from "react-hot-toast";
import { Briefcase, Users, Trash2, FileText, Clock, CheckCircle2, XCircle, Inbox } from "lucide-react";
import { apiFetch } from "../lib/api";
import { requireRecords, normalizeJobForm } from "../lib/remoteData";
import { useRemoteData } from "../lib/useRemoteData";
import LoadState from "../components/LoadState";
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

const emptyForm = { workMode: "", category: "", title: "", company: "", location: "", type: "internship", stipend: "", skills: "" };
const selectClass = "w-full px-4 py-2.5 rounded-lg bg-surface-2 border border-border text-text";

const loadJobs = async signal => requireRecords(await apiFetch("/api/employer/jobs", { signal }));

function EmployerDashboard() {
  useTitle("Employer Dashboard");
  const [query,setQuery]=useState("");
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState("jobs");
  const jobsRequest = useRemoteData("employer-jobs", loadJobs);
  const jobs = jobsRequest.data || [];
  const [form, setForm] = useState(emptyForm);

  const [selectedJob, setSelectedJob] = useState(null);
  const [statusFilter, setStatusFilter] = useState("all");

  const selectedId = jobs.find(job => job._id === selectedJob?._id)?._id;
  const loadApplicants = useCallback(async signal =>
    requireRecords(await apiFetch(`/api/employer/jobs/${selectedId}/applications`, { signal })), [selectedId]);
  const applicantsRequest = useRemoteData(selectedId, loadApplicants, { enabled: !!selectedId });
  const applications = applicantsRequest.data || [];
  const applicantsReady = applicantsRequest.status === "ready";

  const handleChange = (e) => setForm((c) => ({ ...c, [e.target.name]: e.target.value }));

  const editJob = (job) => {
    setEditing(job._id);
    setForm({
      workMode: job.workMode || "", category: job.category || "",
      title: job.title, company: job.company, location: job.location ?? "",
      type: job.type, stipend: job.stipend ?? "", skills: (Array.isArray(job.skills) ? job.skills : []).join(", "),
    });
    setTab("post");
  };

  const closeJob = async (job) => {
    if (busy || !window.confirm("Close this job? Existing applications stay available for review. This cannot be reopened here.")) return;
    setBusy(true);
    try {
      const closed = await apiFetch("/api/employer/jobs/" + job._id + "/close", { method: "PATCH" });
      if (selectedJob?._id === job._id) setSelectedJob(closed);
      toast.success("Job closed");
    } catch {
      toast.error("Could not confirm job closure. Refreshing jobs.");
    } finally {
      jobsRequest.retry();
      setBusy(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    let payload;
    try {
      payload = { ...normalizeJobForm(form, !!editing), workMode: form.workMode, category: form.category };
    } catch (error) {
      toast.error(error.message);
      return;
    }
    setBusy(true);
    try {
      const result = await apiFetch(editing ? "/api/employer/jobs/" + editing : "/api/employer/jobs", {
        method: editing ? "PATCH" : "POST",
        body: JSON.stringify(payload),
      });
      setForm(emptyForm);
      if (editing && selectedJob?._id === editing) setSelectedJob(result);
      setEditing(null);
      toast.success(editing ? "Job updated" : "Job posted!");
      jobsRequest.retry();
      setQuery("");
      setTab("jobs");
    } catch (err) {
      toast.error(err.message || "Could not confirm job save. Check My jobs before trying again.");
    } finally {
      setBusy(false);
    }
  };

  const viewApplicants = (job) => {
    if (busy || !job) return;
    if (selectedId === job._id) applicantsRequest.retry();
    setSelectedJob(job);
    setStatusFilter("all");
    setTab("applicants");
  };

  const updateStatus = async (appId, status) => {
    if (busy || !applicantsReady) return;
    if (status !== "shortlisted" && !window.confirm("Mark as " + status + "? This decision is final.")) return;
    setBusy(true);
    try {
      await apiFetch(`/api/employer/applications/${appId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      toast.success(`Marked as ${status}`);
    } catch {
      toast.error("Could not confirm decision. Refreshing applicants.");
    } finally {
      applicantsRequest.retry();
      setBusy(false);
    }
  };

  const deleteJob = async (id) => {
    if (busy || !window.confirm("Permanently delete this job and all its applications? It will also disappear from students’ saved jobs. This cannot be undone.")) return;
    setBusy(true);
    try {
      await apiFetch(`/api/employer/jobs/${id}`, { method: "DELETE" });
      if (selectedJob?._id === id) {
        setSelectedJob(null);
      }
      toast.success("Job deleted");
    } catch {
      toast.error("Could not confirm deletion. Refreshing jobs.");
    } finally {
      jobsRequest.retry();
      setBusy(false);
    }
  };

  if (jobsRequest.status !== "ready") return <div className="px-4"><LoadState status={jobsRequest.status} label="employer dashboard" onRetry={jobsRequest.retry} /></div>;

  const count = (s) => applicantsReady ? applications.filter(a => a.status === s).length : "—";
  const visibleApps = statusFilter === "all" ? applications : applications.filter((a) => a.status === statusFilter);

  const filtered=jobs.filter(j=>[j.title,j.company,j.location].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  const tabs = [
    { id: "jobs", label: "My jobs", count: jobs.length },
    ...(tab==="post"?[{id:"post",label:editing?"Edit job":"New job"}]:[]),
    { id: "applicants", label: "Applicants", count: applicantsReady ? applications.length : undefined },
  ];

  return (
    <div className="wrap page desk space-y-6">
      <div className="desk-header"><div>
        <h1>Employer <em>dashboard</em></h1>
        <p className="text-muted">Post jobs and manage applicants.</p></div>
        {tab!=="post"&&<Button disabled={busy} onClick={()=>setTab("post")}>+ Post a job</Button>}
      </div>

      {tab!=="applicants"?<div className="metrics admin-metrics">
        <StatCard icon={Briefcase} label="Jobs posted" value={jobs.length}/>
        <StatCard icon={CheckCircle2} label="Open" value={jobs.filter(j=>j.isOpen).length} color="text-success"/>
        <StatCard icon={XCircle} label="Closed" value={jobs.filter(j=>!j.isOpen).length} color="text-warning"/>
      </div>:<><select disabled={busy} className="vacancy-select" aria-label="Choose a vacancy" value={selectedId||""} onChange={e=>viewApplicants(jobs.find(j=>j._id===e.target.value))}>
        <option disabled value="">Select a vacancy</option>{jobs.map(j=><option key={j._id} value={j._id}>{j.title} · {j.location} · {j.isOpen?"Open":"Closed"}</option>)}
      </select><div className="metrics">
        <StatCard icon={Briefcase} label="Applicants" value={applicantsReady ? applications.length : "—"} />
        <StatCard icon={Clock} label="Pending" value={count("pending")} color="text-warning" />
        <StatCard icon={CheckCircle2} label="Shortlisted" value={count("shortlisted")} color="text-success" />
        <StatCard icon={CheckCircle2} label="Accepted" value={count("accepted")} color="text-info" />
        <StatCard icon={XCircle} label="Rejected" value={count("rejected")} color="text-danger" />
      </div></>}

      <Tabs tabs={tabs} active={tab} onChange={(next) => {
        if (busy) return;
        if (editing && next !== "post") {
          setEditing(null);
          setForm(emptyForm);
        }
        if(next==="applicants" && !selectedId && jobs.length) viewApplicants(jobs[0]);
        setTab(next);
      }} />

      {tab === "jobs" && (
        <div>
          {jobs.length>0&&<input type="search" className="desk-search" placeholder="Search jobs, companies or locations" aria-label="Search your jobs" value={query} onChange={e=>setQuery(e.target.value)}/>}
          <div className="records">
          {jobs.length === 0 ? (
            <EmptyState
              icon={Briefcase}
              title="No jobs posted yet"
              text="Post your first job to start receiving applicants."
              action={<Button onClick={() => setTab("post")}>Post a job</Button>}
            />
          ) : (
            filtered.length===0?<Card>No matching jobs.</Card>:filtered.map((job) => (
              <Card key={job._id} className="flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0 break-words">
                  <h3 className="font-semibold text-lg">{job.title}</h3>
                  <p className="text-sm text-muted">{job.company} • {job.location}</p>
                  <div className="flex flex-wrap gap-2 mt-2">
                    <Badge tone="brand">{job.type}</Badge>
                    <Badge tone={job.isOpen ? "success" : "neutral"}>{job.isOpen ? "Open" : "Closed"}</Badge>
                    <Badge>{Number.isFinite(job.stipend) ? `LKR ${job.stipend.toLocaleString("en-US")}` : "Pay not listed"}</Badge>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {job.isOpen && <>
                    <Button disabled={busy} size="sm" variant="secondary" onClick={() => editJob(job)}>Edit</Button>
                    <Button disabled={busy} size="sm" variant="secondary" onClick={() => closeJob(job)}>Close</Button>
                  </>}
                  <Button disabled={busy} size="sm" onClick={() => viewApplicants(job)}>
                    <Users size={16} /> Applicants
                  </Button>
                  <Button size="sm" variant="danger" disabled={busy} onClick={() => deleteJob(job._id)}>
                    <Trash2 size={16} /> Delete
                  </Button>
                </div>
              </Card>
            ))
          )}
        </div></div>
      )}

      {tab === "post" && (
        <Card>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid md:grid-cols-2 gap-4">
              <Input id="title" name="title" label="Job title" maxLength={150} required value={form.title} onChange={handleChange} disabled={busy} />
              <Input id="company" name="company" label="Company" maxLength={150} required value={form.company} onChange={handleChange} disabled={busy} />
              <Input id="location" name="location" label="Location" maxLength={150} required value={form.location} onChange={handleChange} disabled={busy} />
              <div>
                <label htmlFor="type" className="block text-sm font-medium text-muted mb-1.5">Type</label>
                <select id="type" name="type" value={form.type} onChange={handleChange} disabled={busy} className={selectClass}>
                  <option value="internship">Internship</option>
                  <option value="job">Job</option>
                  <option value="part-time">Part-time</option>
                </select>
              </div>
              <label className="field">Work mode<select name="workMode" value={form.workMode} onChange={handleChange} disabled={busy}><option value="">Not specified</option>{modes.map(m=><option key={m}>{m}</option>)}</select></label>
              <label className="field">Technology category<select name="category" value={form.category} onChange={handleChange} disabled={busy}><option value="">Not specified</option>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
              <Input id="stipend" name="stipend" label="Stipend (Rs.)" type="number" min="0" step="any" value={form.stipend} onChange={handleChange} disabled={busy} />
              <Input id="skills" name="skills" label="Skills (comma separated)" placeholder="React, HTML, CSS" value={form.skills} onChange={handleChange} disabled={busy} />
            </div>
            <Button type="submit" disabled={busy}>{busy ? "Saving..." : editing ? "Save changes" : "Post job"}</Button>
            <Button type="button" disabled={busy} variant="ghost" onClick={() => {
              setEditing(null);
              setForm(emptyForm);
              setTab("jobs");
            }}>Cancel</Button>
          </form>
        </Card>
      )}

      {tab === "applicants" &&
        (!selectedId ? (
          <EmptyState icon={Inbox} title="Select a job" text="Choose a job from 'My jobs' to see its applicants." />
        ) : !applicantsReady ? (
          <LoadState status={applicantsRequest.status} label="applicants" onRetry={applicantsRequest.retry} />
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold break-words min-w-0">Applicants for {selectedJob.title}</h2>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-lg bg-surface-2 border border-border text-text text-sm"
                aria-label="Filter by status"
              >
                <option value="all">All statuses</option>
                <option value="pending">Pending</option>
                <option value="shortlisted">Shortlisted</option>
                <option value="accepted">Accepted</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>

            {visibleApps.length === 0 && (
              <EmptyState icon={Inbox} title="No applicants" text="Nobody matches this view yet." />
            )}

            {visibleApps.map((app) => (
              <Card key={app._id} className="flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0 break-words">
                  <p className="font-semibold">{app.studentEmail}</p>
                  <div className="flex flex-wrap items-center gap-3 mt-1">
                    <Badge tone={statusTone[app.status]}>{app.status}</Badge>
                    {app.hasCv && (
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
                <div className="flex flex-wrap gap-2">
                  {app.status === "pending" && (
                    <Button disabled={busy} size="sm" variant="success" onClick={() => updateStatus(app._id, "shortlisted")}>Shortlist</Button>
                  )}
                  {app.status === "shortlisted" && (
                    <Button disabled={busy} size="sm" variant="success" onClick={() => updateStatus(app._id, "accepted")}>Accept</Button>
                  )}
                  {["pending", "shortlisted"].includes(app.status) && (
                    <Button disabled={busy} size="sm" variant="danger" onClick={() => updateStatus(app._id, "rejected")}>Reject</Button>
                  )}
                </div>
              </Card>
            ))}
          </div>
        ))}
    </div>
  );
}

export default EmployerDashboard;