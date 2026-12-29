import {useEffect, useState} from "react";
import { apiRequest } from "../services/api";

function MyApplications(){
    const [applications,setApplications]=useState([]);
    const [error,setError]=useState("");

    useEffect(()=>{
        apiRequest("/applications/mine")
        .then(setApplications)
        .catch((err) => setError(err.message));
    }
,[]);
    return (
        <main className="applications-page candidate-applications">
            <header className="applications-header">
                <div><span className="eyebrow">Candidate workspace</span><h1>My applications</h1></div>
                <a className="button button-primary" href="/jobs">Find more jobs</a>
            </header>
            <section className="applications-list full-list">
            {error && <p className="error">{error}</p>}
            {applications.map((application)=>(
                <article className="application-card" key={application.id}>
                    <span className="candidate-avatar">{application.job?.company?.charAt(0)?.toUpperCase() || "C"}</span>
                    <div className="application-main">
                        <span className="eyebrow">{application.job?.company || "Company"}</span>
                        <h3>{application.job?.title || "Job"}</h3>
                        <p>{application.job?.location || "Location"} · Application #{application.id}</p>
                    </div>
                    <span className={`status-pill status-${application.status}`}>{application.status}</span>
                </article>
            ))}
            {!error && !applications.length && <p>You have not applied to any jobs.</p>}
            </section>
        </main>
    );
}
export default MyApplications;