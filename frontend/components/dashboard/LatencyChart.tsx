'use client';

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { format } from 'date-fns';
import Card, { CardHeader, CardTitle } from '@/components/ui/Card';
import type { PercentileData } from '@/types';

interface LatencyChartProps {
  data: PercentileData[];
  title?: string;
  height?: number;
}

function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;

  return (
    <div className="bg-sentinel-surface/95 backdrop-blur-xl border border-sentinel-border rounded-lg p-3 shadow-2xl">
      <p className="text-xs text-sentinel-text-dim mb-2 font-mono">
        {format(new Date(label), 'HH:mm:ss')}
      </p>
      {payload.map((entry: any, idx: number) => (
        <div key={idx} className="flex items-center justify-between gap-6 text-sm">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: entry.color }} />
            <span className="text-sentinel-text-muted">{entry.name}</span>
          </div>
          <span className="font-mono font-semibold text-sentinel-text">{entry.value.toFixed(1)}ms</span>
        </div>
      ))}
    </div>
  );
}

export default function LatencyChart({ data, title = 'Latency Percentiles', height = 300 }: LatencyChartProps) {
  const formattedData = data.map((d) => ({
    ...d,
    time: new Date(d.time).getTime(),
  }));

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <div className="flex items-center gap-4 text-xs">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-6 rounded bg-chart-p50" />
            <span className="text-sentinel-text-dim">p50</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-6 rounded bg-chart-p95" />
            <span className="text-sentinel-text-dim">p95</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-6 rounded bg-chart-p99" />
            <span className="text-sentinel-text-dim">p99</span>
          </span>
        </div>
      </CardHeader>
      <ResponsiveContainer width="100%" height={height}>
        <AreaChart data={formattedData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
          <defs>
            <linearGradient id="gradientP50" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#22c55e" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="gradientP95" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="gradientP99" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" vertical={false} />
          <XAxis
            dataKey="time"
            type="number"
            domain={['dataMin', 'dataMax']}
            tickFormatter={(ts) => format(new Date(ts), 'HH:mm')}
            stroke="#4b5563"
            fontSize={11}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            stroke="#4b5563"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v) => `${v}ms`}
          />
          <Tooltip content={<CustomTooltip />} />
          <Area
            type="monotone"
            dataKey="p50"
            name="p50"
            stroke="#22c55e"
            strokeWidth={2}
            fill="url(#gradientP50)"
            dot={false}
            activeDot={{ r: 4, fill: '#22c55e' }}
          />
          <Area
            type="monotone"
            dataKey="p95"
            name="p95"
            stroke="#f59e0b"
            strokeWidth={2}
            fill="url(#gradientP95)"
            dot={false}
            activeDot={{ r: 4, fill: '#f59e0b' }}
          />
          <Area
            type="monotone"
            dataKey="p99"
            name="p99"
            stroke="#ef4444"
            strokeWidth={2}
            fill="url(#gradientP99)"
            dot={false}
            activeDot={{ r: 4, fill: '#ef4444' }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </Card>
  );
}
