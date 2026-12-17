import axios from "axios";
import { authStore } from "../lib/storage";

// Backend URL (backend/.env PORT defaults to 4000).
const BASE = import.meta.env.VITE_API_URL || "http://localhost:4000";

const API = axios.create({
  baseURL: BASE,
  timeout: 20000,
  headers: { "Content-Type": "application/json" },
});

// Logged in: send the token with every request.
API.interceptors.request.use((config) => {
  const token = authStore.getSnapshot()?.token;
  if (token && !config.headers.Authorization) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// The token expired or the account is gone: log out in this browser.
API.interceptors.response.use(
  (res) => res,
  (err) => {
    const sentToken = err?.config?.headers?.Authorization;
    if (err?.response?.status === 401 && sentToken && sentToken === `Bearer ${authStore.getSnapshot()?.token}`) {
      authStore.set(null);
    }
    return Promise.reject(err);
  }
);

export default API;
