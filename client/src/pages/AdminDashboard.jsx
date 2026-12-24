import { useState } from "react";
import toast from "react-hot-toast";
import { Users, Briefcase, FileText, Trash2, Search } from "lucide-react";
import { apiFetch } from "../lib/api";
import { requireRecords } from "../lib/remoteData";
import { useRemoteData } from "../lib/useRemoteData";
import LoadState from "../components/LoadState";
import { useTitle } from "../lib/useTitle";
import Card from "../components/ui/Card";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import Tabs from "../components/ui/Tabs";
import StatCard from "../components/ui/StatCard";

const roleTone = { student: "info", employer: "brand", admin: "warning" };

async function loadAdmin(signal) {
  const [stats, jobs, users] = await Promise.all([
    apiFetch("/api/admin/stats", { signal }),
    apiFetch("/api/admin/jobs", { signal }),
    apiFetch("/api/admin/users", { signal }),
  ]);
  if (!stats || !["users", "jobs", "applications"].every(key => Number.isFinite(stats[key]))) {
    throw new Error("Invalid dashboard statistics");
  }
  return { stats, jobs: requireRecords(jobs), users: requireRecords(users) };
}

function AdminDashboard() {
  useTitle("Admin Dashboard");
  const [tab, setTab] = useState("jobs");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const { status, data, retry } = useRemoteData("admin", loadAdmin);
  if (status !== "ready") return <div className="px-4"><LoadState status={status} label="admin dashboard" onRetry={retry} /></div>;
  const { stats, jobs, users } = data;

  const deleteJob = async (id) => {
    if (busy || !window.confirm("Permanently delete this job and all its applications? It will also disappear from students’ saved jobs. This cannot be undone.")) return;
    setBusy(true);
    try {
      await apiFetch(`/api/admin/jobs/${id}`, { method: "DELETE" });
      toast.success("Job deleted");
    } catch {
      toast.error("Could not confirm deletion. Refreshing the list.");
    } finally {
      retry();
      setBusy(false);
    }
  };

  const q = query.toLowerCase();
  const shownJobs = jobs.filter((j) => `${j.title} ${j.company}`.toLowerCase().includes(q));
  const shownUsers = users.filter((u) => (u.email || "").toLowerCase().includes(q));

  const tabs = [
    { id: "jobs", label: "Jobs", count: jobs.length },
    { id: "users", label: "Users", count: users.length },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Admin Dashboard</h1>
        <p className="text-muted">Monitor and moderate the platform.</p>
      </div>

      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <StatCard icon={Users} label="Users" value={stats.users} />
          <StatCard icon={Briefcase} label="Jobs" value={stats.jobs} color="text-success" />
          <StatCard icon={FileText} label="Applications" value={stats.applications} color="text-warning" />
        </div>
      )}

      <Tabs tabs={tabs} active={tab} onChange={next => { setTab(next); setQuery(""); }} />

      <div className="relative">
        <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={tab === "jobs" ? "Search jobs or companies" : "Search users by email"}
          aria-label="Search"
          className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-surface-2 border border-border text-text placeholder:text-muted/70 focus:border-brand-500 focus:outline-none"
        />
      </div>

      {tab === "jobs" && (
        <div className="space-y-3">
          {shownJobs.length === 0 && <Card className="text-center text-muted">No jobs found.</Card>}
          {shownJobs.map((job) => (
            <Card key={job._id} className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 break-words">
                <p className="font-semibold">{job.title}</p>
                <p className="text-sm text-muted">{job.company}</p>
                <div className="mt-2"><Badge tone="brand">{job.type}</Badge></div>
              </div>
              <Button size="sm" variant="danger" disabled={busy} onClick={() => deleteJob(job._id)}>
                <Trash2 size={16} /> Delete
              </Button>
            </Card>
          ))}
        </div>
      )}

      {tab === "users" && (
        <div className="space-y-3">
          {shownUsers.length === 0 && <Card className="text-center text-muted">No users found.</Card>}
          {shownUsers.map((u) => (
            <Card key={u._id} className="flex items-center justify-between gap-3 !p-4">
              <span className="truncate">{u.email}</span>
              <Badge tone={roleTone[u.role]}>{u.role}</Badge>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export default AdminDashboard;