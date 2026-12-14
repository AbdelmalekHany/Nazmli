import { useEffect, useState } from "react";
import { getDayPhase } from "@/ui/design-system/dayPhase";
import { useMinuteNow } from "@/ui/design-system/motion";

/**
 * Page atmosphere, mounted once in AppShell: a haze tinted by the real time of
 * day, a slowly drifting geometric lattice, two soft orbs and film grain.
 * Looping motion pauses while the tab is hidden; reduced motion is handled in
 * atmosphere.css.
 */
export function AmbientBackground() {
  const [hidden, setHidden] = useState(false);
  const phase = getDayPhase(useMinuteNow());

  useEffect(() => {
    const sync = () => setHidden(document.hidden);
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);

  return (
    <div
      aria-hidden="true"
      data-phase={phase}
      data-paused={hidden ? "true" : "false"}
      className="nz-atmos"
    >
      <div className="nz-atmos__haze" />
      <div className="nz-atmos__lattice">
        <i />
      </div>
      <div className="nz-atmos__orb nz-atmos__orb--a" />
      <div className="nz-atmos__orb nz-atmos__orb--b" />
      <div className="nz-atmos__grain" />
    </div>
  );
}
