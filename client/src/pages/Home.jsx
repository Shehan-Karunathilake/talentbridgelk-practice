import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Search, ArrowRight, Code2, ChartNoAxesCombined, Workflow, BrainCircuit, MapPin, ArrowUpRight } from "lucide-react";
import { useAuth } from "../context/useAuth";
import { useTitle } from "../lib/useTitle";
import { API } from "../lib/api";
import { useRemoteData } from "../lib/useRemoteData";
import { requireRecords } from "../lib/remoteData";
import JobCard from "../components/JobCard";
import LoadState from "../components/LoadState";
import Button from "../components/ui/Button";
import Summit from "../components/Summit";

const tracks = [["Frontend",Code2],["Data Analyst",ChartNoAxesCombined],["DevOps",Workflow],["Machine Learning",BrainCircuit]];
async function latest(signal) {
  const res = await fetch(API+"/api/jobs?page=1",{signal});
  if (!res.ok) throw new Error("Jobs unavailable");
  return requireRecords((await res.json()).jobs).slice(0,3);
}
export default function Home() {
  useTitle("");
  const [query,setQuery] = useState("");
  const navigate = useNavigate();
  const { role } = useAuth();
  const { data, status, retry } = useRemoteData("latest",latest);
  const hiring = role==="employer" || role==="admin";
  return <>
    <section className="vista">
      <Summit mirrored/><Summit/>
      <div className="wrap">
        <span className="eyebrow"><MapPin size={14}/> Sri Lanka · Students & graduates</span>
        <h1>Find your next <em>opportunity</em></h1>
        <p>Explore internships and jobs in Sri Lanka, then build the skills they need.</p>
        <form className="searchbar" onSubmit={e => {e.preventDefault();navigate(query.trim()?"/jobs?search="+encodeURIComponent(query.trim()):"/jobs");}}>
          <Search size={20}/><input aria-label="Search job titles" maxLength={100} placeholder="Search job titles or internships" value={query} onChange={e=>setQuery(e.target.value)}/>
          <Button type="submit">Search <ArrowRight size={16}/></Button>
        </form>
      </div>
    </section>
    <div className="wrap home-body">
      <section><div className="between"><h2>Explore by role</h2><Link to={role==="student"?"/roadmap":"/paths"}>Career roadmaps <ArrowRight size={16}/></Link></div>
        <div className="track-links">{tracks.map(([title,Icon])=><Link key={title} to={"/jobs?search="+encodeURIComponent(title)}><i><Icon size={21}/></i>{title}<ArrowUpRight size={16}/></Link>)}</div>
      </section>
      <section><div className="between"><h2>Latest opportunities</h2><Link to="/jobs">View all jobs <ArrowRight size={16}/></Link></div>
        {status!=="ready"?<LoadState status={status} label="latest jobs" onRetry={retry}/>:data.length?<div className="job-grid three">{data.map(job=><JobCard key={job._id} job={job}/>)}</div>:<p className="text-muted">No open listings yet. Explore a learning path while you wait.</p>}
      </section>
      <section className="callout">
        <div><h2>{hiring?"Manage your hiring":"Plan your next step"}</h2><p>{hiring?"Post a role or review your applicants.":"Choose a career path and see what to learn next."}</p></div>
        <Button to={hiring?"/employer":role==="student"?"/roadmap":"/paths"}>{hiring?"Employer dashboard":"Explore roadmaps"} <ArrowRight size={17}/></Button>
      </section>
    </div>
  </>;
}
