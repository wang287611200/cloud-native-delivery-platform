import React, { useEffect, useMemo, useRef } from 'react';
import type { ThemeMode } from '@/services/themeConfig';
import './StarRingChronometer.less';

export type StarRingPhase = 'standby' | 'igniting' | 'outbound' | 'inbound' | 'closed';

export interface StarRingChronometerProps {
  themeMode: ThemeMode;
  isLit: boolean;
  runKey: number;
  onToggle?: () => void;
  onClockTick?: (timeLabel: string) => void;
}

const TRI_COORDS: ReadonlyArray<readonly [number, number]> = [
  [232.6, 278],
  [447.4, 278],
  [340, 464],
];

const NODE_COORDS: ReadonlyArray<readonly [number, number]> = [
  [206, 156],
  [119, 285],
  [474, 156],
  [561, 285],
  [277, 559],
  [403, 559],
];

const C_IDS = ['c1', 'c2', 'c3'] as const;
const A_IDS = ['a1', 'a2', 'a3', 'a4', 'a5', 'a6'] as const;

interface DialTickGeom {
  index: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  isMajor: boolean;
}

function computeDialTicks(
  cx: number,
  cy: number,
  r: number,
  count: number,
  len: number,
  majorEvery: number,
): DialTickGeom[] {
  const ticks: DialTickGeom[] = [];
  for (let i = 0; i < count; i += 1) {
    const rad = ((i * 360) / count - 90) * (Math.PI / 180);
    const isMajor = i % majorEvery === 0;
    const l = isMajor ? len * 1.9 : len;
    ticks.push({
      index: i,
      x1: Number((cx + (r - l) * Math.cos(rad)).toFixed(1)),
      y1: Number((cy + (r - l) * Math.sin(rad)).toFixed(1)),
      x2: Number((cx + r * Math.cos(rad)).toFixed(1)),
      y2: Number((cy + r * Math.sin(rad)).toFixed(1)),
      isMajor,
    });
  }
  return ticks;
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/**
 * Locked-in Option D (1 -> 3 -> 6) Bidirectional Horological Star-Ring SVG
 * - Compact R=25 5-layer faceted hexagram crystal core
 * - Shortened tail-free openworked skeleton Hour (-70) & Minute (-104) hands on r=28 collar
 * - 60-tick 1Hz deadbeat jumping seconds + vernier diamond pip along r=148
 * - Two-stage round-trip choreography: Outbound Intent (260..1060ms) -> Inbound Status Report (1160..1930ms) -> Closed-Loop Halos (1940ms+)
 * - Full Light Frosted Glass & Dark Glass dual-theme adaptation
 */
export const StarRingChronometer: React.FC<StarRingChronometerProps> = ({
  themeMode,
  isLit,
  runKey,
  onToggle,
  onClockTick,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const hourRef = useRef<SVGGElement | null>(null);
  const minRef = useRef<SVGGElement | null>(null);
  const pipRef = useRef<SVGGElement | null>(null);
  const tickRefs = useRef<(SVGLineElement | null)[]>([]);
  const prevSecRef = useRef<number>(-1);
  const onClockTickRef = useRef(onClockTick);
  onClockTickRef.current = onClockTick;

  const dialTicks = useMemo(() => computeDialTicks(340, 340, 142, 60, 4.5, 5), []);

  // Drift-free 1Hz wall-clock driver (zero React re-renders per second)
  useEffect(() => {
    let timerId: ReturnType<typeof setTimeout> | null = null;
    let active = true;

    const updateClock = () => {
      if (!active) return;
      const now = new Date();
      const s = now.getSeconds();
      const m = now.getMinutes();
      const h24 = now.getHours();
      const h = h24 % 12;

      onClockTickRef.current?.(`${pad2(h24)}:${pad2(m)}:${pad2(s)}`);

      const ticks = tickRefs.current;
      const prev = prevSecRef.current;
      if (prev >= 0) {
        [0, 59, 58].forEach((offset, idx) => {
          ticks[(prev + offset) % 60]?.classList.remove(`sec-${idx}`);
        });
      }
      [0, 59, 58].forEach((offset, idx) => {
        ticks[(s + offset) % 60]?.classList.add(`sec-${idx}`);
      });
      prevSecRef.current = s;

      const secDeg = s * 6;
      const minDeg = Number(((m + s / 60) * 6).toFixed(2));
      const hrDeg = Number(((h + m / 60) * 30).toFixed(2));

      pipRef.current?.setAttribute('transform', `rotate(${secDeg})`);
      minRef.current?.setAttribute('transform', `rotate(${minDeg})`);
      hourRef.current?.setAttribute('transform', `rotate(${hrDeg})`);

      timerId = setTimeout(updateClock, 1000 - (Date.now() % 1000) + 4);
    };

    updateClock();
    return () => {
      active = false;
      if (timerId !== null) clearTimeout(timerId);
    };
  }, [runKey]);

  const prefix = themeMode === 'light' ? 'sr-light' : 'sr-dark';

  const handleKeyDown = (e: React.KeyboardEvent<SVGSVGElement>) => {
    if (onToggle && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      onToggle();
    }
  };

  return (
    <svg
      key={runKey}
      ref={svgRef}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 680 680"
      className={`cndp-sr-svg cndp-sr-${themeMode}${isLit ? ' is-lit' : ''}`}
      role="button"
      tabIndex={0}
      aria-label="云原生交付平台三层拓扑星环时钟：点击或按回车启动拉取意图与上报状态双向闭环"
      aria-pressed={isLit}
      onClick={onToggle}
      onKeyDown={handleKeyDown}
      data-testid="star-ring-chronometer"
      data-theme-mode={themeMode}
      data-lit={isLit ? 'true' : 'false'}
    >
      <defs>
        {/* Outbound Intent Core -> Relays Gradient */}
        <linearGradient
          id={`${prefix}-core-g`}
          gradientUnits="userSpaceOnUse"
          x1="340"
          y1="340"
          x2="520"
          y2="180"
        >
          {themeMode === 'light' ? (
            <>
              <stop offset="0%" stopColor="#92400E" />
              <stop offset="52%" stopColor="#B45309" />
              <stop offset="100%" stopColor="#1D4ED8" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#FFFDF7" />
              <stop offset="55%" stopColor="#F6DC9D" />
              <stop offset="100%" stopColor="#D4A359" />
            </>
          )}
        </linearGradient>

        {/* Outbound Intent Relays -> Clusters Gradient */}
        <linearGradient
          id={`${prefix}-arm-g`}
          gradientUnits="userSpaceOnUse"
          x1="160"
          y1="160"
          x2="520"
          y2="520"
        >
          {themeMode === 'light' ? (
            <>
              <stop offset="0%" stopColor="#1D4ED8" />
              <stop offset="50%" stopColor="#4338CA" />
              <stop offset="100%" stopColor="#B45309" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#F7FDFF" />
              <stop offset="50%" stopColor="#8EE3FF" />
              <stop offset="100%" stopColor="#E8D2A6" />
            </>
          )}
        </linearGradient>

        {/* Inbound Status-Report Emerald Gradient */}
        <linearGradient
          id={`${prefix}-report-g`}
          gradientUnits="userSpaceOnUse"
          x1="120"
          y1="120"
          x2="560"
          y2="560"
        >
          {themeMode === 'light' ? (
            <>
              <stop offset="0%" stopColor="#047857" />
              <stop offset="50%" stopColor="#10B981" />
              <stop offset="100%" stopColor="#0284C7" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#A7F3D0" />
              <stop offset="50%" stopColor="#34D399" />
              <stop offset="100%" stopColor="#67E8F9" />
            </>
          )}
        </linearGradient>

        {/* Inbound Status-Report Aggregated -> Core Gradient */}
        <linearGradient
          id={`${prefix}-report-core-g`}
          gradientUnits="userSpaceOnUse"
          x1="340"
          y1="340"
          x2="520"
          y2="180"
        >
          {themeMode === 'light' ? (
            <>
              <stop offset="0%" stopColor="#065F46" />
              <stop offset="50%" stopColor="#059669" />
              <stop offset="100%" stopColor="#B45309" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#FFFDF7" />
              <stop offset="48%" stopColor="#6EE7B7" />
              <stop offset="100%" stopColor="#F6DC9D" />
            </>
          )}
        </linearGradient>

        {/* Caustics & Soft Auras */}
        <radialGradient id={`${prefix}-caustic`} cx="50%" cy="50%" r="50%">
          {themeMode === 'light' ? (
            <>
              <stop offset="0%" stopColor="#D97706" stopOpacity="0.24" />
              <stop offset="55%" stopColor="#1D4ED8" stopOpacity="0.09" />
              <stop offset="100%" stopColor="#EEF3FB" stopOpacity="0" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#FFFDF5" stopOpacity="0.42" />
              <stop offset="52%" stopColor="#F3D48E" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#F3D48E" stopOpacity="0" />
            </>
          )}
        </radialGradient>

        <radialGradient id={`${prefix}-node-aura-g`} cx="50%" cy="50%" r="50%">
          {themeMode === 'light' ? (
            <>
              <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.22" />
              <stop offset="45%" stopColor="#4338CA" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#EEF3FB" stopOpacity="0" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#E0F7FF" stopOpacity="0.46" />
              <stop offset="36%" stopColor="#38BDF8" stopOpacity="0.18" />
              <stop offset="72%" stopColor="#0284C7" stopOpacity="0.03" />
              <stop offset="100%" stopColor="#050811" stopOpacity="0" />
            </>
          )}
        </radialGradient>

        <radialGradient id={`${prefix}-core-aura-g`} cx="50%" cy="50%" r="50%">
          {themeMode === 'light' ? (
            <>
              <stop offset="0%" stopColor="#B45309" stopOpacity="0.20" />
              <stop offset="44%" stopColor="#1D4ED8" stopOpacity="0.10" />
              <stop offset="100%" stopColor="#EEF3FB" stopOpacity="0" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#FFF2CC" stopOpacity="0.44" />
              <stop offset="34%" stopColor="#E5BC6E" stopOpacity="0.18" />
              <stop offset="70%" stopColor="#B8893A" stopOpacity="0.03" />
              <stop offset="100%" stopColor="#050811" stopOpacity="0" />
            </>
          )}
        </radialGradient>

        <radialGradient id={`${prefix}-ambient`} cx="50%" cy="50%" r="48%">
          {themeMode === 'light' ? (
            <>
              <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.09" />
              <stop offset="46%" stopColor="#4338CA" stopOpacity="0.045" />
              <stop offset="78%" stopColor="#B45309" stopOpacity="0.015" />
              <stop offset="100%" stopColor="#EEF3FB" stopOpacity="0" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#17346B" stopOpacity="0.28" />
              <stop offset="42%" stopColor="#0D1F45" stopOpacity="0.12" />
              <stop offset="76%" stopColor="#071024" stopOpacity="0.025" />
              <stop offset="100%" stopColor="#050811" stopOpacity="0" />
            </>
          )}
        </radialGradient>

        {/* Skeleton Hand Metallic Gradients */}
        <linearGradient id={`${prefix}-hand-standby`} x1="0%" y1="0%" x2="100%" y2="0%">
          {themeMode === 'light' ? (
            <>
              <stop offset="0%" stopColor="#475569" />
              <stop offset="100%" stopColor="#1E293B" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#64748B" />
              <stop offset="100%" stopColor="#3B475C" />
            </>
          )}
        </linearGradient>
        <linearGradient id={`${prefix}-hand-lit`} x1="0%" y1="0%" x2="100%" y2="0%">
          {themeMode === 'light' ? (
            <>
              <stop offset="0%" stopColor="#1D4ED8" />
              <stop offset="55%" stopColor="#312E81" />
              <stop offset="100%" stopColor="#92400E" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#F5E2B8" />
              <stop offset="55%" stopColor="#DFC186" />
              <stop offset="100%" stopColor="#B6955C" />
            </>
          )}
        </linearGradient>

        <filter id={`${prefix}-crisp`} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation={themeMode === 'light' ? '1.3' : '2.0'} result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id={`${prefix}-soft-aura`} x="-80%" y="-80%" width="260%" height="260%">
          <feGaussianBlur stdDeviation="8" />
        </filter>

        {/* Orbits & Topology Paths */}
        <ellipse id={`${prefix}-oh`} cx="340" cy="340" rx="276" ry="118" pathLength={1000} />
        <ellipse id={`${prefix}-ohd`} cx="340" cy="340" rx="290" ry="128" pathLength={1000} />
        <ellipse
          id={`${prefix}-od1`}
          cx="340"
          cy="340"
          rx="268"
          ry="132"
          transform="rotate(-34 340 340)"
          pathLength={1000}
        />
        <ellipse
          id={`${prefix}-od2`}
          cx="340"
          cy="340"
          rx="268"
          ry="132"
          transform="rotate(34 340 340)"
          pathLength={1000}
        />
        <ellipse id={`${prefix}-ov`} cx="340" cy="340" rx="228" ry="168" pathLength={1000} />

        {/* Exact R=25 Crystal Vertex-Connected Conduits */}
        <path id={`${prefix}-c1`} d="M 318.35 327.5 Q 277 303.5 242 283" pathLength={200} />
        <path id={`${prefix}-c2`} d="M 361.65 327.5 Q 403 303.5 438 283" pathLength={200} />
        <path id={`${prefix}-c3`} d="M 340 365 L 340 448" pathLength={200} />

        {/* Regional Relays -> 6 Outer Managed Clusters */}
        <path id={`${prefix}-a1`} d="M 232 264 Q 204 214 206 164" pathLength={200} />
        <path id={`${prefix}-a2`} d="M 220 278 Q 168 258 128 282" pathLength={200} />
        <path id={`${prefix}-a3`} d="M 448 264 Q 476 214 474 164" pathLength={200} />
        <path id={`${prefix}-a4`} d="M 460 278 Q 512 258 552 282" pathLength={200} />
        <path id={`${prefix}-a5`} d="M 332 476 Q 312 526 284 553" pathLength={200} />
        <path id={`${prefix}-a6`} d="M 348 476 Q 368 526 396 553" pathLength={200} />
      </defs>

      {/* Stage 3 Restrained Ambient Wash (illuminates at 1980ms after round-trip closure) */}
      <circle cx="340" cy="340" r="258" fill={`url(#${prefix}-ambient)`} className="sr-bg" />

      {/* Precision Crosshair Axes */}
      <g className="sr-axis">
        <line x1="340" y1="68" x2="340" y2="612" />
        <line x1="56" y1="340" x2="624" y2="340" />
        <line x1="128" y1="128" x2="552" y2="552" />
        <line x1="552" y1="128" x2="128" y2="552" />
      </g>

      {/* 60-Tick Horological Dial (s=0 at 12 o'clock) + r=148 Gold Ring + 1Hz Jumping Diamond Pip */}
      <g>
        {dialTicks.map((tk) => (
          <line
            key={tk.index}
            ref={(el) => {
              tickRefs.current[tk.index] = el;
            }}
            x1={tk.x1}
            y1={tk.y1}
            x2={tk.x2}
            y2={tk.y2}
            data-s={tk.index}
            className={tk.isMajor ? 'sr-tick-m' : 'sr-tick'}
          />
        ))}
      </g>
      <circle cx="340" cy="340" r="148" fill="none" className="sr-track-gold" />
      <g transform="translate(340, 340)">
        <g ref={pipRef} data-hand="pip">
          <polygon points="0,-150.4 1.9,-148.0 0,-145.6 -1.9,-148.0" className="sr-sec-pip" />
        </g>
      </g>

      {/* Star-Ring Orbits */}
      <g fill="none">
        <use href={`#${prefix}-oh`} className="sr-track" />
        <use href={`#${prefix}-ohd`} className="sr-track-gold" />
        <use href={`#${prefix}-od1`} className="sr-track" />
        <use href={`#${prefix}-od2`} className="sr-track" />
        <use href={`#${prefix}-ov`} className="sr-track" strokeDasharray="3 7" />
        <circle cx="340" cy="340" r="228" className="sr-track-gold" />
        <circle cx="340" cy="340" r="124" className="sr-track" />
        <circle cx="340" cy="340" r="82" className="sr-track-gold" />
      </g>

      {/* Steady Orbit Ribbons */}
      <g fill="none" strokeLinecap="round">
        <use href={`#${prefix}-oh`} stroke={`url(#${prefix}-arm-g)`} className="sr-flow-orb" />
        <use
          href={`#${prefix}-od1`}
          stroke={`url(#${prefix}-arm-g)`}
          className="sr-flow-orb"
          style={{ animationDelay: '-2.8s' }}
        />
        <use
          href={`#${prefix}-od2`}
          stroke={`url(#${prefix}-arm-g)`}
          className="sr-flow-orb"
          style={{ animationDelay: '-5.6s' }}
        />
      </g>

      {/* Base 1 -> 3 -> 6 Veins */}
      <g fill="none">
        {C_IDS.map((id) => (
          <use key={id} href={`#${prefix}-${id}`} className="sr-vein-1" />
        ))}
        {A_IDS.map((id) => (
          <use key={id} href={`#${prefix}-${id}`} className="sr-vein-2" />
        ))}
      </g>

      {/* Calm Steady Bidirectional Ribbons (Outbound Intent + Inbound Status Report) */}
      <g fill="none" strokeLinecap="round">
        {C_IDS.map((id, idx) => (
          <use
            key={`out-${id}`}
            href={`#${prefix}-${id}`}
            stroke={`url(#${prefix}-arm-g)`}
            className="sr-flow-out"
            style={{ animationDelay: `${(-idx * 0.8).toFixed(1)}s` }}
          />
        ))}
        {A_IDS.map((id, idx) => (
          <use
            key={`out-${id}`}
            href={`#${prefix}-${id}`}
            stroke={`url(#${prefix}-arm-g)`}
            className="sr-flow-out"
            style={{ animationDelay: `${(-0.6 - idx * 0.5).toFixed(1)}s` }}
          />
        ))}
        {A_IDS.map((id, idx) => (
          <use
            key={`back-${id}`}
            href={`#${prefix}-${id}`}
            stroke={`url(#${prefix}-report-g)`}
            className="sr-flow-back"
            style={{ animationDelay: `${(-2.6 - idx * 0.5).toFixed(1)}s` }}
          />
        ))}
        {C_IDS.map((id, idx) => (
          <use
            key={`back-${id}`}
            href={`#${prefix}-${id}`}
            stroke={`url(#${prefix}-report-g)`}
            className="sr-flow-back"
            style={{ animationDelay: `${(-3.4 - idx * 0.8).toFixed(1)}s` }}
          />
        ))}
      </g>

      {/* Stage 1 (Outbound Intent: 260..1060ms) + Stage 2 (Inbound Status Report: 1160..1930ms) */}
      <g fill="none" strokeLinecap="round" filter={`url(#${prefix}-crisp)`}>
        {C_IDS.map((id) => (
          <use
            key={`opt-out-${id}`}
            href={`#${prefix}-${id}`}
            stroke={`url(#${prefix}-core-g)`}
            strokeWidth={1.7}
            className="sr-opt-c-out"
          />
        ))}
        {A_IDS.map((id) => (
          <use
            key={`opt-out-${id}`}
            href={`#${prefix}-${id}`}
            stroke={`url(#${prefix}-arm-g)`}
            strokeWidth={1.4}
            className="sr-opt-a-out"
          />
        ))}
        {A_IDS.map((id) => (
          <use
            key={`opt-in-${id}`}
            href={`#${prefix}-${id}`}
            stroke={`url(#${prefix}-report-g)`}
            strokeWidth={1.35}
            className="sr-opt-a-in"
          />
        ))}
        {C_IDS.map((id) => (
          <use
            key={`opt-in-${id}`}
            href={`#${prefix}-${id}`}
            stroke={`url(#${prefix}-report-core-g)`}
            strokeWidth={1.6}
            className="sr-opt-c-in"
          />
        ))}
      </g>

      {/* Shortened Tail-Free Openworked Skeleton Hour (-70) & Minute (-104) Hands on r=28 Collar */}
      <g transform="translate(340, 340)">
        <circle r="28" className="sr-collar" />
        <g ref={hourRef} data-hand="hour">
          <path
            d="M 0,-70 L 2.8,-53 L 1.8,-28 L -1.8,-28 L -2.8,-53 Z M 0,-64.5 L -1.3,-52 L -0.78,-31.8 L 0.78,-31.8 L 1.3,-52 Z"
            fill={isLit ? `url(#${prefix}-hand-lit)` : `url(#${prefix}-hand-standby)`}
            className="sr-hand-frame"
          />
          <path d="M 0,-68.8 L 0.72,-61 L -0.72,-61 Z" className="sr-hand-lume" />
        </g>
        <g ref={minRef} data-hand="min">
          <path
            d="M 0,-104 L 1.9,-78 L 1.25,-28 L -1.25,-28 L -1.9,-78 Z M 0,-97.5 L -0.72,-77 L -0.48,-32 L 0.48,-32 L 0.72,-77 Z"
            fill={isLit ? `url(#${prefix}-hand-lit)` : `url(#${prefix}-hand-standby)`}
            className="sr-hand-frame"
          />
          <path d="M 0,-102.8 L 0.54,-93 L -0.54,-93 Z" className="sr-hand-lume" />
        </g>
      </g>

      {/* Compact R=25 5-Layer Faceted Central Crystal Core */}
      <g transform="translate(340, 340)">
        <circle
          r="44"
          fill={`url(#${prefix}-core-aura-g)`}
          filter={`url(#${prefix}-soft-aura)`}
          className="sr-core-aura"
        />
        <polygon
          points="0,-25 21.65,-12.5 21.65,12.5 0,25 -21.65,12.5 -21.65,-12.5"
          className="sr-core-bg"
        />
        <polygon points="0,-25 21.65,12.5 -21.65,12.5" className="sr-core-facet" />
        <polygon points="0,25 21.65,-12.5 -21.65,-12.5" className="sr-core-facet" />
        <polygon
          points="0,-12 10.39,-6 10.39,6 0,12 -10.39,6 -10.39,-6"
          className="sr-core-inner"
        />
        <circle r="4.0" className="sr-core-lamp" filter={`url(#${prefix}-crisp)`} />
      </g>

      {/* 3 Regional Execution Relay Triangles */}
      {TRI_COORDS.map(([x, y], idx) => (
        <g key={`tri-${idx}`} transform={`translate(${x}, ${y})`}>
          <circle r="28" fill={`url(#${prefix}-caustic)`} className="sr-relay-caustic" />
          <circle r="26" fill="none" className="sr-relay-ring" />
          <polygon points="0,-18 16,12 -16,12" className="sr-relay-shell" />
          <polygon points="0,-8 7,5.5 -7,5.5" className="sr-relay-core" />
          <circle cx="0" cy="2.8" r="2.2" className="sr-relay-spark" />
        </g>
      ))}

      {/* 6 Outer Managed Cluster Nodes */}
      {NODE_COORDS.map(([x, y], idx) => (
        <g key={`node-${idx}`} transform={`translate(${x}, ${y})`}>
          <circle r="24" fill={`url(#${prefix}-node-aura-g)`} className="sr-node-aura" />
          <circle r="18" fill="none" className="sr-node-halo" />
          <circle r="10.5" className="sr-node-ring" />
          <circle r="5.4" fill="none" className="sr-node-gold" />
          <circle r="3.0" className="sr-node-dot" />
        </g>
      ))}
    </svg>
  );
};
