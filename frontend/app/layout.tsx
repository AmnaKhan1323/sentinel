import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import Providers from './providers';
import AppShell from '@/components/layout/AppShell';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Sentinel — Infrastructure Monitor',
  description: 'Real-time infrastructure monitoring dashboard for 26 microservices with anomaly detection, latency percentiles, and incident management.',
  icons: { icon: [{ url: '/icon.svg', type: 'image/svg+xml' }], shortcut: '/icon.svg', apple: '/icon.svg' },
  metadataBase: new URL('https://sentinel-nine-blue-75.vercel.app'),
  openGraph: {
    title: 'Sentinel — Infrastructure Monitor',
    description: 'Real-time monitoring for 26 microservices with alerts, incidents, and latency metrics.',
    url: 'https://sentinel-nine-blue-75.vercel.app',
    siteName: 'Sentinel',
    type: 'website',
    images: [{ url: '/og.png', width: 1200, height: 630, alt: 'Sentinel preview' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Sentinel — Infrastructure Monitor',
    description: 'Real-time monitoring for 26 microservices with alerts, incidents, and latency metrics.',
    images: ['/og.png'],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`dark ${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="bg-sentinel-bg text-sentinel-text font-sans antialiased">
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
