// Small dependency-free SVG charts for the admin dashboard.
// Single series only: the card title names it, so no legend box.
// Every chart has a hover/focus tooltip and a table view toggle.
import { useEffect, useRef, useState } from 'react';

const SERIES = 'var(--chart-series, #007bff)';

function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!ref.current) return undefined;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

/** Rounds an axis max up to a "nice" number and returns 4 ticks. */
function niceTicks(max) {
  if (max <= 0) return [0, 1, 2, 3, 4];
  const raw = max / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw);
  return [0, 1, 2, 3, 4].map((i) => i * step);
}

export const compact = (n) =>
  new Intl.NumberFormat('en-PH', { notation: 'compact', maximumFractionDigits: 1 }).format(n);

function Tooltip({ x, y, title, value, width }) {
  const left = Math.min(Math.max(x, 70), width - 70);
  return (
    <div className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg border border-ink-200 bg-white px-3 py-2 text-left shadow-lg" style={{ left, top: y - 10 }}>
      <p className="text-sm font-semibold tabular-nums text-ink-900">{value}</p>
      <p className="flex items-center gap-1.5 text-xs text-ink-500">
        <span className="inline-block h-0.5 w-3 rounded" style={{ background: SERIES }} />
        {title}
      </p>
    </div>
  );
}

export function DataTable({ rows, labelHead, valueHead }) {
  return (
    <div className="max-h-64 overflow-y-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-ink-200 text-left text-xs text-ink-500">
            <th className="py-2 font-medium">{labelHead}</th>
            <th className="py-2 text-right font-medium">{valueHead}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-ink-100">
          {rows.map((r) => (
            <tr key={r.label}>
              <td className="py-2 text-ink-600">{r.label}</td>
              <td className="py-2 text-right tabular-nums text-ink-800">{r.display}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const PAD = { top: 12, right: 8, bottom: 28, left: 44 };

/** Vertical bars, 4px rounded tops anchored to the baseline. */
export function BarChart({ data, height = 200, format, seriesName }) {
  const [ref, width] = useWidth();
  const [hover, setHover] = useState(null);
  const max = Math.max(...data.map((d) => d.value), 0);
  const ticks = niceTicks(max);
  const top = ticks.at(-1);
  const innerW = Math.max(0, width - PAD.left - PAD.right);
  const innerH = height - PAD.top - PAD.bottom;
  const slot = data.length ? innerW / data.length : 0;
  const barW = Math.min(28, Math.max(6, slot * 0.45));
  const y = (v) => PAD.top + innerH - (v / top) * innerH;

  return (
    <div ref={ref} className="relative" onMouseLeave={() => setHover(null)}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={`${seriesName} bar chart`}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--color-ink-200)" strokeWidth="1" strokeDasharray={t === 0 ? '' : '3 4'} />
              <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-ink-500 text-[11px]">{compact(t)}</text>
            </g>
          ))}
          {data.map((d, i) => {
            const cx = PAD.left + slot * i + slot / 2;
            const h = Math.max(0, (d.value / top) * innerH);
            const x = cx - barW / 2;
            const yTop = PAD.top + innerH - h;
            const r = Math.min(4, h);
            const path = h > 0 ? `M${x},${PAD.top + innerH} V${yTop + r} Q${x},${yTop} ${x + r},${yTop} H${x + barW - r} Q${x + barW},${yTop} ${x + barW},${yTop + r} V${PAD.top + innerH} Z` : '';
            const active = hover === i;
            return (
              <g key={d.label}>
                {path && <path d={path} fill={SERIES} opacity={hover == null || active ? 1 : 0.55} />}
                {(slot >= 30 || active || (data.length - 1 - i) % 2 === 0) && (
                  <text x={cx} y={height - 8} textAnchor="middle" className={`text-[11px] ${active ? 'fill-ink-800' : 'fill-ink-500'}`}>{d.short || d.label}</text>
                )}
                {/* hit target: the whole column, bigger than the bar */}
                <rect
                  x={PAD.left + slot * i}
                  y={PAD.top}
                  width={slot}
                  height={innerH}
                  fill="transparent"
                  tabIndex={0}
                  aria-label={`${d.label}: ${format(d.value)}`}
                  onMouseEnter={() => setHover(i)}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover(null)}
                  className="cursor-pointer outline-none"
                />
              </g>
            );
          })}
        </svg>
      )}
      {hover != null && width > 0 && (
        <Tooltip width={width} x={PAD.left + slot * hover + slot / 2} y={y(data[hover].value)} title={`${seriesName} · ${data[hover].label}`} value={format(data[hover].value)} />
      )}
    </div>
  );
}

