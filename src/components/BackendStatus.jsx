import { useEffect, useState } from "react";
import { api } from "../api.js";

// Shows a warning banner if the backend doesn't answer /health.
export default function BackendStatus() {
  const [down, setDown] = useState(false);

  useEffect(() => {
    api("/health").catch(() => setDown(true));
  }, []);

  if (!down) return null;
  return (
    <div className="alert alert-error" role="alert">
      The library backend isn't answering. Open Docker Desktop, wait for
      "Engine running", start the backend, then reload this page.
    </div>
  );
}
