import './globals.css';
import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { ThemeProvider } from '@/components/theme-provider';
import { AuthProvider } from '@/contexts/AuthContext';
import { AdminLayout } from '@/components/admin-layout';
import { Toaster } from '@/components/ui/toaster';
import { ErrorBoundary } from '@/components/ErrorBoundary';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'ZynkPOS Admin',
  description: 'Sistema de Gerenciamento de Licenças ZynkPOS',
  keywords: ['PDV', 'Ponto de Venda', 'Gestão', 'Licenciamento', 'ZynkPOS'],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR" suppressHydrationWarning data-theme="white">
      <body className={inter.className}>
        <ErrorBoundary>
          <ThemeProvider
            attribute="data-theme"
            defaultTheme="white"
            themes={['white', 'blue', 'dark']}
            enableSystem={false}
            storageKey="admin-theme"
            disableTransitionOnChange
          >
            <AuthProvider>
              <ErrorBoundary>
                <AdminLayout>
                  <ErrorBoundary>
                    {children}
                  </ErrorBoundary>
                </AdminLayout>
              </ErrorBoundary>
              <Toaster />
            </AuthProvider>
          </ThemeProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
