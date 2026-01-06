import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'ChatLive - Live Chat Platform',
  description: 'Production-ready live chat widget platform',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}





