import { useEffect, useState } from "react";

export function AmbientBackground() {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const sync = () => setHidden(document.hidden);
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      <div className={hidden ? "" : "nz-aurora"}>
        <i />
        <i />
        <i />
        <i />
      </div>
    </div>
  );
}
