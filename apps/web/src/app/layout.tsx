// apps/web/src/app/layout.tsx
import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import { Toaster } from 'sonner'
import { QueryProvider } from '@/components/providers/query-provider'
import { ThemeProvider } from '@/components/providers/theme-provider'
import './globals.css'

const inter = Inter({ subsets: ['latin', 'cyrillic'] })

export const metadata: Metadata = {
  title: { template: '%s | SayohatUz', default: 'SayohatUz — O\'zbekistonni birga kashf eting' },
  description: 'O\'zbekiston sayohat ijtimoiy platformasi. Joylarni kashf eting, guruhlarga qo\'shiling, triplar tashkil qiling.',
  keywords: ['sayohat', 'uzbekistan', 'travel', 'guruh', 'trip', 'joylar'],
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? 'https://sayohatuz.uz'),
  openGraph: {
    type: 'website',
    locale: 'uz_UZ',
    siteName: 'SayohatUz',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uz" suppressHydrationWarning>
      <body className={inter.className}>
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
          <QueryProvider>
            {children}
            <Toaster position="top-right" richColors />
          </QueryProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
