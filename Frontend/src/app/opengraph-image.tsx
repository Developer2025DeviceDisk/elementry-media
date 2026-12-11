import { ImageResponse } from 'next/og';
import { getStoreContent } from '@/lib/api/content.server';
export const alt = 'Website information';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export default async function OpenGraphImage() {
  const settings = (await getStoreContent())?.settings[0];
  return new ImageResponse(
    <div
      style={{
        background: '#10283f',
        color: '#f5f9fc',
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: 90,
      }}
    >
      <div style={{ fontSize: 34, color: '#8edbd1' }}>{settings?.brandText || settings?.name}</div>
      <div style={{ fontSize: 80, fontWeight: 700, marginTop: 48 }}>
        {settings?.seo?.title || settings?.name}
      </div>
    </div>,
    size,
  );
}
