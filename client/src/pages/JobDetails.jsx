import { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  MapPin,
  Banknote,
  CheckCircle2,
  BookOpen,
  Heart,
} from "lucide-react";
import { useAuth } from "../context/useAuth";
import { apiFetch, API } from "../lib/api";
import Card from "../components/ui/Card";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";

function JobDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [job, setJob] = useState(null);
  const [error, setError] = useState(null);
  const [applied, setApplied] = useState(false);
  const [applying, setApplying] = useState(false);
  const [gap, setGap] = useState(null);
  const [saved, setSaved] = useState(false);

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
      toast("Please sign in to apply");
      navigate("/login");
      return;
    }

    try {
      setApplying(true);
      await apiFetch("/api/applications", {
        method: "POST",
        body: JSON.stringify({ jobId: id }),
      });
      setApplied(true);
      toast.success("Applied successfully!");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setApplying(false);
    }
  };

  // Save / unsave
  const toggleSave = async () => {
    if (!user) {
      toast("Please sign in to save jobs");
      navigate("/login");
      return;
    }
    try {
      const res = await apiFetch(`/api/profile/saved/${id}`, { method: "POST" });
      setSaved(res.saved);
      toast.success(res.saved ? "Job saved" : "Removed from saved");
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (error) return <p className="p-8 text-danger">{error}</p>;
  if (!job) return <p className="p-8 text-muted">Loading...</p>;

  const matchColor = !gap
    ? ""
    : gap.matchPercent >= 70
    ? "bg-success"
    : gap.matchPercent >= 40
    ? "bg-warning"
    : "bg-danger";

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <Link
        to="/jobs"
        className="inline-flex items-center gap-1 text-sm text-brand-400 hover:underline"
      >
        <ArrowLeft size={16} /> Back to jobs
      </Link>

      <Card className="mt-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">{job.title}</h1>
            <p className="text-muted mt-1">{job.company}</p>
          </div>
          <Badge tone="brand">{job.type}</Badge>
        </div>

        <div className="flex flex-wrap gap-5 mt-4 text-sm text-muted">
          <span className="inline-flex items-center gap-1.5">
            <MapPin size={16} className="text-brand-400" />
            {job.location || "Not specified"}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Banknote size={16} className="text-brand-400" />
            {job.stipend
              ? `Rs. ${job.stipend.toLocaleString()}`
              : "Stipend not specified"}
          </span>
        </div>

        <h2 className="text-lg font-semibold mt-6 mb-2">Required skills</h2>
        <div className="flex flex-wrap gap-2">
          {job.skills?.length ? (
            job.skills.map((s) => (
              <Badge key={s} tone="neutral">
                {s}
              </Badge>
            ))
          ) : (
            <span className="text-muted text-sm">No specific skills listed</span>
          )}
        </div>
      </Card>

      {/* Skill match සහ roadmap */}
      {gap && (
        <Card className="mt-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Your skill match</h2>
            <span className="text-2xl font-bold">{gap.matchPercent}%</span>
          </div>

          <div className="w-full bg-surface-2 rounded-full h-2.5 mt-3">
            <div
              className={`${matchColor} h-2.5 rounded-full transition-all`}
              style={{ width: `${gap.matchPercent}%` }}
            />
          </div>

          {gap.matched.length > 0 && (
            <p className="mt-4 text-sm flex items-start gap-2 text-success">
              <CheckCircle2 size={18} className="shrink-0" />
              <span>You have: {gap.matched.join(", ")}</span>
            </p>
          )}

          {gap.missing.length > 0 && (
            <div className="mt-4">
              <p className="font-semibold flex items-center gap-2 mb-2">
                <BookOpen size={18} className="text-brand-400" />
                Skills to learn (your roadmap)
              </p>
              <ul className="space-y-1.5">
                {gap.missing.map((m) => (
                  <li key={m.skill} className="text-sm">
                    {m.resource ? (
                      <a
                        href={m.resource.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-brand-400 hover:underline"
                      >
                        {m.skill} →
                      </a>
                    ) : (
                      <span className="text-muted">{m.skill}</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      )}

      {/* Apply සහ Save */}
      <div className="flex flex-wrap gap-3 mt-6">
        <Button size="lg" onClick={handleApply} disabled={applied || applying}>
          {applied ? "Applied ✔" : applying ? "Applying..." : "Apply Now"}
        </Button>
        <Button size="lg" variant="secondary" onClick={toggleSave}>
          <Heart
            size={18}
            className={saved ? "fill-brand-400 text-brand-400" : ""}
          />
          {saved ? "Saved" : "Save"}
        </Button>
      </div>
    </div>
  );
}

export default JobDetails;