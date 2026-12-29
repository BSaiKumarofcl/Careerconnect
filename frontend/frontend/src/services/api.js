const API_URL = (
    import.meta.env.VITE_API_URL
    || (import.meta.env.DEV ? 'http://127.0.0.1:8001' : '')
).replace(/\/$/, '');

export async function apiRequest(path, options = {}) {
    if (!API_URL) {
        throw new Error('API is not configured. Set VITE_API_URL to the CareerConnect API URL.');
    }

    const token=localStorage.getItem('token');
    const url = `${API_URL}${path}`;
    const defaultOptions = {
        headers: {
            'Content-Type': 'application/json',
            ...(token ? {'Authorization': `Bearer ${token}`} : {})
        }
    };
    const mergedOptions = {
        ...defaultOptions,
        ...options,
        headers: {
            ...defaultOptions.headers,
            ...(options.headers || {})
        }
    };
    const response = await fetch(url, mergedOptions);
    if (!response.ok) {
        let detail = `HTTP error! status: ${response.status}`;
        try {
            const data = await response.json();
            if (typeof data.detail === 'string') detail = data.detail;
        } catch {
            // Keep the status-based message when the response is not JSON.
        }
        throw new Error(detail);
    }
    return response.json();
}