import { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { ArrowLeft, MapPin, Banknote, CheckCircle2, BookOpen, Heart } from "lucide-react";
import { useAuth } from "../context/useAuth";
import { apiFetch, API } from "../lib/api";
import { readWithDeadline } from "../lib/remoteData";
import LoadState from "../components/LoadState";
import { useTitle } from "../lib/useTitle";
import { learningResource } from "../lib/learningResource";
import Card from "../components/ui/Card";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import { PREVIEW_MODE } from "../lib/previewMode";

function JobDetails() {
  const { id } = useParams();
  const auth = useAuth();
  // Remount local state when the job, account or verified role changes.
  return <JobDetailsContent key={`${id}:${auth.user?.id || "guest"}:${auth.profileStatus}:${auth.role}`} id={id} auth={auth} />;
}

function JobDetailsContent({ id, auth }) {
  const navigate = useNavigate();
  const { user, role, loading, profileStatus } = auth;
  const isStudent = profileStatus === "ready" && role === "student";

  const [job, setJob] = useState(null);
  const [error, setError] = useState(null);
  const [jobRevision, setJobRevision] = useState(0);
  const [applied, setApplied] = useState(false);
  const [applying, setApplying] = useState(false);
  const [gap, setGap] = useState(null);
  const [gapError, setGapError] = useState(false);
  const [gapRevision, setGapRevision] = useState(0);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState({ applications: "loading", saved: "loading" });
  const [revision, setRevision] = useState(0);

  useTitle(job?.title);

  useEffect(() => {
    const controller = new AbortController();
    readWithDeadline(async signal => {
      const res = await fetch(`${API}/api/jobs/${id}`, { signal });
      if (!res.ok) throw new Error("Job not found or unavailable");
      const data = await res.json();
      if (String(data?._id).toLowerCase() !== id.toLowerCase()) throw new Error("Invalid job details");
      return data;
    }, controller.signal)
      .then((data) => { if (!controller.signal.aborted) setJob(data); })
      .catch((err) => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, [id, jobRevision]);

  useEffect(() => {
    if (!isStudent) return;
    const controller = new AbortController();
    readWithDeadline(signal => apiFetch(`/api/roadmap/${id}`, { signal }), controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        if (!Array.isArray(data?.matched) || !Array.isArray(data?.missing)) throw new Error("Invalid skill match");
        setGap(data);
      })
      .catch(() => { if (!controller.signal.aborted) setGapError(true); });
    return () => controller.abort();
  }, [id, isStudent, gapRevision]);

  useEffect(() => {
    if (!isStudent) return;
    const controller = new AbortController();
    readWithDeadline(signal => apiFetch("/api/applications/me", { signal }), controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        if (!Array.isArray(data)) throw new Error("Invalid applications response");
        setApplied(data.some((a) => String(a.job?._id ?? a.job) === id));
        setStatus((s) => ({ ...s, applications: "ready" }));
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus((s) => ({ ...s, applications: "error" }));
      });
    readWithDeadline(signal => apiFetch("/api/profile/saved", { signal }), controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        if (!Array.isArray(data)) throw new Error("Invalid saved jobs response");
        setSaved(data.some((j) => String(j?._id ?? j) === id));
        setStatus((s) => ({ ...s, saved: "ready" }));
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus((s) => ({ ...s, saved: "error" }));
      });
    return () => controller.abort();
  }, [id, isStudent, revision]);

  const retryStatus = () => {
    setStatus({ applications: "loading", saved: "loading" });
    setRevision((n) => n + 1);
  };

  const handleApply = async () => {
    if (!isStudent || status.applications !== "ready" || applied || applying || !job?.isOpen) return;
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
      // Recheck the persisted state before allowing another attempt.
      retryStatus();
    } finally {
      setApplying(false);
    }
  };

  const toggleSave = async () => {
    if ((!job?.isOpen && !saved) || !isStudent || status.saved !== "ready" || saving) return;
    try {
      setSaving(true);
      const res = await apiFetch(`/api/profile/saved/${id}`, { method: "PUT", body: JSON.stringify({ saved: !saved }) });
      setSaved(res.saved);
      toast.success(res.saved ? "Job saved" : "Removed from saved");
    } catch (err) {
      toast.error(err.message);
      retryStatus();
    } finally {
      setSaving(false);
    }
  };

  if (error) return <div className="detail wrap page">
    <Link to="/jobs" className="text-brand-400 hover:underline">Back to jobs</Link>
    <LoadState status="error" label="job details" onRetry={() => { setError(null); setJobRevision(n => n + 1); }} />
  </div>;
  if (!job) return <div className="px-4"><LoadState status="loading" label="job details" /></div>;

  const matchColor = !gap
    ? ""
    : gap.matchPercent >= 70
    ? "bg-success"
    : gap.matchPercent >= 40
    ? "bg-warning"
    : "bg-danger";

  return (
    <div className="detail wrap page">
      <Link to="/jobs" className="inline-flex items-center gap-1 text-sm text-brand-400 hover:underline">
        <ArrowLeft size={16} /> Back to jobs
      </Link>

      <Card className="mt-4 detail-top">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">{job.title}</h1>
            <p className="text-muted mt-1">{job.company}</p>
          </div>
          <div className="flex flex-wrap gap-2"><Badge tone="brand">{job.type}</Badge>{job.workMode && <Badge>{job.workMode}</Badge>}{job.category && <Badge>{job.category}</Badge>}</div>
        </div>

        <div className="flex flex-wrap gap-5 mt-4 text-sm text-muted">
          <span className="inline-flex items-center gap-1.5">
            <MapPin size={16} className="text-brand-400" />
            {job.location || "Not specified"}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Banknote size={16} className="text-brand-400" />
            {Number.isFinite(job.stipend) ? `LKR ${job.stipend.toLocaleString("en-US")}` : "Pay not listed"}
          </span>
        </div>

        <h2 className="text-lg font-semibold mt-6 mb-2">Required skills</h2>
        <div className="flex flex-wrap gap-2">
          {Array.isArray(job.skills) && job.skills.length ? (
            [...new Set(job.skills.filter(s => typeof s === "string"))].map((s) => <Badge key={s}>{s}</Badge>)
          ) : (
            <span className="text-muted text-sm">No specific skills listed</span>
          )}
        </div>
      </Card>

      {isStudent && !gap && (
        <Card className="mt-5">
          {gapError ? (
            <div className="flex flex-wrap items-center gap-3">
              <p role="alert" className="text-sm text-danger">Could not load your skill match.</p>
              <Button size="sm" variant="secondary" onClick={() => { setGapError(false); setGapRevision(n => n + 1); }}>Try again</Button>
            </div>
          ) : <p className="text-sm text-muted">Calculating your skill match...</p>}
        </Card>
      )}

      {gap && (
        <Card className="mt-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Your skill match</h2>
            <span className="text-2xl font-bold">{gap.matchPercent === null ? "N/A" : `${gap.matchPercent}%`}</span>
          </div>

          {gap.matchPercent === null ? <p className="mt-3 text-sm text-muted">No required skills listed for this job.</p> : <div className="w-full bg-surface-2 rounded-full h-2.5 mt-3">
            <div className={`${matchColor} h-2.5 rounded-full transition-all`} style={{ width: `${gap.matchPercent}%` }} />
          </div>}

          {gap.matched.length > 0 && (
            <p className="mt-4 text-sm flex items-start gap-2 text-success">
              <CheckCircle2 size={18} className="shrink-0" />
              <span>You have: {gap.matched.join(", ")}</span>
            </p>
          )}

          {gap.matchPercent !== null && <Button className="mt-4" variant="secondary" to={`/roadmap?job=${encodeURIComponent(id)}`}>View personalized roadmap</Button>}
          {gap.missing.length > 0 && (
            <div className="mt-4">
              <p className="font-semibold flex items-center gap-2 mb-2">
                <BookOpen size={18} className="text-brand-400" /> Skills to learn (your roadmap)
              </p>
              <ul className="space-y-1.5">
                {gap.missing.map((m) => (
                  <li key={m.skill} className="text-sm">
                    <a href={learningResource(m.skill, m.resource).url} target="_blank" rel="noreferrer" className="text-brand-400 hover:underline">
                      {m.skill} · {learningResource(m.skill, m.resource).label} →
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      )}

      <div className="mt-6 space-y-3 panel">
        {PREVIEW_MODE ? (
          <p className="text-sm text-muted" role="note">Applications, saved jobs, and CV access are disabled in restricted preview mode.</p>
        ) : loading ? (
          <p className="text-sm text-muted">Checking account access...</p>
        ) : !user ? (
          <Button size="lg" onClick={() => navigate("/login")}>Sign in to apply or save</Button>
        ) : profileStatus === "missing" ? (
          <Button size="lg" onClick={() => navigate("/login")}>Complete account setup</Button>
        ) : ["error", "expired"].includes(profileStatus) ? (
          <Button size="lg" onClick={() => navigate("/login")}>Resolve account access</Button>
        ) : !isStudent ? (
          <p className="text-sm text-muted">Only Student / Job seeker accounts can apply or save jobs.</p>
        ) : (
          <>
            {!job.isOpen && <p className="text-sm text-warning">This job is closed.</p>}
            {(status.applications === "error" || status.saved === "error") && (
              <div className="flex flex-wrap items-center gap-3">
                <p className="text-sm text-danger">Could not verify your application or saved status.</p>
                <Button size="sm" variant="secondary" disabled={applying || saving} onClick={retryStatus}>Try again</Button>
              </div>
            )}
            <div className="flex flex-wrap gap-3">
              <Button size="lg" onClick={handleApply} disabled={!job.isOpen || applied || applying || saving || status.applications !== "ready"}>
                {applied ? "Applied ✔" : applying ? "Applying..." : !job.isOpen ? "Job closed" : status.applications !== "ready" ? "Checking application..." : "Apply Now"}
              </Button>
              <Button size="lg" variant="secondary" onClick={toggleSave} disabled={(!job.isOpen && !saved) || saving || applying || status.saved !== "ready"}>
                <Heart size={18} className={saved ? "fill-brand-400 text-brand-400" : ""} />
                {saving ? "Saving..." : status.saved !== "ready" ? "Checking saved status..." : saved ? "Saved" : "Save"}
              </Button>
            </div>
            {job.isOpen && !applied && status.applications === "ready" && <p className="text-xs text-muted">A CV is required before applying. <Link to="/profile" className="text-brand-400 hover:underline">My Profile</Link></p>}
          </>
        )}
      </div>
    </div>
  );
}

export default JobDetails;