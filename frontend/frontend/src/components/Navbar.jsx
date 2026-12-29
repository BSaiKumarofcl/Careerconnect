import {Link,NavLink} from "react-router-dom";
import {useAuth} from "../context/AuthContext";
function Navbar() {
    const {user, logout} = useAuth();
    return (
        <nav className="navbar">
            <Link to="/" className="brand">
                <span className="brand-mark">CC</span>
                <span>CareerConnect</span>
            </Link>
            <div className="nav-links">
                {user?.role === 'recruiter' && (
                    <>
                        <NavLink to="/jobs">Marketplace</NavLink>
                        <NavLink to="/applications">Applications</NavLink>
                        <NavLink to="/post-job">Post Job</NavLink>
                    </>
                )} 
                {user?.role === 'candidate' && (
                    <>
                        <NavLink to="/jobs">Find Jobs</NavLink>
                        <NavLink to="/my-applications">My Applications</NavLink>
                    </>
                )}
                {!user && <NavLink to="/jobs">Explore Jobs</NavLink>}

                {user ? (
                    <>
                        <span className="nav-user"><span className="avatar">{user.name?.charAt(0)?.toUpperCase() || "U"}</span>{user.name}</span>
                        <button className="nav-logout" onClick={logout}>Log out</button>
                    </>
                ) : (
                    <>
                        <Link to="/login">Login</Link>
                        <Link to="/register">Register</Link>
                    </>
                )}
            </div>
        </nav>
    );
}
export default Navbar;