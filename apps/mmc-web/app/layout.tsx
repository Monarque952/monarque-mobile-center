import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AppProvider } from '@/lib/state/app-provider';

export const metadata: Metadata = {
  title: 'MonarQue Mobile Center — Services techniques smartphones en RDC',
  description:
    'Plateforme client et console interne de MonarQue Mobile Center : diagnostics, réparations, devis en USD, messagerie privée, notifications et suivi garantie/SAV.',
  openGraph: {
    title: 'MonarQue Mobile Center — Services techniques smartphones en RDC',
    description:
      'Suivi de réparations, diagnostics certifiés, devis en USD, messagerie sécurisée et garantie SAV en RDC.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'MonarQue Mobile Center',
    description:
      'Plateforme de services techniques pour smartphones en RDC : portail client et console interne.',
  },
  icons: {
    icon: [
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/favicon.ico', sizes: 'any' },
    ],
    apple: '/icon-180.png',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#2A0172',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fr">
      <body className="min-h-screen bg-white text-[#0D0920] antialiased" suppressHydrationWarning>
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}