/** Area + 2px line with a snapping crosshair. */
export function AreaChart({ data, height = 240, format, seriesName }) {
  const [ref, width] = useWidth();
  const [hover, setHover] = useState(null);
  const max = Math.max(...data.map((d) => d.value), 0);
  const ticks = niceTicks(max);
  const top = ticks.at(-1);
  const innerW = Math.max(0, width - PAD.left - PAD.right);
  const innerH = height - PAD.top - PAD.bottom;
  const x = (i) => PAD.left + (data.length > 1 ? (i / (data.length - 1)) * innerW : innerW / 2);
  const y = (v) => PAD.top + innerH - (v / top) * innerH;
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i)},${y(d.value)}`).join(' ');
  const area = data.length ? `${line} L${x(data.length - 1)},${PAD.top + innerH} L${x(0)},${PAD.top + innerH} Z` : '';
  const labelEvery = Math.ceil(data.length / 6);

  const onMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const i = Math.round(((px - PAD.left) / innerW) * (data.length - 1));
    setHover(Math.max(0, Math.min(data.length - 1, i)));
  };

  return (
    <div ref={ref} className="relative">
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={`${seriesName} area chart`} onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
          <defs>
            <linearGradient id="area-fill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" style={{ stopColor: SERIES }} stopOpacity="0.28" />
              <stop offset="100%" style={{ stopColor: SERIES }} stopOpacity="0" />
            </linearGradient>
          </defs>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--color-ink-200)" strokeWidth="1" strokeDasharray={t === 0 ? '' : '3 4'} />
              <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-ink-500 text-[11px]">{compact(t)}</text>
            </g>
          ))}
          {data.map((d, i) =>
            i % labelEvery === 0 || i === data.length - 1 ? (
              <text key={d.label} x={x(i)} y={height - 8} textAnchor="middle" className="fill-ink-500 text-[11px]">{d.short}</text>
            ) : null,
          )}
          <path d={area} fill="url(#area-fill)" />
          <path d={line} fill="none" stroke={SERIES} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          {hover != null && (
            <>
              <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + innerH} stroke="var(--color-ink-400)" strokeWidth="1" />
              <circle cx={x(hover)} cy={y(data[hover].value)} r="5" fill={SERIES} stroke="var(--admin-surface, #fff)" strokeWidth="2" />
            </>
          )}
        </svg>
      )}
      {hover != null && width > 0 && <Tooltip width={width} x={x(hover)} y={y(data[hover].value)} title={`${seriesName} · ${data[hover].label}`} value={format(data[hover].value)} />}
    </div>
  );
}

/** Semicircle progress gauge for a single headline percentage. */
export function Gauge({ percent, label }) {
  const p = Math.max(0, Math.min(100, percent));
  const r = 80;
  const c = Math.PI * r;
  return (
    <svg viewBox="0 0 200 120" className="mx-auto w-full max-w-[260px]" role="img" aria-label={`${label}: ${p.toFixed(1)}%`}>
      <path d="M20,100 A80,80 0 0 1 180,100" fill="none" stroke="var(--color-ink-200)" strokeWidth="16" strokeLinecap="round" />
      <path d="M20,100 A80,80 0 0 1 180,100" fill="none" stroke={SERIES} strokeWidth="16" strokeLinecap="round" strokeDasharray={`${(p / 100) * c} ${c}`} />
      <text x="100" y="92" textAnchor="middle" className="fill-ink-900 text-[28px] font-semibold">{p.toFixed(p >= 10 ? 0 : 1)}%</text>
      <text x="100" y="112" textAnchor="middle" className="fill-ink-500 text-[10px]">{label}</text>
    </svg>
  );
}
