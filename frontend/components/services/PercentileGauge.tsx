'use client';

import { motion } from 'framer-motion';
import Card from '@/components/ui/Card';
import { formatLatency, cn } from '@/lib/utils';

interface PercentileGaugeProps {
  label: string;
  value: number;
  max: number;
  color: string;
}

export default function PercentileGauge({ label, value, max, color }: PercentileGaugeProps) {
  const percentage = Math.min((value / max) * 100, 100);

  const getStatus = () => {
    if (percentage > 80) return { text: 'Critical', textColor: 'text-status-down' };
    if (percentage > 50) return { text: 'Elevated', textColor: 'text-status-degraded' };
    return { text: 'Normal', textColor: 'text-status-healthy' };
  };

  const status = getStatus();

  return (
    <Card>
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-medium text-sentinel-text-muted uppercase tracking-wider">
          {label}
        </span>
        <span className={cn('text-xs font-medium', status.textColor)}>{status.text}</span>
      </div>

      <div className="flex items-end gap-3 mb-3">
        <motion.span
          key={value}
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-3xl font-mono font-bold text-white"
        >
          {formatLatency(value)}
        </motion.span>
      </div>

      {/* Gauge bar */}
      <div className="relative h-2 rounded-full bg-sentinel-surface overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${percentage}%` }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
          className="absolute inset-y-0 left-0 rounded-full"
          style={{
            backgroundColor: color,
            boxShadow: `0 0 12px ${color}60`,
          }}
        />
      </div>

      <div className="flex justify-between mt-1.5">
        <span className="text-[10px] text-sentinel-text-dim">0ms</span>
        <span className="text-[10px] text-sentinel-text-dim">{formatLatency(max)}</span>
      </div>
    </Card>
  );
}
