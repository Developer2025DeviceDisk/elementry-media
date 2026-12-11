'use client';
import { Mail, Phone } from 'lucide-react';
import { contact } from '@/lib/constants/company';
import { useStoreContent } from './content-provider';

export function ContactStrip() {
  const settings = useStoreContent()?.settings[0];
  const details = settings
    ? {
        sales: { label: settings.phone, href: `tel:${settings.phone}` },
        support: { label: settings.supportPhone, href: `tel:${settings.supportPhone}` },
        email: settings.email,
      }
    : contact;
  return (
    <div aria-label="Contact information" className="border-b bg-accent text-accent-foreground">
      <div className="container flex flex-wrap items-center justify-center gap-x-6 gap-y-0.5 py-1 text-sm">
        <a
          href={details.sales.href}
          className="inline-flex min-h-9 items-center gap-2 hover:underline"
        >
          <Phone aria-hidden="true" className="size-3.5 shrink-0" />
          <span>
            Sales: <strong className="font-semibold">{details.sales.label}</strong>
          </span>
        </a>
        <a
          href={details.support.href}
          className="inline-flex min-h-9 items-center gap-2 hover:underline"
        >
          <Phone aria-hidden="true" className="size-3.5 shrink-0" />
          <span>
            Support: <strong className="font-semibold">{details.support.label}</strong>
          </span>
        </a>
        <a
          href={`mailto:${details.email}`}
          className="inline-flex min-h-9 items-center gap-2 hover:underline"
        >
          <Mail aria-hidden="true" className="size-4 shrink-0" />
          <span>{details.email}</span>
        </a>
      </div>
    </div>
  );
}
