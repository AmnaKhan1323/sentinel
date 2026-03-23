'use client';

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { format } from 'date-fns';
import Card, { CardHeader, CardTitle } from '@/components/ui/Card';
import type { ThroughputPoint } from '@/types';

interface ThroughputChartProps {
  data: ThroughputPoint[];
  title?: string;
  height?: number;
}

function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;

  return (
    <div className="bg-sentinel-surface/95 backdrop-blur-xl border border-sentinel-border rounded-lg p-3 shadow-2xl">
      <p className="text-xs text-sentinel-text-dim mb-1 font-mono">
        {format(new Date(label), 'HH:mm:ss')}
      </p>
      <p className="text-sm font-mono font-semibold text-chart-throughput">
        {payload[0].value.toFixed(0)} req/s
      </p>
    </div>
  );
}

export default function ThroughputChart({
  data,
  title = 'Throughput',
  height = 200,
}: ThroughputChartProps) {
  const formattedData = data.map((d) => ({
    ...d,
    time: new Date(d.time).getTime(),
  }));

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {data.length > 0 && (
          <span className="text-xs font-mono text-chart-throughput">
            {data[data.length - 1]?.value.toFixed(0)} req/s
          </span>
        )}
      </CardHeader>
      <ResponsiveContainer width="100%" height={height}>
        <AreaChart data={formattedData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
          <defs>
            <linearGradient id="gradientThroughput" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.4} />
              <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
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
            tickFormatter={(v) => `${v}`}
          />
          <Tooltip content={<CustomTooltip />} />
          <Area
            type="monotone"
            dataKey="value"
            stroke="#8b5cf6"
            strokeWidth={2}
            fill="url(#gradientThroughput)"
            dot={false}
            activeDot={{ r: 4, fill: '#8b5cf6' }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </Card>
  );
}
