import React, { useMemo } from 'react';
import { RacerHudDot } from '../types/game';

interface MinimapProps {
  trackPath: Array<[number, number]>;
  dots: RacerHudDot[];
}

export const Minimap: React.FC<MinimapProps> = ({ trackPath, dots }) => {
  const { pathD, transformPt } = useMemo(() => {
    if (trackPath.length === 0) {
      return {
        pathD: '',
        transformPt: () => [50, 50] as [number, number],
      };
    }
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const [x, z] of trackPath) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
    const spanX = Math.max(1, maxX - minX);
    const spanZ = Math.max(1, maxZ - minZ);
    const scale = 96 / Math.max(spanX, spanZ);
    const offsetX = (120 - spanX * scale) / 2;
    const offsetY = (120 - spanZ * scale) / 2;

    const toSvg = (x: number, z: number): [number, number] => [
      offsetX + (x - minX) * scale,
      offsetY + (z - minZ) * scale,
    ];

    const d = trackPath
      .map(([x, z], idx) => {
        const [sx, sy] = toSvg(x, z);
        return `${idx === 0 ? 'M' : 'L'}${sx.toFixed(1)},${sy.toFixed(1)}`;
      })
      .join(' ') + ' Z';

    return { pathD: d, transformPt: toSvg };
  }, [trackPath]);

  return (
    <svg
      viewBox="0 0 120 120"
      className="w-28 h-28 bg-stone-950/85 border border-stone-700/70 rounded-lg"
      aria-label="Track minimap showing 20 racers"
    >
      {pathD && (
        <path
          d={pathD}
          fill="none"
          stroke="#57534e"
          strokeWidth="7"
          strokeLinejoin="round"
        />
      )}
      {pathD && (
        <path
          d={pathD}
          fill="none"
          stroke="#a8a29e"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      )}
      {dots
        .filter((d) => !d.isPlayer)
        .map((d) => {
          const [sx, sy] = transformPt(d.x, d.z);
          return (
            <circle
              key={d.index}
              cx={sx}
              cy={sy}
              r={2.5}
              fill={d.color}
              stroke="#0c0a09"
              strokeWidth="0.7"
            />
          );
        })}
      {dots
        .filter((d) => d.isPlayer)
        .map((d) => {
          const [sx, sy] = transformPt(d.x, d.z);
          return (
            <g key={d.index}>
              <circle
                cx={sx}
                cy={sy}
                r={5.2}
                fill="#facc15"
                stroke="#ffffff"
                strokeWidth="1.5"
              />
            </g>
          );
        })}
    </svg>
  );
};
