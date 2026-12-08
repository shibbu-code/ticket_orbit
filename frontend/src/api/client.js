import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export const apiClient = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('to_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const message =
      error.response?.data?.message ||
      error.message ||
      'An unexpected error occurred.';
    const code = error.response?.data?.code || 'REQUEST_FAILED';
    const status = error.response?.status || 500;
    const enriched = new Error(message);
    enriched.code = code;
    enriched.status = status;
    enriched.details = error.response?.data?.details || null;
    return Promise.reject(enriched);
  }
);
