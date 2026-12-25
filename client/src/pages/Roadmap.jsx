import { useState, useRef, useCallback } from "react";
import { Link } from "react-router-dom";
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
    <div className="map-hero"><div><h1>Career <em>Roadmap</em></h1><p>{current.description}</p></div><Summit/></div>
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
    {studentId && <section className="panel market"><div className="between"><h2>Personalized career roadmap</h2><Button to="/jobs?sort=match">Recommended jobs</Button></div>
      <p>Build your next learning steps from actual open job requirements. The guided paths above remain available as a foundation.</p>
      <label>Target career <select value={marketCategory} onChange={e=>setMarketCategory(e.target.value)}><option value="">All careers</option>{categories.map(c=><option key={c}>{c}</option>)}</select></label> <Button variant="secondary" onClick={retry}>Refresh demand</Button>
    </section>}
    {studentId && (status!=="ready"?<LoadState status={status} label="profile skills and job demand" onRetry={retry}/>:<section className="panel market">
      <div className="between"><h2>Skills to learn · {marketCategory || "All careers"}</h2><Link to="/profile">Edit profile <ArrowRight size={15}/></Link></div>
      <p>Based on your profile across {data.totalJobs} open listings. Your profile skills are {data.mySkills.join(", ")||"not set yet"}.</p>
      {!data.jobsWithSkills?<p>No open jobs with skill requirements yet.</p>:!data.missing.length?<p>Your profile covers all listed skills.</p>:<div className="flex flex-wrap gap-2">{data.missing.map((m,i)=><button key={m.skill} onClick={()=>inspect([m.skill,"This skill is missing from your profile. Add it once you can use it in a project.",m.resource?.url])}>{i+1}. {m.skill} · {m.jobsRequiring} {m.jobsRequiring===1?"job":"jobs"} <ChevronRight size={14}/></button>)}</div>}
    </section>)}
    <dialog className="skill-dialog" ref={modal} aria-labelledby="skill-title" onClose={()=>setFocus(null)}>
      {focus && <><div className="between"><h2 id="skill-title">{focus[0]}</h2><button aria-label="Close" onClick={()=>modal.current.close()}><X/></button></div>
        <p>{focus[1]}</p>
        {typeof focus[2]==="string" && focus[2].startsWith("https://")&&<a href={focus[2]} target="_blank" rel="noreferrer">Open learning resource <ExternalLink size={16}/></a>}
        {mine.has(normalize(focus[0]))?<Button to="/profile" variant="secondary">Manage in profile</Button>:<Button onClick={()=>{toggle(focus[0]);modal.current.close();}}>{known(focus[0])?<><Circle size={16}/>Mark incomplete</>:<><Check size={16}/>Mark complete</>}</Button>}
      </>}
    </dialog>
  </div>;
}
