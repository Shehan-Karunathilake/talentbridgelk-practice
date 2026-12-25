import { Link } from "react-router-dom";
import { MapPin, Banknote, Clock, ArrowRight } from "lucide-react";
import Badge from "./ui/Badge";

export default function JobCard({job}) {
  const initials=(job.company||"").trim().split(/\s+/).map(s=>s[0]).join("").slice(0,2).toUpperCase();
  const skills=[...new Set(Array.isArray(job.skills)?job.skills.filter(s=>typeof s==="string"&&s.trim()):[])];
  const date=job.createdAt?new Date(job.createdAt):null;
  return <Link className="listing" to={"/jobs/"+job._id}>
    <div className="job-heading"><span className="monogram">{initials||"?"}</span><div><h3>{job.title}</h3><p>{job.company}</p></div></div>
    <div className="flex gap-2 flex-wrap"><Badge tone="brand">{job.type}</Badge>{job.workMode&&<Badge>{job.workMode}</Badge>}{job.category&&<Badge>{job.category}</Badge>}</div>
    <div className="meta"><span><MapPin/>{job.location||"Location not listed"}</span><span><Banknote/>{Number.isFinite(job.stipend)?"LKR "+job.stipend.toLocaleString("en-US"):"Pay not listed"}</span></div>
    <div className="flex flex-wrap gap-2">{skills.slice(0,3).map(s=><span className="skill-tag" key={s}>{s}</span>)}{skills.length>3&&<span className="skill-tag">+{skills.length-3}</span>}</div>
    {Number.isFinite(job.matchPercent) && <div className="match-preview">
      <div className="between"><strong>{job.matchPercent}% skill match</strong><small>{job.matched?.length || 0} matched</small></div>
      <progress aria-label="Skill match" max={100} value={job.matchPercent}/>
      <small>{job.missing?.length ? `To learn: ${job.missing.join(", ")}` : "All listed skills matched"}</small>
    </div>}
    <div className="job-end"><span><Clock size={14}/>{date&&Number.isFinite(+date)?date.toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"}):"Date unavailable"}</span><strong>View details <ArrowRight size={15}/></strong></div>
  </Link>;
}
