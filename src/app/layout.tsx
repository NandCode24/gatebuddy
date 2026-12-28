import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';

import { BottomNav } from '@/components/BottomNav';
import { InstallAppBanner } from '@/components/InstallAppBanner';
import { GateBuddyProvider } from '@/context/GateBuddyContext';
import { ThemeProvider } from '@/context/ThemeContext';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'GateBuddy CS — Study & Compete',
  description:
    'Real-time GATE CS study tracker, syllabus mastery, and friend challenges powered by Neon.',
  icons: {
    icon: '/icon-192.png',
    apple: '/icon-192.png',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'GateBuddy CS',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full bg-[#FAF9F6] dark:bg-[#0C0D10] text-stone-900 dark:text-zinc-100 font-sans transition-colors">
        <ThemeProvider>
          <GateBuddyProvider>
            <main className="max-w-md mx-auto min-h-screen px-4 pt-4 pb-24">
              <InstallAppBanner />
              {children}
            </main>
            <BottomNav />
          </GateBuddyProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
