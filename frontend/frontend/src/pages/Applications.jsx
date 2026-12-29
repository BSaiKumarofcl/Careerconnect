import { useState,useEffect } from "react";
import {apiRequest} from "../services/api";

function Applications(){
    const [applications,setApplications]=useState([]);
    const [error,setError]=useState("");

    useEffect(()=>{
        apiRequest("/applications/recruiter")
        .then(setApplications)
        .catch((err) => setError(err.message));
    },[]);

    return (
        <main className="applications-page">
            <header className="applications-header">
                <div><span className="eyebrow">Recruiter workspace</span><h1>Applications</h1></div>
                <a className="button button-primary" href="/post-job">Post a new role</a>
            </header>
            <div className="applications-layout">
            <aside className="applications-sidebar">
                <div className="sidebar-stat"><span>Total applications</span><strong>{applications.length}</strong></div>
                <div className="sidebar-stat"><span>New candidates</span><strong>{applications.filter((item)=>item.status==="pending").length}</strong></div>
            </aside>
            <section className="applications-list">
            {error && <p className="error">{error}</p>}
            {applications.map((application)=>(
                <article className="application-card" key={application.id}>
                    <span className="candidate-avatar">{application.candidate?.name?.charAt(0)?.toUpperCase() || "C"}</span>
                    <div className="application-main">
                    <span className="eyebrow">{application.job?.title || "Job"}</span>
                    <h3>{application.candidate?.name || "Candidate"}</h3>
                    <p><strong>Application:</strong> {application.id}</p>
                    <p><strong>Email:</strong> {application.candidate?.email || "Not available"}</p>
                    </div>
                    <span className={`status-pill status-${application.status}`}>{application.status}</span>
                    <button className="more-button" aria-label="More application actions">•••</button>
                </article>
            ))}
            {!error && !applications.length && <p>No applications found.</p>}
            </section>
            </div>
        </main>
    );
}
export default Applications;