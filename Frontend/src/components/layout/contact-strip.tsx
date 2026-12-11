'use client';
import { Mail, Phone } from 'lucide-react';
import { useStoreContent } from './content-provider';

export function ContactStrip() {
  const settings = useStoreContent()?.settings[0];
  if (!settings) return null;
  const details = {
    sales: { label: settings.phone.replace(/^\+91(?=\d{10}$)/, ''), href: `tel:${settings.phone}` },
    support: {
      label: settings.supportPhone.replace(/^\+91(?=\d{10}$)/, ''),
      href: `tel:${settings.supportPhone}`,
    },
    email: settings.email,
  };
  return (
    <div aria-label="Contact information" className="border-b bg-accent text-accent-foreground">
      <div className="container flex flex-wrap items-center justify-center gap-x-6 gap-y-0.5 py-1 text-sm">
        {settings.phone && (
          <a
            href={details.sales.href}
            className="inline-flex min-h-9 items-center gap-2 hover:underline"
          >
            <Phone aria-hidden="true" className="size-3.5 shrink-0" />
            <span>
              Sales: <strong className="font-semibold">{details.sales.label}</strong>
            </span>
          </a>
        )}
        {settings.supportPhone && (
          <a
            href={details.support.href}
            className="inline-flex min-h-9 items-center gap-2 hover:underline"
          >
            <Phone aria-hidden="true" className="size-3.5 shrink-0" />
            <span>
              Support: <strong className="font-semibold">{details.support.label}</strong>
            </span>
          </a>
        )}
        {settings.email && (
          <a
            href={`mailto:${details.email}`}
            className="inline-flex min-h-9 items-center gap-2 hover:underline"
          >
            <Mail aria-hidden="true" className="size-4 shrink-0" />
            <span>{details.email}</span>
          </a>
        )}
      </div>
    </div>
  );
}
