import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Greenbet AI | Analytics Dashboard',
  description: 'Professional sports analytics and predictions.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-[#0f172a] text-slate-200 antialiased">{children}</body>
    </html>
  );
}
