import {useState} from "react";
import {useAuth} from "../context/AuthContext";
import {useNavigate, Link, useLocation} from "react-router-dom";

function Login() {
    const {login} = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');

    async function handleSubmit(e) {
        e.preventDefault();
        setError('');
        try {
            await login(email, password);
            navigate(location.state?.from?.pathname || '/', {replace:true});
        } catch {
            setError('Invalid email or password');
        }
    }

    return (
        <main className="auth-page">
            <section className="auth-showcase">
                <div className="auth-showcase-glow" />
                <Link className="auth-brand" to="/"><span className="brand-mark">CC</span>CareerConnect</Link>
                <div className="auth-quote">
                    <span className="eyebrow">Your next chapter</span>
                    <h1>Make work feel like progress.</h1>
                    <p>Find the role, team and opportunity that moves your career forward.</p>
                </div>
            </section>
            <section className="auth-panel">
                <form className="auth-form" onSubmit={handleSubmit}>
                    <div><span className="eyebrow">Welcome back</span><h2>Sign in to your account</h2></div>
                    {error && <p className="form-error">{error}</p>}
                    <label>Email address<input type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
                    <label>Password<input type="password" placeholder="Enter your password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
                    <button type="submit">Sign in <span>→</span></button>
                    <p className="auth-switch">New to CareerConnect? <Link to="/register">Create an account</Link></p>
                </form>
            </section>
        </main>
    );
}
export default Login;