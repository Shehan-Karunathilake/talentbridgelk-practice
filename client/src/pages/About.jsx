import { ArrowRight, Users, CheckCircle2 } from "lucide-react";
import { useAuth } from "../context/useAuth";
import { paths } from "../lib/paths";
import Button from "../components/ui/Button";
import Summit from "../components/Summit";
import { useTitle } from "../lib/useTitle";
import Card from "../components/ui/Card";

const team = [
  { name: "S.D.I.M. Gunawardhana", role: "Full Stack Developer" },
  { name: "R.R.N.K. Munasinghe", role: "Project Lead / Frontend" },
  { name: "K.A.S.S. Karunathilake", role: "Database Administrator" },
  { name: "I.G.A.P. Lakthilina", role: "QA & Testing" },
  { name: "M.R. Jayasinha", role: "UI/UX Designer / Frontend" },
];

function About() {
  useTitle("About");

  const { role } = useAuth();
  return <div className="wrap page about">
    <div className="intro">
      <span className="eyebrow">About TalentBridge LK</span>
      <h1>Connecting Sri Lankan <em>talent</em> with <em>opportunity</em></h1>
      <p>We built TalentBridge LK to help students find a first role and understand what employers are looking for.</p>
    </div>
    <section className="callout"><div><h2>Our mission</h2><p>Make the move from campus to work easier. Start with a real vacancy, compare the required skills with your own and follow a practical learning path to close the gaps.</p>
      <Button to="/jobs">Explore jobs <ArrowRight size={16}/></Button></div><Summit/></section>
    <section className="between"><div><h2>Career paths</h2><p>Each path includes four milestones and a portfolio project.</p></div><Button variant="secondary" to={role==="student"?"/roadmap":"/paths"}>Open roadmap <ArrowRight size={16}/></Button></section>
    <div className="track-links">{paths.map(p=><div key={p.name}><CheckCircle2 size={18}/>{p.name}</div>)}</div>
    <section><h2><Users size={21}/>Our team</h2><p>Software Engineering students at The Open University of Sri Lanka.</p>
    <div className="team">{team.map(m=><Card key={m.name}><strong>{m.name}</strong><p>{m.role}</p></Card>)}</div></section>
  </div>;
}
export default About;
