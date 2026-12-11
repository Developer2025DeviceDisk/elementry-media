'use client';
import Link from 'next/link';
import { useStoreContent } from './content-provider';
export function Brand({ className = '' }: { className?: string }) {
  const settings = useStoreContent()?.settings[0];
  return (
    <Link
      href="/"
      aria-label="Elementry Media home"
      className={`whitespace-nowrap text-base font-bold tracking-tight sm:text-xl ${className}`}
    >
      {settings?.logo ? (
        <img src={settings.logo} alt={settings.name} className="h-10 max-w-48 object-contain" />
      ) : (
        settings?.name || (
          <>
            Elementry<span className="text-primary">.</span>MEDIA
          </>
        )
      )}
    </Link>
  );
}
