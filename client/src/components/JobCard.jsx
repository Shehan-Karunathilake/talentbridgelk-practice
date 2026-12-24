import { Link } from "react-router-dom";
import { MapPin, Banknote, Clock } from "lucide-react";
import Badge from "./ui/Badge";

// Company නමේ මුල් අකුරු 2 (logo වෙනුවට)
const initials = name => (typeof name === "string" ? name : "")
  .trim().split(/\s+/).filter(Boolean).map(w => w[0]).join("").slice(0, 2).toUpperCase() || "?";

const daysAgo = date => {
  if (!date) return null;
  const time = new Date(date).getTime();
  return Number.isFinite(time) ? Math.max(0, Math.floor((Date.now() - time) / 86400000)) : null;
};

function JobCard({ job }) {
  const age = daysAgo(job.createdAt);

  return (
    <Link
      to={`/jobs/${job._id}`}
      className="group block bg-surface border border-border rounded-xl p-5 hover:border-brand-500 hover:-translate-y-0.5 transition"
    >
      <div className="flex items-start gap-3">
        <div className="shrink-0 w-11 h-11 rounded-lg bg-brand-600/20 text-brand-400 font-bold flex items-center justify-center">
          {initials(job.company)}
        </div>
        <div className="min-w-0">
          <h3 className="font-semibold truncate group-hover:text-brand-400 transition">{job.title}</h3>
          <p className="text-sm text-muted truncate">{job.company}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-4 text-sm text-muted">
        <span className="inline-flex items-center gap-1">
          <MapPin size={14} /> {job.location || "Location not specified"}
        </span>
        <span className="inline-flex items-center gap-1">
          <Banknote size={14} />
          {Number.isFinite(job.stipend) && job.stipend >= 0 ? `Rs. ${job.stipend.toLocaleString()}` : "Not specified"}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 mt-4">
        <Badge tone="brand">{job.type}</Badge>
        {age !== null && age <= 3 && <Badge tone="success">New</Badge>}
        {[...new Set(Array.isArray(job.skills) ? job.skills.filter(s => typeof s === "string" && s.trim()) : [])].slice(0, 2).map((s) => (
          <Badge key={s}>{s}</Badge>
        ))}
      </div>

      <p className="text-xs text-muted mt-4 inline-flex items-center gap-1">
        <Clock size={12} /> {age === null ? "Posting date unavailable" : age === 0 ? "Posted today" : `Posted ${age} day${age > 1 ? "s" : ""} ago`}
      </p>
    </Link>
  );
}

export default JobCard;