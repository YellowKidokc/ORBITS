import type { CSSProperties } from "react";
import { ORBITS_META, type LensKey, type OrbitsReport } from "@contracts/orbits";

interface OrbitNavigatorProps {
  report: OrbitsReport;
  activeLens: LensKey | null;
  onSelect: (key: LensKey) => void;
}

export function OrbitNavigator({ report, activeLens, onSelect }: OrbitNavigatorProps) {
  return (
    <div className="orbit-navigator" aria-label="Jump to an ORBITS lens">
      <div className="orbit-ring outer" aria-hidden="true" />
      <div className="orbit-ring inner" aria-hidden="true" />
      <div className="orbit-center" aria-hidden="true">
        <span>6 lenses</span>
        <strong>1 act</strong>
      </div>
      {ORBITS_META.map((meta, index) => {
        const lens = report.lenses.find((item) => item.key === meta.key);
        const style = {
          "--angle": `${index * 60}deg`,
          "--counter-angle": `${index * -60}deg`,
        } as CSSProperties;
        return (
          <button
            key={meta.key}
            type="button"
            className={`orbit-node ${activeLens === meta.key ? "active" : ""}`}
            style={style}
            data-verdict={lens?.verdict || "UNKNOWN"}
            onClick={() => onSelect(meta.key)}
            aria-label={`${meta.name}: ${lens?.verdict || "UNKNOWN"}. Open lens.`}
            title={`${meta.name} · ${meta.short}`}
          >
            <span>{meta.key}</span>
          </button>
        );
      })}
    </div>
  );
}
