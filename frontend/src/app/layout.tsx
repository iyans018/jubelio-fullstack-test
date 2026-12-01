import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';

export const metadata: Metadata = {
  title: 'Jubelio Stock App',
  description: 'Products, stock adjustments and DummyJSON import',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900">
        <header className="border-b border-slate-200 bg-white">
          <nav className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-4">
            <span className="text-sm font-semibold tracking-tight text-slate-900">
              Jubelio Stock
            </span>
            <Link
              href="/products"
              className="text-sm text-slate-600 hover:text-slate-900"
            >
              Products
            </Link>
            <Link
              href="/adjustments"
              className="text-sm text-slate-600 hover:text-slate-900"
            >
              Adjustments
            </Link>
          </nav>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
      </body>
    </html>
  );
}
