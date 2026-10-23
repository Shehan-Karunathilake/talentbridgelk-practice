import { Target, Eye, Users } from "lucide-react";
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

  return (
    <div className="max-w-4xl mx-auto px-4 py-12 space-y-10">
      <div className="text-center">
        <h1 className="text-4xl font-bold">About TalentBridge LK</h1>
        <p className="text-muted mt-3">
          A student-focused platform that combines internships, entry-level jobs and career guidance in one place.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <Target className="text-brand-400 mb-3" />
          <h2 className="font-semibold text-lg mb-1">Our mission</h2>
          <p className="text-sm text-muted">
            Help university students and fresh graduates in Sri Lanka find opportunities that match their skills and
            prepare for the ones they are not yet ready for.
          </p>
        </Card>
        <Card>
          <Eye className="text-brand-400 mb-3" />
          <h2 className="font-semibold text-lg mb-1">Our vision</h2>
          <p className="text-sm text-muted">
            A trusted hub that bridges the gap between academic learning and employment readiness.
          </p>
        </Card>
      </div>

      <div>
        <h2 className="text-2xl font-bold mb-4 flex items-center gap-2">
          <Users className="text-brand-400" /> Our team
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {team.map((m) => (
            <Card key={m.name}>
              <p className="font-semibold">{m.name}</p>
              <p className="text-sm text-muted">{m.role}</p>
            </Card>
          ))}
        </div>
        <p className="text-sm text-muted mt-4">
          Second-year Bachelor of Software Engineering students, Faculty of Engineering Technology, The Open University
          of Sri Lanka.
        </p>
      </div>
    </div>
  );
}

export default About;