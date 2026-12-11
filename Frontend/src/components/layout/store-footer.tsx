'use client';
import Link from 'next/link';
import { useStoreContent } from './content-provider';
import { Brand } from './brand';
import { contact } from '@/lib/constants/company';
export function StoreFooter() {
  const content = useStoreContent();
  const settings = content?.settings[0];
  if (settings)
    return (
      <footer className="footer-theme border-t bg-secondary text-secondary-foreground">
        <div className="container grid gap-10 py-16 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Brand />
            <p className="mt-4 text-sm text-muted-foreground">{settings.footerText}</p>
            <address className="mt-4 whitespace-pre-line text-sm not-italic">
              {settings.address}
            </address>
            <a className="mt-3 block text-sm" href={`mailto:${settings.email}`}>
              {settings.email}
            </a>
            <a className="mt-2 block text-sm" href={`tel:${settings.phone}`}>
              {settings.phone}
            </a>
          </div>
          {content.footer.map((column) => (
            <nav key={column.id} aria-label={column.name} className="flex flex-col gap-3 text-sm">
              <h2 className="font-semibold">{column.name}</h2>
              {column.items.map((item) => (
                <Link key={item.href} href={item.href}>
                  {item.label}
                </Link>
              ))}
            </nav>
          ))}
          <nav aria-label="Social media" className="flex flex-col gap-3 text-sm">
            {content.socials.map((s) => (
              <a key={s.id} href={s.url} target="_blank" rel="noreferrer">
                {s.name}
              </a>
            ))}
          </nav>
        </div>
        <div className="container border-t py-5 text-xs">
          © {new Date().getFullYear()} {settings.name}
        </div>
      </footer>
    );
  return (
    <footer className="footer-theme border-t bg-secondary text-secondary-foreground">
      <div className="container grid gap-10 py-16 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1.3fr]">
        <div>
          <Brand />
          <p className="mt-3 max-w-sm text-sm text-muted-foreground">
            Leading broadcast system integrator in India.
          </p>
          <address className="mt-4 text-sm text-muted-foreground not-italic">
            Office No. 909 & 910, Gaur City Mall,
            <br />
            Greater Noida, Uttar Pradesh, India
          </address>
          <div className="mt-4 flex flex-col gap-2 text-sm">
            <a href={contact.sales.href}>Sales: {contact.sales.label}</a>
            <a href={contact.support.href}>Support: {contact.support.label}</a>
            <a href={`mailto:${contact.email}`}>{contact.email}</a>
          </div>
        </div>
        <nav aria-label="Company" className="flex flex-col gap-2 text-sm">
          <h2 className="mb-2 font-semibold">Company</h2>
          <Link href="/#about">About</Link>
          <Link href="/#services">Services</Link>
          <Link href="/blog">Blog</Link>
          <Link href="/#faq">FAQ</Link>
          <Link href="/#contact">Contact</Link>
        </nav>
        <nav aria-label="Explore" className="flex flex-col gap-2 text-sm">
          <h2 className="mb-2 font-semibold">Explore</h2>
          <Link href="/products">Products</Link>
          <Link href="/#services">Solutions</Link>
          <Link href="/#why">Why Choose Us</Link>
        </nav>
        <nav aria-label="Account" className="flex flex-col gap-2 text-sm">
          <h2 className="mb-2 font-semibold">Your Account</h2>
          <Link href="/login">Sign in</Link>
          <Link href="/register">Create account</Link>
          <Link href="/account">My account</Link>
          <Link href="/account/profile">My Profile</Link>
          <Link href="/account/orders">My Orders</Link>
        </nav>
      </div>
      <div className="container border-t py-5 text-xs text-muted-foreground">
        © {new Date().getFullYear()} Elementry Media Technology. All rights reserved.
      </div>
    </footer>
  );
}
