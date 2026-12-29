import {useState} from 'react';
import {Link, useNavigate} from 'react-router-dom';
import { apiRequest } from '../services/api';

function PostJob(){
    const [form,setForm]=useState({
        title:"",
        company:"",
        location:"",
        description:"",
        salary:""
    });
    const [error,setError]=useState("");
    const navigate=useNavigate();

    function handleChange(e){
        setForm({
            ...form,
            [e.target.name]:e.target.value
        });
    }

    async function handleSubmit(e){
        e.preventDefault();
        setError("");
        try{
            await apiRequest("/jobs",{
                method:'POST',
                body:JSON.stringify({...form, salary:Number(form.salary)})
            });
            navigate("/jobs");
        } catch(err){
            setError(err.message);
        }
    }
        return (
            <main className="post-job-page">
                <header className="post-job-header">
                    <Link className="back-link" to="/applications">← Back to applications</Link>
                    <span className="eyebrow">Hiring workspace</span>
                    <div><h1>Create a new job</h1><p>Build a clear job brief that helps the right candidates understand the role.</p></div>
                </header>
                <div className="post-job-layout">
                    <form className="job-builder-form" onSubmit={handleSubmit}>
                        {error && <p className="form-error">{error}</p>}
                        <section className="builder-section">
                            <div className="builder-section-title"><span>01</span><div><h2>Role basics</h2><p>Set the identity, team and publishing state.</p></div></div>
                            <label>Job title<input type="text" name="title" placeholder="Senior Frontend Developer" value={form.title} onChange={handleChange} required /></label>
                            <div className="form-grid">
                                <label>Company<input type="text" name="company" placeholder="Your company" value={form.company} onChange={handleChange} required /></label>
                                <label>Location<input type="text" name="location" placeholder="City or Remote" value={form.location} onChange={handleChange} required /></label>
                            </div>
                            <label>Annual salary (USD)<input type="number" name="salary" placeholder="90000" value={form.salary} onChange={handleChange} required /></label>
                        </section>
                        <section className="builder-section">
                            <div className="builder-section-title"><span>02</span><div><h2>Candidate signals</h2><p>Describe what great looks like for this role.</p></div></div>
                            <label>Role description<textarea name="description" placeholder="Describe the team, mission and impact..." value={form.description} onChange={handleChange} required /></label>
                        </section>
                        <button className="button button-primary publish-button" type="submit">Publish job <span>→</span></button>
                    </form>
                    <aside className="job-preview">
                        <span className="eyebrow">Live preview</span>
                        <h2>{form.title || "Untitled role"}</h2>
                        <p className="preview-company">{form.company || "Company"} · {form.location || "Location"}</p>
                        <div className="preview-progress"><span /></div>
                        <div className="preview-grid">
                            <div><span>Department</span><strong>{form.title ? "Product" : "Not set"}</strong></div>
                            <div><span>Salary</span><strong>{form.salary ? `$${Number(form.salary).toLocaleString()}` : "Not set"}</strong></div>
                            <div><span>Type</span><strong>Full-time</strong></div>
                            <div><span>Status</span><strong>Draft</strong></div>
                        </div>
                        <div className="preview-checklist">
                            <p className={form.title ? "done" : ""}><span>✓</span> Role title</p>
                            <p className={form.company ? "done" : ""}><span>✓</span> Company details</p>
                            <p className={form.description ? "done" : ""}><span>✓</span> Role description</p>
                        </div>
                    </aside>
                </div>
            </main>
        );
}
export default PostJob;