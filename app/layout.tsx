import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Mikke-Relay',
  description: 'Lost and found sighting relay',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}