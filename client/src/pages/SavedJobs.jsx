import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { apiFetch } from "../lib/api";
import { readWithDeadline } from "../lib/remoteData";
import { useAuth } from "../context/useAuth";
import { useTitle } from "../lib/useTitle";
import JobCard from "../components/JobCard";
import EmptyState from "../components/EmptyState";
import Button from "../components/ui/Button";
import Badge from "../components/ui/Badge";

function SavedJobs() {
  const { user } = useAuth();
  return <SavedJobsContent key={user?.id || "guest"} />;
}

function SavedJobsContent() {
  useTitle("Saved Jobs");
  const [jobs, setJobs] = useState(null);
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    readWithDeadline(signal => apiFetch("/api/profile/saved", { signal }), controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        if (!Array.isArray(data)) throw new Error("Invalid saved jobs response");
        setJobs(data.filter(job => job?._id));
      })
      .catch(() => {
        if (!controller.signal.aborted) setError("Could not load saved jobs. Try again.");
      });
    return () => controller.abort();
  }, [revision]);

  const reload = () => {
    setJobs(null);
    setError("");
    setRevision(n => n + 1);
  };

  async function remove(id) {
    if (removing || error) return;
    setRemoving(id);
    try {
      await apiFetch(`/api/profile/saved/${id}`, {
        method: "PUT", body: JSON.stringify({ saved: false }),
      });
      setJobs(current => current.filter(job => job._id !== id));
    } catch {
      setError("Could not confirm removal. Refresh your saved jobs to check the result.");
    } finally {
      setRemoving(null);
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold">Saved jobs</h1>
      <p className="text-muted mt-1 mb-6">Jobs you bookmarked to review later.</p>
      {error ? (
        <div className="flex flex-wrap items-center gap-3" role="alert">
          <p className="text-danger">{error}</p>
          <Button onClick={reload}>Try again</Button>
        </div>
      ) : !jobs ? <p className="text-muted">Loading saved jobs...</p> : jobs.length === 0 ? (
        <EmptyState
          icon={Heart}
          title="Nothing saved yet"
          text="Tap the heart on a job to save it."
          action={<Button to="/jobs">Browse jobs</Button>}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {jobs.map(job => (
            <div key={job._id} className="min-w-0">
              <JobCard job={job} />
              <div className="mt-2 flex justify-end items-center gap-2">
                {job.isOpen === false && <Badge tone="warning">Closed</Badge>}
                <Button size="sm" variant="secondary" disabled={!!removing} onClick={() => remove(job._id)}>
                  {removing === job._id ? "Removing..." : "Remove saved job"}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default SavedJobs;
