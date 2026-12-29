import {useState, useEffect} from 'react';
import {Link, useParams} from 'react-router-dom';
import { apiRequest } from '../services/api';
import {useAuth} from "../context/AuthContext";

function JobDetails(){
    const {jobId}=useParams();
    const [job,setJob]=useState(null);
    const [loading,setLoading]=useState(true);
    const [error,setError]=useState("");
    const {user}=useAuth();
    const [message,setMessage]=useState("");

    useEffect(()=>{
        apiRequest(`/jobs/${jobId}`)
        .then(setJob)
        .catch((err) => setError(err.message))
        .finally(() => setLoading(false));
    },[jobId]);

    async function applyJob(){
        setMessage("");
        try{
            await apiRequest(`/jobs/${jobId}/apply`,{method:'POST'});
            setMessage("Application submitted successfully!");
        } catch (err) {
            setError(err.message);
        }
    }
    if (loading) return <div className="page-loader"><span /><p>Loading job details...</p></div>;

    if (error) return <p className='error'>{error}</p>;

    if (!job) return <p>Job not found</p>;

    return(
        <main className="job-detail-page">
            <div className="job-detail-main">
                <div className="back-row"><Link to="/jobs">← All jobs</Link><span>Job details</span></div>
                <section className="job-detail-card">
                    <div className="detail-company-row">
                        <span className="company-mark detail-mark">{job.company?.charAt(0)?.toUpperCase() || "C"}</span>
                        <div><span className="eyebrow">{job.company}</span><h1>{job.title}</h1></div>
                    </div>
                    <div className="detail-tags"><span>⌖ {job.location}</span><span>◷ Full-time</span><span>$ {job.salary ? Number(job.salary).toLocaleString() : "Salary not disclosed"}</span></div>
                    <h2>About the role</h2>
                    <p className="detail-description">{job.description}</p>
                    {message && <p className="success-message">✓ {message}</p>}
                    {error && <p className="error">{error}</p>}
                </section>
            </div>
            <aside className="apply-panel">
                <span className="eyebrow">Application</span>
                <h2>Interested in this role?</h2>
                {user?.role === 'candidate' ? (
                    <button className="button button-primary full-width" onClick={applyJob}>Apply now <span>→</span></button>
                ) : user ? (
                    <p>Sign in with a candidate account to apply.</p>
                ) : (
                    <Link className="button button-primary full-width" to="/login" state={{from:{pathname:`/jobs/${jobId}`}}}>Sign in to apply</Link>
                )}
                <div className="apply-facts"><p><span>Response time</span><strong>Within 3 days</strong></p><p><span>Work style</span><strong>Flexible</strong></p></div>
            </aside>
        </main>
    );
}
export default JobDetails;