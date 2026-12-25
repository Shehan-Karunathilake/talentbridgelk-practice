import { useState, useRef, useCallback } from "react";
import { learningResource } from "../lib/learningResource";
import { Link, useSearchParams } from "react-router-dom";
import { Map as MapIcon, Code2, Workflow, ChartNoAxesCombined, BrainCircuit, ChevronRight, CircleCheck, Circle, ExternalLink, X, Flag, ArrowRight, Check, Layers, Terminal, Braces, BookOpen } from "lucide-react";
import { useAuth } from "../context/useAuth";
import { apiFetch } from "../lib/api";
import { categories } from "../lib/listingOptions";
import { paths } from "../lib/paths";
import { useTitle } from "../lib/useTitle";
import { useRemoteData } from "../lib/useRemoteData";
import Button from "../components/ui/Button";
import LoadState from "../components/LoadState";
import Summit from "../components/Summit";

const tracks=[Code2,Workflow,ChartNoAxesCombined,BrainCircuit];
const symbols=[Code2,Layers,Terminal,Braces,Workflow,BookOpen];
const normalize=s=>s.trim().toLowerCase().replace(/\s+/g," ");
const summary=async (signal, category)=>{
  const data=await apiFetch("/api/roadmap/summary/all"+(category?"?"+new URLSearchParams({category}):""),{signal,cache:"no-store"});
  if(!Array.isArray(data?.mySkills)||data.mySkills.some(s=>typeof s!=="string")||
    !Array.isArray(data.missing)||data.missing.some(m=>typeof m?.skill!=="string")) throw new Error("Invalid roadmap data");
  return data;
};
function readProgress(key) {
  try {
    const items=JSON.parse(localStorage.getItem(key)||"[]");
    return Array.isArray(items) ? items.filter(x=>typeof x==="string") : [];
  } catch {return [];}
}
export default function Roadmap({publicOnly=false}) {
  const {user,role,profileStatus}=useAuth();
  const student=!publicOnly && user && role==="student" && profileStatus==="ready";
  return <LearningMap key={student?user.id:"public"} studentId={student?user.id:null}/>;
}
function LearningMap({studentId}) {
  useTitle("Career Roadmap");
  const [params,setParams]=useSearchParams();
  const jobId=studentId ? params.get("job") : null;
  const loadJob=useCallback(signal=>apiFetch(`/api/roadmap/${encodeURIComponent(jobId)}`,{signal,cache:"no-store"}),[jobId]);
  const job=useRemoteData(`${studentId}:${jobId}`,loadJob,{enabled:!!jobId});
  const [marketCategory,setMarketCategory]=useState("");
  const loadSummary=useCallback(signal=>summary(signal,marketCategory),[marketCategory]);
  const {status,data,retry}=useRemoteData(`${studentId}:${marketCategory}`,loadSummary,{enabled:!!studentId});
  const key="tb:learning:v1:"+(studentId||"visitor");
  const [checked,setChecked]=useState(()=>readProgress(key));
  const [temporary,setTemporary]=useState(false);
  const [index,setIndex]=useState(0);
  const [focus,setFocus]=useState(null);
  const modal=useRef(null);
  const current=paths[index];
  const skills=current.steps.flatMap(([, ...row])=>row);
  const mine=new Set((data?.mySkills||[]).map(normalize));
  const known=s=>mine.has(normalize(s))||checked.includes(normalize(s));
  const count=skills.filter(([s])=>known(s)).length;
  const next=skills.find(([s])=>!known(s));
  const percent=Math.round(100*count/skills.length);
  const demand=new Map((data?.missing||[]).map(item=>[normalize(item.skill),item.jobsRequiring]));
  function toggle(name) {
    const skill=normalize(name);
    const updated=checked.includes(skill)?checked.filter(s=>s!==skill):[...checked,skill];
    setChecked(updated);
    try {localStorage.setItem(key,JSON.stringify(updated));setTemporary(false);} catch {setTemporary(true);}
  }
  function inspect(skill) {setFocus(skill);modal.current.showModal();}
  return <div className="wrap page roadmap">
    <div className="map-hero"><div><h1>Career <em>Roadmap</em></h1><p>{jobId ? (job.status === "ready" ? `Build the skills required for ${job.data.jobTitle}.` : "Explore the skills required for your selected job.") : studentId ? "Discover skill gaps and build your career with personalized learning priorities." : current.description}</p></div><Summit/></div>
    {studentId && <section className="panel market">
      <div className="between"><h2>{jobId ? "Job-specific roadmap" : "Personalized career roadmap"}</h2><Button to="/jobs?sort=match">Recommended jobs</Button></div>
      <p>Based on your saved profile skills and employer requirements, not browser checkmarks.</p>
      <div className="roadmap-actions">{jobId ? <Button variant="secondary" onClick={()=>setParams({})}>All career demand</Button> : <label>Target career <select value={marketCategory} onChange={e=>setMarketCategory(e.target.value)}><option value="">All careers</option>{categories.map(c=><option key={c}>{c}</option>)}</select></label>}
      <Button variant="secondary" onClick={jobId?job.retry:retry}>Refresh roadmap</Button></div>
      {(jobId?job.status:status)!=="ready" ? <LoadState status={jobId?job.status:status} label="personalized roadmap" onRetry={jobId?job.retry:retry}/> : <Personalized data={jobId?job.data:data} jobId={jobId}/>}
    </section>}
    {studentId && <div className="guided-heading"><h2>Guided learning paths</h2><p>Explore independent, predefined career tracks. These are separate from your personalized roadmap.</p></div>}
    <div className="switches paths" aria-label="Career paths">{paths.map(({name},i)=>{
      const Icon=tracks[i];
      return <button key={name} aria-pressed={i===index} onClick={()=>setIndex(i)}><Icon size={17}/>{name}</button>;
    })}</div>
    <p className="map-note" role="status">{temporary?"Browser storage unavailable. Progress lasts until you leave this page.":studentId?"Profile skills count automatically. Extra checkmarks stay in this browser and do not change your profile.":"Explore any skill. Your checkmarks are saved in this browser only."}</p>
    <div className="map-layout">
      <section className="panel map-board">
        <div className="between"><h2><MapIcon size={19}/> Learning path</h2><small>{current.steps.length} milestones · {skills.length} skills</small></div>
        <div className="dotted">
          {current.steps.map(([title,...row],i)=><div className="milestone" key={title}>
            <h3><span>0{i+1}</span>{title}</h3>
            <div className="branches">{row.map((skill,j)=>{
              const [name]=skill;
              const Icon=symbols[(i*3+j)%symbols.length];
              const done=known(name);
              const requested=demand.get(normalize(name));
              return <div className="node" key={name}><button onClick={()=>inspect(skill)} className={done?"done":""}>
                <i>{done?<CircleCheck size={19}/>:<Icon size={19}/>}</i>
                <span>{name}<small>{mine.has(normalize(name))?"In profile":done?"Completed":requested?requested+" open "+(requested===1?"job":"jobs"):next===skill?"Up next":"To learn"}</small></span><ChevronRight size={15}/>
              </button></div>;
            })}</div>
          </div>)}
        </div>
      </section>
      <aside>
        <div className="panel"><h2>Your progress</h2>
          <div className="progress-summary"><span className="ring" style={{"--fill":percent+"%"}}><b>{percent}%</b></span><div><strong>{count} of {skills.length} skills</strong><p>{skills.length-count} remaining</p></div></div>
          {studentId&&<Button variant="secondary" to="/profile" className="w-full">Edit profile skills</Button>}
          <hr/>
          {next?<><small>UP NEXT</small><h3>{next[0]}</h3><p>{next[1]}</p><Button className="w-full" onClick={()=>inspect(next)}>Start learning <ArrowRight size={16}/></Button></>:<><h3>Path complete</h3><Button to="/jobs">Find jobs</Button></>}
        </div>
        <div className="panel"><h2><Flag size={17}/>Portfolio project</h2><p>{current.project}</p></div>
      </aside>
    </div>
    <dialog className="skill-dialog" ref={modal} aria-labelledby="skill-title" onClose={()=>setFocus(null)}>
      {focus && <><div className="between"><h2 id="skill-title">{focus[0]}</h2><button aria-label="Close" onClick={()=>modal.current.close()}><X/></button></div>
        <p>{focus[1]}</p>
        {typeof focus[2]==="string" && focus[2].startsWith("https://")&&<a href={focus[2]} target="_blank" rel="noreferrer">Open learning resource <ExternalLink size={16}/></a>}
        {mine.has(normalize(focus[0]))?<Button to="/profile" variant="secondary">Manage in profile</Button>:<Button onClick={()=>{toggle(focus[0]);modal.current.close();}}>{known(focus[0])?<><Circle size={16}/>Mark incomplete</>:<><Check size={16}/>Mark complete</>}</Button>}
      </>}
    </dialog>
  </div>;
}

