import type { ReactNode } from "react";

type Props = {
  /** 0–100, or null when there is nothing to measure yet. */
  value: number | null;
  size?: number;
  stroke?: number;
  children?: ReactNode;
  label?: string;
};

export function Ring({ value, size = 96, stroke = 8, children, label }: Props) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = value === null ? 0 : Math.min(100, Math.max(0, value));
  return (
    <div
      className="ring2"
      style={{ width: size, height: size }}
      role={label ? "img" : undefined}
      aria-label={label}
    >
      <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle className="ring2-track" cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} />
        <circle
          className="ring2-prog"
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={stroke}
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct / 100)}
        />
      </svg>
      <span className="ring2-center" aria-hidden={label ? true : undefined}>
        {children ?? (
          <b style={{ fontSize: size * 0.28 }}>
            {value === null ? "—" : <>{value}<small>%</small></>}
          </b>
        )}
      </span>
    </div>
  );
}
