import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Ryders Arena | Business Intelligence Dashboard',
  description: 'Shopify Business Intelligence & Analytics Dashboard for Ryders Arena India',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="bg-[#0a0a0a] text-gray-100 font-sans antialiased">
        {children}
      </body>
    </html>
  );
}
