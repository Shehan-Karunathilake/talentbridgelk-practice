import { useState } from "react";
import { ChevronDown, Search, GraduationCap, Briefcase, CircleHelp } from "lucide-react";
import { useTitle } from "../lib/useTitle";

const groups = [
  {name:"Students & interns", icon:GraduationCap, entries:[
    ["How do I create a student account?","Choose Log in, then Create an account. Confirm your email if prompted. Sign in and choose Student / Job seeker during setup. Add your education, skills and CV under My profile."],
    ["Can I look for jobs without signing in?","Yes. Browse jobs, use filters and explore career paths as a visitor. Sign in as a student to save a job, compare skills or apply."],
    ["How do I apply for an internship?","Upload a CV under My profile. Open Jobs & Interns, choose Internship and select a listing. Click Apply Now once. You can apply only to open listings."],
    ["Which CV formats are accepted?","Use a PDF of up to 2 MB. Open My profile to upload a replacement or review your saved file."],
    ["Where can I track my applications?","Open Applications and filter by pending, shortlisted, accepted or rejected. Shortlisted means the employer is considering your application."],
    ["How does my career roadmap work?","Select a path and open each skill for an exercise and a resource. Student roadmaps also compare profile skills with open jobs. Local checkmarks do not update your profile."]
  ]},
  {name:"Employers",icon:Briefcase,entries:[
    ["How do I register my company?","Create an account, sign in and select Employer during account setup. Enter your company name."],
    ["How do I publish a vacancy?","Open Employer, choose Post a job, enter the job details and skills, then select Post job."],
    ["Can I edit an open job?","Choose Edit under My jobs to update details, including work mode and technology category."],
    ["How can I review applicants?","Select Applicants on a job. View available CVs and shortlist or reject pending applications. Acceptance and rejection are final decisions."],
    ["What happens if I close or delete a job?","Closing stops new applications and keeps existing ones available for review. Deletion permanently removes the job, its applications and students’ saved references."]
  ]}
];
export default function FAQ(){
  useTitle("Help & FAQ");
  const [query,setQuery]=useState("");
  const [group,setGroup]=useState(0);
  const [open,setOpen]=useState([groups[0].entries[0][0]]);
  const matches=groups.map(g=>g.entries.filter(pair=>pair.join(" ").toLowerCase().includes(query.trim().toLowerCase())));
  const results=matches[group];
  const all=results.every(([q])=>open.includes(q));
  return <section className="wrap page help">
    <div className="intro"><span className="eyebrow"><CircleHelp size={14}/> Help centre</span><h1>Frequently asked <em>questions</em></h1>
      <p>Find answers about accounts, applications and hiring.</p></div>
    <div className="find"><Search size={18}/><input aria-label="Search questions or answers" type="search" placeholder="Search questions or answers" value={query} onChange={e=>setQuery(e.target.value)}/></div>
    <div className="switches">{groups.map(({name,icon:Icon},i)=><button key={name} aria-pressed={i===group} onClick={()=>{setGroup(i);setOpen([matches[i][0]?.[0]]);}}><Icon size={18}/>{name}<span>{matches[i].length}</span></button>)}</div>
    <div className="between"><h2>{groups[group].name}</h2>{results.length>0&&<button onClick={()=>setOpen(all?[]:results.map(([q])=>q))}>{all?"Collapse all":"Expand all"}</button>}</div>
    {results.length===0&&<p>No matches here. Try the other tab or clear your search.</p>}
    {results.map(([q,a])=><div className="answer" key={q}><button aria-expanded={open.includes(q)} onClick={()=>setOpen(open.includes(q)?open.filter(s=>s!==q):[...open,q])}><CircleHelp size={18}/>{q}<ChevronDown size={18}/></button>{open.includes(q)&&<p>{a}</p>}</div>)}
  </section>;
}
