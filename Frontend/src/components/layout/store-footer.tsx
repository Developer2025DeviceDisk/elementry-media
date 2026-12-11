'use client';
import Link from 'next/link';
import { useStoreContent } from './content-provider';
import { Brand } from './brand';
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
            {settings.email && (
              <a className="mt-3 block text-sm" href={`mailto:${settings.email}`}>
                {settings.email}
              </a>
            )}
            {settings.phone && (
              <a className="mt-2 block text-sm" href={`tel:${settings.phone}`}>
                {settings.phone}
              </a>
            )}
          </div>
          {content.footer.map((column) => (
            <nav key={column.id} aria-label={column.name} className="flex flex-col gap-3 text-sm">
              <h2 className="font-semibold">{column.name}</h2>
              {column.items.map((item) => (
                <div key={item.href}>
                  <Link href={item.href}>{item.label}</Link>
                  {item.children?.length > 0 && (
                    <div className="mt-2 flex flex-col gap-2 border-l pl-3">
                      {item.children.map((child) => (
                        <Link key={child.href} href={child.href}>
                          {child.label}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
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
          &copy; {new Date().getFullYear()} {settings.name} {settings.copyrightText}
        </div>
      </footer>
    );
  return null;
}
