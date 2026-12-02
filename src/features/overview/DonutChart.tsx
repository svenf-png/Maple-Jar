import { type CSSProperties, useId } from 'react';
import styles from './DonutChart.module.css';
import { donutDashes } from './donut-model';

export interface DonutSlice {
  key: string;
  /** Kategoriefarbe aus den Daten oder ein Token (`var(--…)`). */
  color: string;
  /** Nur für die Winkel; Näherung genügt. */
  value: number;
}

interface Props {
  slices: readonly DonutSlice[];
  /** Vollständiger Satz für Screenreader. */
  label: string;
  size?: number;
  /** Kurzer Text in der Ringmitte (z. B. Gesamtsumme); steht bereits im `label`. */
  center?: { value: string; caption: string };
}

const GAP = 2;

/** Ring mit 2-px-Lücken zwischen den Segmenten. Sweep nur ohne reduzierte Bewegung. */
export function DonutChart({ slices, label, size = 96, center }: Props) {
  const maskId = `donut-${useId().replace(/\W/g, '')}`;
  const r = 34;
  const stroke = 14;
  const c = 2 * Math.PI * r;
  const dashes = donutDashes(
    slices.map((s) => s.value),
    c,
    GAP,
  );
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      role="img"
      aria-label={label}
      className={styles.svg}
    >
      <defs>
        <mask id={maskId}>
          <circle
            className={styles.sweep}
            cx="50"
            cy="50"
            r={r}
            fill="none"
            stroke="white"
            strokeWidth={stroke + 2}
            strokeDasharray={c}
            style={{ '--len': c } as CSSProperties}
            transform="rotate(-90 50 50)"
          />
        </mask>
      </defs>
      <g mask={`url(#${maskId})`}>
        {slices.map((s, i) => {
          const d = dashes[i];
          if (!d || d.len <= 0) return null;
          return (
            <circle
              key={s.key}
              cx="50"
              cy="50"
              r={r}
              fill="none"
              style={{ stroke: s.color }}
              strokeWidth={stroke}
              strokeDasharray={`${d.len} ${c - d.len}`}
              strokeDashoffset={d.offset}
              transform="rotate(-90 50 50)"
            />
          );
        })}
      </g>
      {center ? (
        <g>
          <text
            x="50"
            y="50"
            textAnchor="middle"
            className={`${styles.centerValue} num`}
            style={{ fontSize: center.value.length > 5 ? 12 : 15 }}
          >
            {center.value}
          </text>
          <text x="50" y="62" textAnchor="middle" className={styles.centerCaption}>
            {center.caption}
          </text>
        </g>
      ) : null}
    </svg>
  );
}
