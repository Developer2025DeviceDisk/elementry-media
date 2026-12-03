import { Mail, Phone } from 'lucide-react';
import { contact } from '@/lib/constants/company';

export function ContactStrip() {
  return (
    <div aria-label="Contact information" className="border-b bg-accent text-accent-foreground">
      <div className="container flex flex-wrap items-center justify-center gap-x-6 gap-y-0.5 py-1 text-sm">
        <a
          href={contact.sales.href}
          className="inline-flex min-h-9 items-center gap-2 hover:underline"
        >
          <Phone aria-hidden="true" className="size-3.5 shrink-0" />
          <span>
            Sales: <strong className="font-semibold">{contact.sales.label}</strong>
          </span>
        </a>
        <a
          href={contact.support.href}
          className="inline-flex min-h-9 items-center gap-2 hover:underline"
        >
          <Phone aria-hidden="true" className="size-3.5 shrink-0" />
          <span>
            Support: <strong className="font-semibold">{contact.support.label}</strong>
          </span>
        </a>
        <a
          href={`mailto:${contact.email}`}
          className="inline-flex min-h-9 items-center gap-2 hover:underline"
        >
          <Mail aria-hidden="true" className="size-4 shrink-0" />
          <span>{contact.email}</span>
        </a>
      </div>
    </div>
  );
}
