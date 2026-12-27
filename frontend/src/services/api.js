import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

/**
 * Centralized Axios API instance configured for secure HTTP-only cookies
 */
const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true, // Crucial for receiving and sending HTTP-only JWT cookies
  headers: {
    'Content-Type': 'application/json',
  },
});

// Response interceptor for centralized error message formatting
api.interceptors.response.use(
  (response) => response,
  (error) => {
    let message = 'An unexpected network error occurred.';
    if (error.response) {
      message = error.response.data?.message || `Request failed with status ${error.response.status}`;
    } else if (error.request) {
      message = 'Cannot reach TradeX AI backend server. Please verify backend is running on port 5000.';
    }
    error.formattedMessage = message;
    return Promise.reject(error);
  }
);

export default api;

