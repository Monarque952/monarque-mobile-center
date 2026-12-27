import type { Metadata, Viewport } from 'next';
import { DM_Sans, JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { AppProvider } from '@/lib/state/app-provider';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-plus-jakarta',
  display: 'swap',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-dm-sans',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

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
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#25005B',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="fr"
      className={`${plusJakarta.variable} ${dmSans.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-white text-[#0D0920] antialiased" suppressHydrationWarning>
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}
