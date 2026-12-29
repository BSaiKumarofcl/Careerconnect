import {useState, useEffect} from "react";
import { apiRequest } from "../services/api";
import {AuthContext} from "./AuthContext";
export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(() => Boolean(localStorage.getItem('token')));
    useEffect(() => {
        const token = localStorage.getItem('token');
        if (!token) {
            return;
        }
        apiRequest('/auth/me')
            .then(data => {
                setUser(data);
                setLoading(false);
            })
            .catch(() => {
                localStorage.removeItem('token');
                setLoading(false);
                setUser(null);
            })
            .finally(()=> setLoading(false));
        }, []);
        async function login(email, password) {
            const result = await apiRequest('/auth/login', {
                method: 'POST',
                body: JSON.stringify({ email, password })
            });
            localStorage.setItem('token', result.access_token);
            setUser(result.user);
        }
        async function logout() {
            localStorage.removeItem('token');
            setUser(null);
        }

        async function register(form) {
            await apiRequest('/auth/register', {
                method: 'POST',
                body: JSON.stringify(form)
            });
        }
        return (
            <AuthContext.Provider value={{ user, loading, login, logout, register }}>
                {children}
            </AuthContext.Provider>
        );
    }