import {lazy, Suspense, useEffect, useMemo, useState} from "react";
import {Link, useSearchParams} from "react-router-dom";
import {apiRequest} from "../services/api";
import {useAuth} from "../context/AuthContext";

const JobMap = lazy(() => import("../components/JobMap"));

function Jobs() {
    const [searchParams] = useSearchParams();
    const [localJobs, setLocalJobs] = useState([]);
    const [externalJobs, setExternalJobs] = useState([]);
    const [search, setSearch] = useState(() => searchParams.get("search") || "");
    const [locationSearch, setLocationSearch] = useState("");
    const [workplace, setWorkplace] = useState("all");
    const [jobType, setJobType] = useState("all");
    const [savedOnly, setSavedOnly] = useState(false);
    const [view, setView] = useState("list");
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [feedUpdated, setFeedUpdated] = useState(null);
    const [feedError, setFeedError] = useState("");
    const [savedIds, setSavedIds] = useState(() => {
        try {
            const saved = JSON.parse(localStorage.getItem("careerconnect-saved-jobs") || "[]");
            return Array.isArray(saved) ? saved : [];
        } catch {
            return [];
        }
    });
    const {user} = useAuth();

    useEffect(() => {
        let cancelled = false;
        const loadJobs = () => Promise.allSettled([apiRequest("/jobs"), apiRequest("/external-jobs")])
            .then(([localResult, externalResult]) => {
                if (cancelled) return;
                if (localResult.status === "fulfilled") setLocalJobs(localResult.value);
                else setError(localResult.reason.message);
                if (externalResult.status === "fulfilled") {
                    setExternalJobs(externalResult.value.jobs || []);
                    setFeedUpdated(externalResult.value.updated_at);
                    setFeedError(externalResult.value.error || "");
                } else {
                    setFeedError("External job feed is temporarily unavailable.");
                }
            })
            .finally(() => { if (!cancelled) setLoading(false); });
        loadJobs();
        const interval = window.setInterval(loadJobs, feedUpdated || feedError ? 15 * 60 * 1000 : 15 * 1000);
        return () => { cancelled = true; window.clearInterval(interval); };
    }, [feedError, feedUpdated]);

    const allJobs = useMemo(() => [
        ...localJobs.map((job) => ({...job, mapKey:`local-${job.id}`, external:false, source:"CareerConnect"})),
        ...externalJobs.map((job) => ({...job, mapKey:`external-${job.id}`, external:true})),
    ], [localJobs, externalJobs]);

    const filteredJobs = allJobs.filter((job) => {
        const searchText = `${job.title} ${job.company} ${job.location} ${job.category || ""} ${job.summary || ""}`.toLowerCase();
        const matchesSearch = searchText.includes(search.toLowerCase());
        const matchesLocation = job.location.toLowerCase().includes(locationSearch.toLowerCase());
        const matchesWorkplace = workplace === "all" ||
            (workplace === "remote" ? job.remote || /remote|worldwide/i.test(job.location) : !job.remote && !/remote|worldwide/i.test(job.location));
        const matchesType = jobType === "all" || (job.employment_type || "").toLowerCase().includes(jobType);
        const matchesSaved = !savedOnly || savedIds.includes(job.mapKey);
        return matchesSearch && matchesLocation && matchesWorkplace && matchesType && matchesSaved;
    });
    const pageSize = 12;
    const pageCount = Math.max(1, Math.ceil(filteredJobs.length / pageSize));
    const currentPage = Math.min(page, pageCount);
    const visibleJobs = filteredJobs.slice((currentPage - 1) * pageSize, currentPage * pageSize);

    function toggleSaved(job) {
        setSavedIds((current) => {
            const next = current.includes(job.mapKey)
                ? current.filter((id) => id !== job.mapKey)
                : [...current, job.mapKey];
            localStorage.setItem("careerconnect-saved-jobs", JSON.stringify(next));
            return next;
        });
    }
    function updateFilter(setter, value) {
        setPage(1);
        setter(value);
    }
    function clearFilters() {
        setPage(1);
        setSearch("");
        setLocationSearch("");
        setWorkplace("all");
        setJobType("all");
        setSavedOnly(false);
    }

    if (loading) return <div className="page-loader"><span /><p>Loading opportunities...</p></div>;

    return (
        <main className="dashboard-page candidate-page">
            <aside className="dashboard-sidebar">
                <div className="sidebar-label">{user?.role === "recruiter" ? "Recruiter workspace" : "Career workspace"}</div>
                <nav>
                    <Link className="sidebar-link active" to="/jobs"><span>⌕</span>Job marketplace</Link>
                    {user?.role === "candidate" && <Link className="sidebar-link" to="/my-applications"><span>▤</span>My applications</Link>}
                    {user?.role === "recruiter" && <Link className="sidebar-link" to="/applications"><span>▤</span>My applicants</Link>}
                </nav>
                <div className="filter-card">
                    <h3>Workplace</h3>
                    <label><input type="radio" name="workplace" checked={workplace === "all"} onChange={() => updateFilter(setWorkplace, "all")} /> All locations</label>
                    <label><input type="radio" name="workplace" checked={workplace === "remote"} onChange={() => updateFilter(setWorkplace, "remote")} /> Remote</label>
                    <label><input type="radio" name="workplace" checked={workplace === "onsite"} onChange={() => updateFilter(setWorkplace, "onsite")} /> On-site / hybrid</label>
                    <h3>Employment</h3>
                    <select value={jobType} onChange={(event) => updateFilter(setJobType, event.target.value)} aria-label="Filter by employment type">
                        <option value="all">Any type</option>
                        <option value="full-time">Full-time</option>
                        <option value="part-time">Part-time</option>
                        <option value="contract">Contract</option>
                        <option value="internship">Internship</option>
                    </select>
                    <button className={`saved-filter ${savedOnly ? "active" : ""}`} onClick={() => updateFilter(setSavedOnly, !savedOnly)}>♡ Saved jobs ({savedIds.length})</button>
                </div>
                <div className="sidebar-card">
                    <span className="sidebar-card-icon">✦</span>
                    <h3>Keep your search moving</h3>
                    <p>Save promising roles and compare them later.</p>
                </div>
            </aside>
            <section className="dashboard-main">
                <header className="dashboard-header">
                    <div>
                        <span className="eyebrow">Discover opportunities</span>
                        <h1>Find your next role</h1>
                        <p className="results-count">{filteredJobs.length} opportunities matching your search</p>
                    </div>
                    <div className="search-controls">
                        <div className="search-box">
                            <span>⌕</span>
                            <input aria-label="Search jobs" placeholder="Search title, company or skills" value={search} onChange={(event) => updateFilter(setSearch, event.target.value)} />
                        </div>
                        <div className="search-box location-search">
                            <span>⌖</span>
                            <input aria-label="Filter by location" placeholder="Location" value={locationSearch} onChange={(event) => updateFilter(setLocationSearch, event.target.value)} />
                        </div>
                    </div>
                </header>
                {error && <p className="error">{error}</p>}
                <div className="market-toolbar">
                    <div>
                        <button className={view === "list" ? "active" : ""} onClick={() => setView("list")}>☷ List</button>
                        <button className={view === "map" ? "active" : ""} onClick={() => setView("map")}>⌖ Map</button>
                    </div>
                    <span>{feedUpdated ? `External feed synced ${new Date(feedUpdated).toLocaleString()}` : "External feed syncing"} · Every 6 hours</span>
                </div>
                {feedError && <p className="feed-refresh-note">{feedError} Showing all available CareerConnect listings.</p>}
                {view === "map" && (
                    <Suspense fallback={<div className="map-loading-state"><span className="inline-spinner" /> Loading interactive map…</div>}>
                        <JobMap jobs={filteredJobs} />
                    </Suspense>
                )}
                {view === "list" && (
                    <div className="job-grid">
                        {visibleJobs.map((job) => (
                            <article className="job-card dashboard-job-card" key={job.mapKey}>
                                <div className="job-card-head">
                                    <span className={`company-mark ${job.external ? "external-mark" : ""}`}>{job.company?.charAt(0)?.toUpperCase() || "C"}</span>
                                    <button
                                        className={`bookmark-button ${savedIds.includes(job.mapKey) ? "saved" : ""}`}
                                        aria-label={savedIds.includes(job.mapKey) ? "Remove saved job" : "Save job"}
                                        aria-pressed={savedIds.includes(job.mapKey)}
                                        onClick={() => toggleSaved(job)}
                                    >{savedIds.includes(job.mapKey) ? "♥" : "♡"}</button>
                                </div>
                                <div className="job-card-meta"><span>{job.external ? `From ${job.source}` : "CareerConnect"}</span><span>{job.external ? "External listing" : "Direct apply"}</span></div>
                                <h2>{job.title}</h2>
                                <p className="job-company">{job.company}</p>
                                <p className="job-location">⌖ {job.location}</p>
                                {job.summary && <p className="job-summary">{job.summary}</p>}
                                <div className="role-tags">
                                    <span>{job.employment_type || "Full-time"}</span>
                                    {job.category && <span>{job.category.split(",")[0]}</span>}
                                    {job.remote && <span>Remote</span>}
                                </div>
                                <div className="job-card-footer">
                                    <strong>{job.salary ? `$${Number(job.salary).toLocaleString()}` : "Salary not disclosed"}</strong>
                                    {job.external
                                        ? <a href={job.url} target="_blank" rel="noreferrer">Source & apply ↗</a>
                                        : <Link to={`/jobs/${job.id}`}>View role</Link>}
                                </div>
                            </article>
                        ))}
                    </div>
                )}
                {view === "list" && pageCount > 1 && (
                    <nav className="job-pagination" aria-label="Job result pages">
                        <button disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>← Previous</button>
                        <span>Page {currentPage} of {pageCount}</span>
                        <button disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)}>Next →</button>
                    </nav>
                )}
                {!filteredJobs.length && (
                    <div className="empty-state">
                        <span>⌕</span><h3>No matching roles just yet</h3>
                        <p>Try clearing a filter or changing your search terms.</p>
                        <button onClick={clearFilters}>Clear filters</button>
                    </div>
                )}
            </section>
            <aside className="dashboard-insights">
                <div className="insight-card">
                    <div className="insight-title"><span>Recommended</span><b>•••</b></div>
                    <h3>Complete your search</h3>
                    <p>Use role, location and company filters to find stronger matches.</p>
                    <div className="progress-track"><span /></div>
                </div>
                <div className="insight-card stat-card">
                    <span className="stat-label">On this marketplace</span>
                    <strong>{allJobs.length}</strong>
                    <p>open opportunities</p>
                </div>
                <div className="feed-attribution">External listings by <a href="https://jobicy.com/jobs-rss-feed" target="_blank" rel="noreferrer">Jobicy ↗</a>. Apply on the original listing.</div>
            </aside>
        </main>
    );
}

export default Jobs;
