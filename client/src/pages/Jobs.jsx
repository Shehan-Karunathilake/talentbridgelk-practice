import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { Search, SearchX, RotateCcw } from "lucide-react";
import { API } from "../lib/api";
import { useRemoteData } from "../lib/useRemoteData";
import { requireRecords } from "../lib/remoteData";
import LoadState from "../components/LoadState";
import JobCard from "../components/JobCard";
import JobCardSkeleton from "../components/JobCardSkeleton";
import EmptyState from "../components/EmptyState";
import Button from "../components/ui/Button";

const selectClass =
  "w-full sm:w-auto px-4 py-2.5 rounded-lg bg-surface-2 border border-border text-text focus:border-brand-500 focus:outline-none";

function Jobs() {
  const [searchParams, setSearchParams] = useSearchParams();
  const search = searchParams.get("search") || "";
  const type = searchParams.get("type") || "";
  const location = searchParams.get("location") || "";
  const params = new URLSearchParams();
  if (search.trim()) params.set("search", search.trim());
  if (type) params.set("type", type);
  if (location) params.set("location", location);
  const query = params.toString();
  const load = useCallback(async signal => {
    const res = await fetch(`${API}/api/jobs?${query}`, { signal });
    if (!res.ok) throw new Error("Failed to load jobs");
    return requireRecords(await res.json());
  }, [query]);
  const { status, data, retry } = useRemoteData(query, load, { delay: 400 });
  const jobs = data || [];
  const loading = status === "loading";
  const error = status === "error";
  const hasFilters = search || type || location;

  const updateFilter = (name, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(name, value);
    else next.delete(name);
    setSearchParams(next, { replace: true });
  };
  const clearFilters = () => setSearchParams({}, { replace: true });

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold">Find your next opportunity</h1>
      <p className="text-muted mt-1 mb-6">Internships and entry-level jobs in Sri Lanka.</p>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-6">
        <div className="relative w-full sm:flex-1 sm:min-w-[200px] min-w-0">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-surface-2 border border-border text-text placeholder:text-muted/70 focus:border-brand-500 focus:outline-none"
            placeholder="Search by job title"
            value={search}
            onChange={(e) => updateFilter("search", e.target.value)}
            aria-label="Search jobs"
          />
        </div>

        <select className={selectClass} value={type} onChange={(e) => updateFilter("type", e.target.value)} aria-label="Job type">
          <option value="">All types</option>
          <option value="internship">Internships</option>
          <option value="job">Jobs</option>
          <option value="part-time">Part-time</option>
        </select>

        <select className={selectClass} value={location} onChange={(e) => updateFilter("location", e.target.value)} aria-label="Location">
          <option value="">All locations</option>
          <option value="Colombo">Colombo</option>
          <option value="Kandy">Kandy</option>
          <option value="Galle">Galle</option>
        </select>

        {hasFilters && (
          <Button variant="ghost" onClick={clearFilters}>
            <RotateCcw size={16} /> Clear
          </Button>
        )}
      </div>

      {/* Results count */}
      {!loading && !error && (
        <p className="text-sm text-muted mb-4">
          {jobs.length} {jobs.length === 1 ? "result" : "results"}
        </p>
      )}

      {error && <LoadState status="error" label="jobs" onRetry={retry} />}

      {/* Loading skeletons */}
      {loading && (
        <div role="status" aria-label="Loading jobs" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <JobCardSkeleton key={n} />
          ))}
        </div>
      )}

      {/* Empty */}
      {!loading && !error && jobs.length === 0 && (
        <EmptyState
          icon={SearchX}
          title="No jobs found"
          text="Try a different keyword or remove some filters."
          action={hasFilters && <Button onClick={clearFilters}>Clear filters</Button>}
        />
      )}

      {/* Job cards */}
      {!loading && !error && jobs.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {jobs.map((job) => (
            <JobCard key={job._id} job={job} />
          ))}
        </div>
      )}
    </div>
  );
}

export default Jobs;