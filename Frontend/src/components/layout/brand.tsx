'use client';
import Link from 'next/link';
import { useStoreContent } from './content-provider';
export function Brand({ className = '' }: { className?: string }) {
  const settings = useStoreContent()?.settings[0];
  return (
    <Link
      href="/"
      aria-label={settings ? `${settings.name} home` : 'Home'}
      className={`min-w-0 max-w-full truncate whitespace-nowrap text-base font-bold tracking-tight sm:text-xl ${className}`}
    >
      {settings?.logo ? (
        <img
          src={settings.logo}
          alt={settings.name}
          className="h-10 max-w-full object-contain sm:max-w-48"
        />
      ) : (
        settings?.brandText || settings?.name || ''
      )}
    </Link>
  );
}
