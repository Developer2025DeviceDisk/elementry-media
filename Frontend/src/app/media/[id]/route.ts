import { env } from '@/config/env';
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!env.apiUrl || !/^[a-f0-9-]{36}$/i.test(id))
    return new Response('Not found', { status: 404 });
  const response = await fetch(`${env.apiUrl}/content/media/${id}`, {
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok)
    return new Response('Image unavailable', { status: response.status === 404 ? 404 : 502 });
  const mime = response.headers.get('Content-Type')?.split(';')[0] ?? '';
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(mime))
    return new Response('Invalid image', { status: 502 });
  return new Response(response.body, {
    headers: {
      'Content-Type': mime,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}
