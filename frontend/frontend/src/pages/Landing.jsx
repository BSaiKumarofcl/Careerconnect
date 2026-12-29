import {useEffect, useMemo, useState} from "react";
import {Link} from "react-router-dom";
import {useAuth} from "../context/AuthContext";
import {apiRequest} from "../services/api";

const categories = [
    {name: "Design", icon: "✦"},
    {name: "Engineering", icon: "⌘"},
    {name: "Marketing", icon: "◈"},
    {name: "Finance", icon: "◇"},
];

function Landing() {
    const {user} = useAuth();
    const [localJobs, setLocalJobs] = useState([]);
    const [externalJobs, setExternalJobs] = useState([]);
    const [feedUpdated, setFeedUpdated] = useState(null);
    const [jobsLoading, setJobsLoading] = useState(true);
    const [feedError, setFeedError] = useState("");
    const featuredJobs = useMemo(() => [
        ...externalJobs.slice(0, 3).map((job) => ({...job, key:`external-${job.id}`, external:true})),
        ...localJobs.slice(0, 3).map((job) => ({...job, key:`local-${job.id}`, external:false})),
    ].slice(0, 4), [localJobs, externalJobs]);
    const heroJob = featuredJobs[0];

    useEffect(() => {
        let cancelled = false;
        const loadJobs = async () => {
            const [localResult, externalResult] = await Promise.allSettled([
                apiRequest("/jobs"),
                apiRequest("/external-jobs")
            ]);
            if (cancelled) return;
            if (localResult.status === "fulfilled") setLocalJobs(localResult.value);
            if (externalResult.status === "fulfilled") {
                setExternalJobs(externalResult.value.jobs || []);
                setFeedUpdated(externalResult.value.updated_at);
                setFeedError(externalResult.value.error || "");
            } else {
                setFeedError("External listings are temporarily unavailable.");
            }
            setJobsLoading(false);
        };
        loadJobs();
        const interval = window.setInterval(loadJobs, feedUpdated || feedError ? 15 * 60 * 1000 : 15 * 1000);
        return () => {
            cancelled = true;
            window.clearInterval(interval);
        };
    }, [feedError, feedUpdated]);

    return (
        <main className="landing-page">
            <section className="hero-section">
                <div className="hero-glow hero-glow-one" />
                <div className="hero-glow hero-glow-two" />
                <div className="hero-content">
                    <div className="hero-copy">
                        <span className="eyebrow">The next step starts here</span>
                        <h1>Build a career that <span>moves you forward.</span></h1>
                        <p>Discover thoughtful roles at ambitious companies, or find the people who will help your team grow.</p>
                        <div className="hero-actions">
                            {user?.role === "recruiter" ? (
                                <Link className="button button-primary" to="/post-job">Post a job <span>→</span></Link>
                            ) : (
                                <Link className="button button-primary" to="/jobs">Explore jobs <span>→</span></Link>
                            )}
                            {!user && <Link className="button button-secondary" to="/register">Create account</Link>}
                        </div>
                        <div className="hero-proof">
                            <span className="hero-proof-icon">✦</span>
                            <p><strong>Made for your next move</strong><br />one search, real opportunities</p>
                        </div>
                    </div>
                    <div className="hero-visual">
                        <div className="floating-card floating-card-main">
                            <div className="card-topline">
                                <span className="company-logo">{heroJob?.company?.charAt(0)?.toUpperCase() || "↗"}</span>
                                <span className="match-badge">{heroJob?.external ? "Live listing" : "Direct apply"}</span>
                            </div>
                            <h3>{heroJob?.title || "Your next opportunity"}</h3>
                            <p>{heroJob ? `${heroJob.company} · ${heroJob.location}` : "Explore a curated job marketplace"}</p>
                            <div className="role-tags"><span>{heroJob?.employment_type || "Full-time"}</span><span>{heroJob?.category?.split(",")[0] || "Career growth"}</span><span>{heroJob?.location || "All locations"}</span></div>
                            <div className="salary-row"><strong>{heroJob?.salary ? `$${Number(heroJob.salary).toLocaleString()}` : "Explore open roles"}</strong><span>{heroJob?.external ? `via ${heroJob.source}` : "CareerConnect"}</span></div>
                        </div>
                        <div className="floating-card floating-card-mini floating-card-top">
                            <span className="mini-icon">⌕</span>
                            <div><strong>Search by location</strong><p>Explore roles on the map</p></div>
                        </div>
                        <div className="floating-card floating-card-mini floating-card-bottom">
                            <span className="mini-icon mini-icon-purple">♡</span>
                            <div><strong>Save roles you love</strong><p>Keep your shortlist close</p></div>
                        </div>
                    </div>
                </div>
            </section>

            <section className="trust-strip">
                <span>One clear place to make your next move</span>
                <div><b>Explore</b><b>Compare</b><b>Save</b><b>Apply</b></div>
            </section>

            <section className="landing-section live-roles-section">
                <div className="section-heading">
                    <div><span className="eyebrow">Fresh opportunities</span><h2>Roles worth a closer look</h2></div>
                    <Link to="/jobs">Explore the marketplace <span>→</span></Link>
                </div>
                {feedUpdated && <p className="feed-refresh-note">External listings synced {new Date(feedUpdated).toLocaleString()} · refreshed automatically every 6 hours</p>}
                {feedError && <p className="feed-refresh-note">{feedError} Existing CareerConnect jobs are still available.</p>}
                {featuredJobs.length ? (
                    <div className="featured-jobs-grid">
                        {featuredJobs.map((job) => (
                            <article className="featured-job-card" key={job.key}>
                                <div className="featured-job-brand"><span className="company-mark">{job.company?.charAt(0)?.toUpperCase() || "C"}</span><span>{job.external ? `From ${job.source}` : "CareerConnect listing"}</span></div>
                                <h3>{job.title}</h3>
                                <p>{job.company} <span>·</span> {job.location}</p>
                                {job.summary && <p className="featured-summary">{job.summary}</p>}
                                <div className="featured-job-bottom">
                                    <span>{job.employment_type || "Full-time"}{job.remote ? " · Remote" : ""}</span>
                                    {job.external
                                        ? <a href={job.url} target="_blank" rel="noreferrer">View original ↗</a>
                                        : <Link to={`/jobs/${job.id}`}>View details →</Link>}
                                </div>
                            </article>
                        ))}
                    </div>
                ) : jobsLoading || (!feedUpdated && !feedError) ? (
                    <div className="live-jobs-empty"><span className="inline-spinner" /><p>Connecting to live job sources…</p></div>
                ) : (
                    <div className="live-jobs-empty"><p>No current listings are available. Try again shortly.</p><Link to="/jobs">Open the marketplace →</Link></div>
                )}
                <p className="feed-attribution">External listings are provided by <a href="https://jobicy.com/jobs-rss-feed" target="_blank" rel="noreferrer">Jobicy ↗</a>. Their source page remains the application destination.</p>
            </section>

            <section className="landing-section">
                <div className="section-heading">
                    <div><span className="eyebrow">Explore opportunities</span><h2>Find work that fits</h2></div>
                    <Link to="/jobs">Browse all jobs <span>→</span></Link>
                </div>
                <div className="category-grid">
                    {categories.map((category) => (
                        <Link className="category-card" to={`/jobs?search=${encodeURIComponent(category.name)}`} key={category.name}>
                            <span className="category-icon">{category.icon}</span>
                            <div><h3>{category.name}</h3><p>Explore open roles</p></div>
                            <span className="category-arrow">→</span>
                        </Link>
                    ))}
                </div>
            </section>

            <section className="landing-section process-section">
                <div className="section-heading centered">
                    <span className="eyebrow">Simple by design</span>
                    <h2>From search to offer</h2>
                </div>
                <div className="process-grid">
                    <article><span>01</span><h3>Create your profile</h3><p>Tell us what you do and what you are ready to do next.</p></article>
                    <article><span>02</span><h3>Discover matching roles</h3><p>Search roles with filters that keep opportunity in focus.</p></article>
                    <article><span>03</span><h3>Make your next move</h3><p>Apply quickly and keep every application organized.</p></article>
                </div>
            </section>

            <section className="cta-section">
                <span className="eyebrow">Start today</span>
                <h2>Your next great opportunity is closer than it looks.</h2>
                <div className="hero-actions">
                    <Link className="button button-primary" to="/register">Join CareerConnect</Link>
                    <Link className="button button-secondary" to="/jobs">View open roles</Link>
                </div>
            </section>
        </main>
    );
}

export default Landing;
