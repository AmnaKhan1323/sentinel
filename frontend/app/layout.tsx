import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import Providers from './providers';
import Sidebar from '@/components/layout/Sidebar';
import Header from '@/components/layout/Header';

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
  icons: { icon: '/sentinel-logo.svg' },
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
          <div className="flex min-h-screen">
            <Sidebar />
            <div className="flex-1 ml-64">
              <Header />
              <main className="p-6">{children}</main>
            </div>
          </div>
        </Providers>
      </body>
    </html>
  );
}
