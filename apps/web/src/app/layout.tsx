import type { Metadata } from 'next';
import { Cormorant_Garamond, Source_Sans_3 } from 'next/font/google';
import './globals.css';
import { AppChrome } from '@/components/app-chrome';
import { PwaRegister } from '@/components/pwa-register';
import { SessionProvider } from '@/components/session-provider';
import { BRAND, shopPriceBlurb } from '@hijabigift/config';

const serif = Cormorant_Garamond({ subsets: ['latin'], weight: ['500', '600'], variable: '--font-serif' });
const sans = Source_Sans_3({ subsets: ['latin'], variable: '--font-sans' });

const googleVerification = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim();
const bingVerification = process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION?.trim();

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
  title: {
    default: `${BRAND.name} — modest wear, Dublin`,
    template: `%s · ${BRAND.name}`,
  },
  description: `Premium modest wear from Dublin. Hijabs, abayas, jilbabs, and prayer sets. ${shopPriceBlurb()}`,
  openGraph: {
    locale: 'en_IE',
    type: 'website',
    images: [{ url: '/brand/og.jpg', width: 1200, height: 630, alt: BRAND.name }],
  },
  twitter: { card: 'summary_large_image', images: ['/brand/og.jpg'] },
  applicationName: BRAND.name,
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: BRAND.name, statusBarStyle: 'default' },
  formatDetection: { telephone: false },
  verification: {
    ...(googleVerification ? { google: googleVerification } : {}),
    ...(bingVerification ? { other: { 'msvalidate.01': bingVerification } } : {}),
  },
};

export const viewport = {
  themeColor: '#5e2c8f',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IE">
      <body className={`${serif.variable} ${sans.variable} font-sans`}>
        <SessionProvider>
          <PwaRegister />
          <AppChrome>{children}</AppChrome>
        </SessionProvider>
      </body>
    </html>
  );
}