function Personalized({data,jobId}) {
  const matched=jobId?data.matched.map(skill=>({skill})):data.matched||[];
  const missing=data.missing;
  const total=matched.length+missing.length;
  const percent=total?Math.round(100*matched.length/total):null;
  return <div className="personal-roadmap">
    <div className="personal-overview">
      <div><small>{jobId ? "SELECTED OPPORTUNITY" : "CAREER DEMAND"}</small><h3>{jobId?data.jobTitle:`${data.totalJobs} open listings`}</h3></div>
      <div className="progress-summary"><span className="ring" style={{"--fill":(percent||0)+"%"}}><b>{percent===null?"N/A":percent+"%"}</b></span><div><strong>{matched.length} of {total} required skills in profile</strong><p>{missing.length} skills to learn</p></div></div>
      <Button to="/profile" variant="secondary">Update profile skills <ArrowRight size={16}/></Button>
    </div>
    {!total && <p>No listed skill requirements.</p>}
    {!!matched.length && <section className="personal-skills"><h3>Skills you have</h3><ul className="matched-skills">{matched.map(m=><li key={m.skill}><CircleCheck size={16}/>{m.skill}</li>)}</ul></section>}
    {!!total && !missing.length && <div className="roadmap-complete"><CircleCheck size={24}/><div><strong>All listed skills matched</strong><p>Your profile covers all listed requirements. This does not guarantee hiring eligibility.</p></div></div>}
    {!!missing.length && <section className="personal-skills"><h3>Your learning priorities</h3><ol className="priority-list">{missing.map((m,i)=>{const resource=learningResource(m.skill,m.resource);return <li className="priority-card" key={m.skill}><span className="priority-number">{i+1}</span><div className="priority-copy"><h4>{m.skill}</h4><p>{jobId?"Required for this job":`${m.jobsRequiring} open job(s) require this skill`}</p></div><a className="priority-resource" href={resource.url} target="_blank" rel="noopener noreferrer" aria-label={`${resource.label} for ${m.skill} (opens in a new tab)`}>{resource.label}<ExternalLink size={16}/></a></li>})}</ol></section>}
  </div>;
}
