'use client';
import Link from 'next/link';
import { ShoppingBag, Heart, UserRound, Menu, X, LogOut } from 'lucide-react';
import { useGetCurrentUserQuery, useLogoutMutation } from '@/store/api/authApi';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { toggleSidebar, closeSidebar } from '@/store/slices/uiSlice';
import { Button } from '@/components/ui/button';
import { apiErrorMessage } from '@/lib/api/errors';
import { CartPreview } from '@/components/cart/cart-preview';
import { Brand } from './brand';
import { env } from '@/config/env';
import { Search } from 'lucide-react';
import { ContactStrip } from './contact-strip';
import { useStoreContent } from './content-provider';
import type { MenuItem } from '@/types/content';
const links = [
  { label: 'Home', href: '/' },
  { label: 'Shop', href: '/products' },
  { label: 'Brands', href: '/#brands' },
  { label: 'About', href: '/#about' },
  { label: 'Solutions', href: '/#services' },
  { label: 'Blog', href: '/blog' },
  { label: 'FAQ', href: '/#faq' },
  { label: 'Contact', href: '/#contact' },
];
export function StoreHeader() {
  const content = useStoreContent();
  const navigation: MenuItem[] = content?.menus.length
    ? content.menus.flatMap((m) => m.items)
    : links.map((l) => ({ ...l, children: [] }));
  const dispatch = useAppDispatch();
  const open = useAppSelector((state) => state.ui.sidebarOpen);
  const expired = useAppSelector((state) => state.auth.sessionExpired);
  const { data, error: sessionError } = useGetCurrentUserQuery();
  const [logout, { isLoading, error }] = useLogoutMutation();
  const user = !expired && !sessionError ? data?.user : undefined;
  return (
    <>
      <header className="sticky top-0 z-30 border-b bg-background/95 shadow-xs backdrop-blur-xl">
        <div className="container flex h-20 items-center justify-between gap-3 md:gap-6">
          <Brand />
          <nav aria-label="Main" className="hidden items-center gap-4 text-sm font-medium xl:flex">
            {navigation.map(({ label, href, children }) =>
              children.length ? (
                <details key={href} className="relative">
                  <summary className="cursor-pointer py-2">{label}</summary>
                  <div className="absolute top-full left-0 z-50 min-w-52 rounded-xl border bg-background p-3 shadow-lg">
                    <Link className="block rounded-lg p-2 hover:bg-accent" href={href}>
                      {label}
                    </Link>
                    {children.map((c) => (
                      <Link
                        key={c.href}
                        className="block rounded-lg p-2 hover:bg-accent"
                        href={c.href}
                      >
                        {c.label}
                      </Link>
                    ))}
                  </div>
                </details>
              ) : (
                <Link key={href} href={href} className="py-2 transition-colors hover:text-primary">
                  {label}
                </Link>
              ),
            )}
          </nav>
          <div className="flex items-center gap-1">
            <form
              role="search"
              action="/products"
              className="mr-2 hidden w-40 items-center rounded-xl border bg-surface px-3 transition focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15 lg:flex"
            >
              <input
                aria-label="Search catalog"
                type="search"
                name="q"
                maxLength={100}
                placeholder="Search catalog"
                className="h-11 min-w-0 w-full bg-transparent text-sm outline-none"
              />
              <button aria-label="Search catalog" className="p-1 text-foreground">
                <Search className="size-5" />
              </button>
            </form>
            {
              <Button asChild variant="ghost" size="icon" className="hidden sm:inline-flex">
                <Link href="/account/wishlist" aria-label="Wishlist">
                  <Heart className="size-5" />
                </Link>
              </Button>
            }
            {env.commerce && (
              <Button asChild variant="ghost" size="icon">
                <Link href="/cart" aria-label="Shopping cart">
                  <ShoppingBag className="size-5" />
                </Link>
              </Button>
            )}
            <Button
              asChild
              variant="ghost"
              size="icon"
              className="rounded-xl bg-secondary text-secondary-foreground hover:bg-secondary/90 hover:text-secondary-foreground"
            >
              <Link
                href={user ? '/account' : '/login'}
                aria-label={user ? 'Your account' : 'Sign in'}
              >
                <UserRound className="size-5" />
              </Link>
            </Button>
            {user && (
              <Button
                variant="ghost"
                size="sm"
                className="hidden sm:inline-flex"
                aria-label="Sign out"
                disabled={isLoading}
                onClick={() => {
                  void logout()
                    .unwrap()
                    .catch(() => undefined);
                }}
              >
                <LogOut aria-hidden="true" className="size-4 sm:hidden" />
                <span className="hidden sm:inline">Sign out</span>
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              className="xl:hidden"
              aria-label="Toggle navigation"
              aria-expanded={open}
              aria-controls="mobile-nav"
              onClick={() => dispatch(toggleSidebar())}
            >
              {open ? <X /> : <Menu />}
            </Button>
          </div>
        </div>
        {open && (
          <nav
            id="mobile-nav"
            aria-label="Mobile"
            className="container flex flex-col gap-4 pb-5 xl:hidden"
          >
            {navigation
              .flatMap((item) => [item, ...item.children.map((c) => ({ ...c, children: [] }))])
              .map(({ label, href }) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => dispatch(closeSidebar())}
                  className="rounded-lg px-3 py-2 font-medium transition-colors hover:bg-accent hover:text-primary"
                >
                  {label}
                </Link>
              ))}
            <Link
              href="/account/wishlist"
              onClick={() => dispatch(closeSidebar())}
              className="rounded-lg px-3 py-2 font-medium hover:bg-accent sm:hidden"
            >
              Wishlist
            </Link>
            {user && (
              <Button
                variant="ghost"
                className="justify-start sm:hidden"
                disabled={isLoading}
                onClick={() => {
                  dispatch(closeSidebar());
                  void logout()
                    .unwrap()
                    .catch(() => undefined);
                }}
              >
                Sign out
              </Button>
            )}
            <form
              role="search"
              action="/products"
              className="flex items-center gap-2 rounded-xl border bg-surface p-2 lg:hidden"
            >
              <input
                aria-label="Search catalog"
                name="q"
                type="search"
                maxLength={100}
                placeholder="Search products..."
                className="min-w-0 flex-1 p-2"
              />
              <Button aria-label="Search catalog" size="icon">
                <Search className="size-4" />
              </Button>
            </form>
          </nav>
        )}
        {error && (
          <p role="alert" className="container pb-2 text-sm text-destructive">
            {apiErrorMessage(error)}
          </p>
        )}
      </header>
      <ContactStrip />
      {user && env.commerce && <CartPreview />}
    </>
  );
}
