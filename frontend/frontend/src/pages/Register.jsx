import { useState } from "react";
import {Link, useNavigate} from "react-router-dom";
import {useAuth} from "../context/AuthContext";

function Register() {
    const {register} = useAuth();
    const navigate = useNavigate();
    const [form, setForm] = useState({
        name: '',
        email: '',
        password: '',
        role: 'candidate'
    });
    const [error, setError] = useState('');

    function handleChange(e) {
        setForm({
            ...form,
            [e.target.name]: e.target.value
        });
    }
    async function handleSubmit(e) {
        e.preventDefault();
        setError('');
        try {
            await register(form);
            navigate('/login');
        } catch {
            setError('Registration failed. Please try again.');
        }
    }

    return (
        <main className="auth-page">
            <section className="auth-showcase">
                <div className="auth-showcase-glow" />
                <Link className="auth-brand" to="/"><span className="brand-mark">CC</span>CareerConnect</Link>
                <div className="auth-quote">
                    <span className="eyebrow">Join the community</span>
                    <h1>Great careers begin with one move.</h1>
                    <p>Whether you are hiring or getting hired, start with a profile built for momentum.</p>
                </div>
            </section>
            <section className="auth-panel">
                <form className="auth-form" onSubmit={handleSubmit}>
                    <div><span className="eyebrow">Create account</span><h2>Start your CareerConnect journey</h2></div>
                    {error && <p className="form-error">{error}</p>}
                    <label>Full name<input type="text" name="name" placeholder="Your name" value={form.name} onChange={handleChange} required /></label>
                    <label>Email address<input type="email" name="email" placeholder="you@example.com" value={form.email} onChange={handleChange} required /></label>
                    <label>Password<input type="password" name="password" placeholder="Minimum 6 characters" value={form.password} onChange={handleChange} required /></label>
                    <label>I am using CareerConnect as
                        <div className="role-picker">
                            <button type="button" className={form.role === 'candidate' ? 'active' : ''} onClick={() => setForm({...form, role:'candidate'})}><span>◇</span><b>Candidate</b><small>Find and apply for jobs</small></button>
                            <button type="button" className={form.role === 'recruiter' ? 'active' : ''} onClick={() => setForm({...form, role:'recruiter'})}><span>⌂</span><b>Recruiter</b><small>Post roles and hire talent</small></button>
                        </div>
                        <select name="role" value={form.role} onChange={handleChange} aria-label="Account role"><option value="candidate">Candidate</option><option value="recruiter">Recruiter</option></select>
                    </label>
                    <button type="submit">Create account <span>→</span></button>
                    <p className="auth-switch">Already have an account? <Link to="/login">Sign in</Link></p>
                </form>
            </section>
        </main>
    );
}
export default Register;