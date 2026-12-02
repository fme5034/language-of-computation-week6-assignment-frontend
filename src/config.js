// The backend's address, in one place.
// To point at a different backend, create a file called .env.local in this
// folder containing:  VITE_API_URL=http://some-other-address:8000
export const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";
