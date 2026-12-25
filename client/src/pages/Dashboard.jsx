import { useState } from "react";
import StatCard from "../components/ui/StatCard";
import { Link } from "react-router-dom";
import { Inbox, Clock, CheckCircle2, XCircle, FileText } from "lucide-react";
import { apiFetch } from "../lib/api";
import { requireRecords } from "../lib/remoteData";
import { useRemoteData } from "../lib/useRemoteData";
import LoadState from "../components/LoadState";
import { useTitle } from "../lib/useTitle";
import Card from "../components/ui/Card";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import EmptyState from "../components/EmptyState";
import { statusTone } from "../components/ui/statusTone";

const loadApplications = async signal => requireRecords(await apiFetch("/api/applications/me", { signal }));

function Dashboard() {
  useTitle("My Applications");
  const [filter,setFilter]=useState("");
  const { status, data: applications, retry } = useRemoteData("applications", loadApplications);
  if (status !== "ready") return <div className="px-4"><LoadState status={status} label="applications" onRetry={retry} /></div>;

  const count = (status) => applications.filter((a) => a.status === status).length;

  const stats = [
    { label: "Total applied", value: applications.length, icon: FileText, color: "text-brand-400" },
    { label: "Pending", value: count("pending"), icon: Clock, color: "text-warning" },
    { label: "Shortlisted", value: count("shortlisted"), icon: CheckCircle2, color: "text-success" },
    { label: "Accepted", value: count("accepted"), icon: CheckCircle2, color: "text-info" },
    { label: "Rejected", value: count("rejected"), icon: XCircle, color: "text-danger" },
  ];

  const shown=applications.filter(a=>!filter||a.status===filter);
  return (
    <div className="wrap page desk">
      <div className="desk-header"><div><h1>My <em>applications</em></h1>
        <p>Track your applications from submission to decision.</p></div><Button to="/jobs">Find jobs</Button></div>
      <div className="metrics my-6">{stats.map(stat=><StatCard key={stat.label} {...stat}/>)}</div>
      <div className="between"><h2>Application history</h2><select value={filter} onChange={e=>setFilter(e.target.value)} aria-label="Filter by status">
        <option value="">All statuses</option>{stats.slice(1).map(s=><option key={s.label} value={s.label.toLowerCase()}>{s.label}</option>)}
      </select></div>
      {applications.length>0&&shown.length===0&&<Card>No applications with this status.</Card>}
      {applications.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title="No applications yet"
          text="Find an internship or job and apply with one click."
          action={
            <Button to="/jobs">Browse jobs</Button>
          }
        />
      ) : (
        <div className="records">
          {shown.map((app) => (
            <Card key={app._id} className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 break-words">
                {app.job?._id ? (
                  <Link to={`/jobs/${app.job._id}`} className="font-semibold hover:text-brand-400">{app.job.title || "Job details"}</Link>
                ) : <p className="font-semibold">Job removed</p>}
                <p className="text-sm text-muted">{app.job?.company}</p>
                <p className="text-xs text-muted mt-1">
                  Applied on {new Date(app.createdAt).toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"})}
                </p>
              </div>
              <Badge tone={statusTone[app.status]}>{app.status}</Badge>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export default Dashboard;