import axios from 'axios';

export const api = axios.create({
  baseURL: '/api/v1',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// No Authorization header: authentication is the httpOnly cookie set by the
// API at login (sent automatically via withCredentials above). The API still
// accepts Bearer tokens for non-browser clients/tests.

api.interceptors.response.use(
  (response) => response,
  (error) => Promise.reject(error)
);

