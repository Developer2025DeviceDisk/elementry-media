import { isAdminPath, sessionCookieName } from './panel-session';
describe('panel session routing', () => {
  it.each(['/api/v1/admin', '/api/v1/admin/products', '/api/v1/admin/security/password', '/api/v1/auth/admin/login', '/api/v1/auth/admin/me'])('uses the admin session for %s', path => {
    expect(isAdminPath(path)).toBe(true);
  });
  it.each(['/api/v1/account', '/api/v1/cart', '/api/v1/auth/login', '/api/v1/auth/me', '/api/v1/administrator', '/api/v1/auth/administrator'])('uses the customer session for %s', path => {
    expect(isAdminPath(path)).toBe(false);
  });
  it('uses distinct host-only cookie names in development and production', () => {
    expect(sessionCookieName(false, false)).toBe('sid');
    expect(sessionCookieName(false, true)).toBe('admin-sid');
    expect(sessionCookieName(true, false)).toBe('__Host-sid');
    expect(sessionCookieName(true, true)).toBe('__Host-admin-sid');
  });
});
