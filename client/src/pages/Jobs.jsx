import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { modes, categories } from "../lib/listingOptions";
import { useTitle } from "../lib/useTitle";
import Summit from "../components/Summit";
import { Search, SearchX, SlidersHorizontal } from "lucide-react";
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
  useTitle("Jobs & Interns");
  const [searchParams, setSearchParams] = useSearchParams();
  const search = searchParams.get("search") || "";
  const type = searchParams.get("type") || "";
  const location = searchParams.get("location") || "";
  const mode = searchParams.get("workMode") || "";
  const category = searchParams.get("category") || "";
  const sort = searchParams.get("sort") || "latest";
  const rawPage = searchParams.get("page");
  const page = /^[1-9][0-9]{0,2}$/.test(rawPage || "") && Number(rawPage) <= 200 ? Number(rawPage) : 1;
  const params = new URLSearchParams();
  if (search.trim()) params.set("search", search.trim());
  if (type) params.set("type", type);
  if (location) params.set("location", location);
  if (mode) params.set("workMode", mode);
  if (category) params.set("category", category);
  if (sort !== "latest") params.set("sort", sort);
  params.set("page", String(page));
  const query = params.toString();
  const load = useCallback(async signal => {
    const res = await fetch(`${API}/api/jobs?${query}`, { signal });
    if (!res.ok) throw new Error("Failed to load jobs");
    const result = await res.json();
    if (result?.page !== page || typeof result.hasMore !== "boolean") throw new Error("Invalid page response");
    return { jobs: requireRecords(result.jobs), hasMore: result.hasMore };
  }, [query, page]);
  const { status, data, retry } = useRemoteData(query, load, { delay: 400 });
  const jobs = data?.jobs || [];
  const loading = status === "loading";
  const error = status === "error";
  const hasFilters = search || type || location || mode || category;

  const updateFilter = (name, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(name, value);
    else next.delete(name);
    next.delete("page");
    setSearchParams(next, { replace: true });
  };
  const clearFilters = () => setSearchParams({}, { replace: true });
  const goToPage = nextPage => {
    const next = new URLSearchParams(searchParams);
    next.set("page", String(nextPage));
    setSearchParams(next);
    window.scrollTo(0, 0);
  };

  return (
    <div className="wrap page">
      <section className="search-hero">
        <Summit/>
        <h1>Jobs & <em>Internships</em></h1>
        <div className="find"><Search size={18}/><input type="search" maxLength={100} placeholder="Search by job title" value={search} onChange={e=>updateFilter("search",e.target.value)} aria-label="Search by job title"/></div>
      </section>
      <div className="browse">
        <aside className="panel filters">
          <div className="between"><h2><SlidersHorizontal size={17}/> Filters</h2><button onClick={clearFilters}>Clear all</button></div>
          <label>Opportunity type<select className={selectClass} value={type} onChange={e=>updateFilter("type",e.target.value)}>
            <option value="">All types</option><option value="internship">Internship</option><option value="job">Job</option><option value="part-time">Part-time</option>
          </select></label>
          <label>Location<input type="search" list="cities" placeholder="All locations" value={location} maxLength={100} onChange={e=>updateFilter("location",e.target.value)}/></label>
          <datalist id="cities">{["Colombo","Kandy","Galle","Jaffna","Negombo","Matara","Kurunegala"].map(c=><option key={c} value={c}/>)}</datalist>
          <label>Work mode<select value={mode} onChange={e=>updateFilter("workMode",e.target.value)}><option value="">All work modes</option>{modes.map(m=><option key={m}>{m}</option>)}</select></label>
          <label>Technology category<select value={category} onChange={e=>updateFilter("category",e.target.value)}><option value="">All categories</option>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
        </aside>
        <section>
          <div className="between results"><div><h2>Explore opportunities</h2>
            {!loading&&!error&&<small aria-live="polite">{jobs.length} on this page · Page {page}</small>}</div>
            <select aria-label="Sort jobs" value={sort} onChange={e=>updateFilter("sort",e.target.value)}>
              <option value="latest">Newest first</option><option value="oldest">Oldest first</option><option value="stipend">Highest pay</option>
            </select>
          </div>
      {error && <LoadState status="error" label="jobs" onRetry={retry} />}

      {/* Loading skeletons */}
      {loading && (
        <div role="status" aria-label="Loading jobs" className="job-grid">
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
        <div className="job-grid">
          {jobs.map((job) => (
            <JobCard key={job._id} job={job} />
          ))}
        </div>
      )}
      {!loading && !error && (page > 1 || data?.hasMore) && (
        <nav aria-label="Job results pages" className="flex flex-wrap items-center justify-center gap-3 mt-6">
          <Button type="button" variant="secondary" disabled={page <= 1} onClick={() => goToPage(page - 1)}>Previous</Button>
          <span className="text-sm text-muted">Page {page}</span>
          <Button type="button" disabled={!data?.hasMore || page >= 200} onClick={() => goToPage(page + 1)}>Next</Button>
        </nav>
      )}
      {!loading && !error && page === 200 && <p className="text-sm text-muted text-center mt-4">Use narrower filters to find more jobs.</p>}
        </section>
      </div>
    </div>
  );
}

export default Jobs;