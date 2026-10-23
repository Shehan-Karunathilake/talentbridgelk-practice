import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Map, CheckCircle2, ExternalLink, Target } from "lucide-react";
import { apiFetch } from "../lib/api";
import { useTitle } from "../lib/useTitle";
import Card from "../components/ui/Card";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import EmptyState from "../components/EmptyState";

function Roadmap() {
  useTitle("Career Roadmap");
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    apiFetch("/api/roadmap/summary/all")
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);

  if (error) return <p className="p-8 text-danger">{error}</p>;
  if (!data) return <p className="p-8 text-muted">Loading your roadmap...</p>;

  const { mySkills, missing, totalJobs } = data;

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold flex items-center gap-2">
        <Map className="text-brand-400" /> My Career Roadmap
      </h1>
      <p className="text-muted mt-1 mb-6">
        Skills to learn next, ordered by how many of the {totalJobs} open jobs need them.
      </p>

      <Card className="mb-8">
        <p className="font-semibold flex items-center gap-2 mb-3">
          <CheckCircle2 size={18} className="text-success" /> Skills you have
        </p>
        {mySkills.length ? (
          <div className="flex flex-wrap gap-2">
            {mySkills.map((s) => (
              <Badge key={s} tone="success">{s}</Badge>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted">
            No skills added yet.{" "}
            <Link to="/profile" className="text-brand-400 underline">Add skills in your profile</Link>
          </p>
        )}
      </Card>

      {missing.length === 0 ? (
        <EmptyState
          icon={Target}
          title="You match every skill!"
          text="Nothing missing across current jobs. Browse and apply."
          action={<Link to="/jobs"><Button>Browse jobs</Button></Link>}
        />
      ) : (
        <ol className="relative border-l-2 border-border ml-3 space-y-6">
          {missing.map((m, i) => (
            <li key={m.skill} className="ml-6">
              <span className="absolute -left-[13px] flex items-center justify-center w-6 h-6 rounded-full bg-brand-600 text-xs font-bold">
                {i + 1}
              </span>
              <Card>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold text-lg">{m.skill}</h3>
                  <Badge tone="brand">
                    Needed in {m.jobsRequiring} job{m.jobsRequiring > 1 ? "s" : ""}
                  </Badge>
                </div>
                {m.resource ? (
                  <a
                    href={m.resource.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 mt-3 text-sm text-brand-400 hover:underline"
                  >
                    Start learning <ExternalLink size={14} />
                  </a>
                ) : (
                  <p className="text-sm text-muted mt-3">No learning link yet.</p>
                )}
              </Card>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export default Roadmap;