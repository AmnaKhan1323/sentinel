'use client';

import { useParams } from 'next/navigation';
import { useServiceDetail } from '@/hooks/useMetrics';
import ServiceDetailComponent from '@/components/services/ServiceDetail';
import { FullPageSpinner } from '@/components/ui/Spinner';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export default function ServiceDetailPage() {
  const params = useParams();
  const id = params.id as string;
  const { data: service, isLoading, error } = useServiceDetail(id);

  if (isLoading) return <FullPageSpinner />;

  if (error || !service) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-sentinel-text-dim">
        <p className="text-lg font-semibold text-white mb-2">Service not found</p>
        <p className="text-sm mb-4">The service you are looking for does not exist or has been removed.</p>
        <Link
          href="/services"
          className="flex items-center gap-2 text-sentinel-accent hover:text-sentinel-accent-hover transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to services
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm">
        <Link href="/services" className="text-sentinel-text-muted hover:text-sentinel-accent transition-colors">
          Services
        </Link>
        <span className="text-sentinel-text-dim">/</span>
        <span className="text-sentinel-text">{service.name}</span>
      </nav>

      <ServiceDetailComponent service={service} />
    </div>
  );
}
