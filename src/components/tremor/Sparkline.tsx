import { useId } from 'react';
import { Area, AreaChart, ResponsiveContainer } from 'recharts';

export interface SparklineProps {
  values: number[];
  color?: string;
  height?: number;
}

export function Sparkline({ values, color = '#2563eb', height = 28 }: SparklineProps) {
  const uid = useId().replace(/:/g, '');
  const data = values.map((v, i) => ({ i, v }));
  if (data.length === 0) return null;

  return (
    <div className="min-w-0" style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height={height} minWidth={0}>
        <AreaChart data={data} margin={{ top: 2, right: 0, left: 0, bottom: 2 }}>
          <defs>
            <linearGradient id={`${uid}-sp`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.28} />
              <stop offset="100%" stopColor={color} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <Area
            type="monotone"
            dataKey="v"
            stroke={color}
            strokeWidth={1.75}
            fill={`url(#${uid}-sp)`}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
