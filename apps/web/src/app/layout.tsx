import type { Metadata, Viewport } from 'next';
import { Providers } from '@/components/providers';
import { ServiceWorkerRegistrar } from '@/components/service-worker';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://app.handwerk40.de'),
  title: {
    default: 'Handwerk40 — Ihr digitaler Empfang',
    template: '%s · Handwerk40',
  },
  description:
    'Handwerk40 ist der KI-Telefonempfang für Handwerksbetriebe: nimmt jeden Anruf an, qualifiziert die Anfrage, bucht Termine und benachrichtigt Sie sofort — DSGVO- und TKG-konform.',
  applicationName: 'Handwerk40',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'Handwerk40', statusBarStyle: 'default' },
  formatDetection: { telephone: false },
  icons: {
    icon: [{ url: '/icon.svg', type: 'image/svg+xml' }],
    apple: [{ url: '/icon.svg' }],
  },
};

export const viewport: Viewport = {
  themeColor: '#2563eb',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de">
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        <Providers>{children}</Providers>
        <ServiceWorkerRegistrar />
      </body>
    </html>
  );
}
