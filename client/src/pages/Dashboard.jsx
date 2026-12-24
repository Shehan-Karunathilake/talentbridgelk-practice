import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Inbox, Clock, CheckCircle2, XCircle, FileText } from "lucide-react";
import { apiFetch } from "../lib/api";
import { useTitle } from "../lib/useTitle";
import Card from "../components/ui/Card";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import EmptyState from "../components/EmptyState";
import { statusTone } from "../components/ui/statusTone";

function Dashboard() {
  useTitle("My Applications");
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

  if (loading) return <p className="p-8 text-muted">Loading...</p>;
  if (error) return <p className="p-8 text-danger">{error}</p>;

  const count = (status) => applications.filter((a) => a.status === status).length;

  const stats = [
    { label: "Total applied", value: applications.length, icon: FileText, color: "text-brand-400" },
    { label: "Pending", value: count("pending"), icon: Clock, color: "text-warning" },
    { label: "Shortlisted", value: count("shortlisted"), icon: CheckCircle2, color: "text-success" },
    { label: "Accepted", value: count("accepted"), icon: CheckCircle2, color: "text-info" },
    { label: "Rejected", value: count("rejected"), icon: XCircle, color: "text-danger" },
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold">My Applications</h1>
      <p className="text-muted mt-1 mb-6">Track every application in one place.</p>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-8">
        {stats.map(({ label, value, icon: Icon, color }) => (
          <Card key={label} className="!p-4">
            <Icon size={20} className={color} />
            <p className="text-2xl font-bold mt-2">{value}</p>
            <p className="text-xs text-muted">{label}</p>
          </Card>
        ))}
      </div>

      {applications.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title="No applications yet"
          text="Find an internship or job and apply with one click."
          action={
            <Link to="/jobs">
              <Button>Browse jobs</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {applications.map((app) => (
            <Card key={app._id} className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <Link to={`/jobs/${app.job?._id}`} className="font-semibold hover:text-brand-400">
                  {app.job?.title || "Job removed"}
                </Link>
                <p className="text-sm text-muted">{app.job?.company}</p>
                <p className="text-xs text-muted mt-1">
                  Applied on {new Date(app.createdAt).toLocaleDateString()}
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