import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Heart } from "lucide-react";
import { apiFetch } from "../lib/api";
import { useTitle } from "../lib/useTitle";
import JobCard from "../components/JobCard";
import EmptyState from "../components/EmptyState";
import Button from "../components/ui/Button";

function SavedJobs() {
  useTitle("Saved Jobs");
  const [jobs, setJobs] = useState(null);

  useEffect(() => {
    apiFetch("/api/profile/saved")
      .then(setJobs)
      .catch(() => setJobs([]));
  }, []);

  if (!jobs) return <p className="p-8 text-muted">Loading...</p>;

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold">Saved jobs</h1>
      <p className="text-muted mt-1 mb-6">Jobs you bookmarked to review later.</p>

      {jobs.length === 0 ? (
        <EmptyState
          icon={Heart}
          title="Nothing saved yet"
          text="Tap the heart on a job to save it."
          action={<Link to="/jobs"><Button>Browse jobs</Button></Link>}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {jobs.map((job) => (
            <JobCard key={job._id} job={job} />
          ))}
        </div>
      )}
    </div>
  );
}

export default SavedJobs;