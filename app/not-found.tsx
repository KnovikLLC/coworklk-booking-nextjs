import Link from "next/link";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";

export const metadata = { title: "Page not found | Cowork.lk" };

const LINKS = [
  { href: "/booking", label: "Book a space" },
  { href: "/pricing", label: "Pricing" },
  { href: "/contact", label: "Contact" },
];

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-brand-dark">
      <Header />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-20">
        <h1 className="text-4xl font-extrabold tracking-tight">Page not found</h1>
        <p className="mt-4 text-base text-brand-dark/70">This page doesn&apos;t exist or has moved.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-xl border border-brand-dark/20 px-6 py-3 text-sm font-bold hover:bg-brand-dark/5"
            >
              {link.label}
            </Link>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  );
}
