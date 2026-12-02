import './globals.css';

export const metadata = {
  title: 'Paradisa Tracker — Budget Bersama',
  description: 'Aplikasi catatan pemasukan, pengeluaran, dan target budget bersama berbasis Next.js + MongoDB.'
};

export const viewport = {
  width: 'device-width',
  initialScale: 1
};

export default function RootLayout({ children }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
