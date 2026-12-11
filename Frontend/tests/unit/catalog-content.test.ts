import { describe, expect, it } from 'vitest';
import type { Product } from '@/types/product';
import { withProductContent } from '@/lib/constants/product-content';
import { videoEmbed } from '@/lib/video';
const product: Product = {
  id: 'id',
  sku: 'MINE-A5',
  name: 'Saved camera',
  description: null,
  price: '71000.00',
  currency: 'INR',
  stock: 0,
  active: true,
  createdAt: '',
  updatedAt: '',
};
describe('authoritative product content', () => {
  it('does not recreate cleared images or descriptions from a legacy SKU snapshot', () => {
    const cleared = { ...product, images: [], features: [], faqs: [], videos: [], description: '' };
    expect(withProductContent(cleared)).toBe(cleared);
    expect(withProductContent(product)).not.toHaveProperty('images');
    expect(withProductContent(product)).not.toHaveProperty('regularPrice');
  });
  it('preserves saved price, stock and optional product fields', () => {
    const saved = {
      ...product,
      images: ['/media/saved'],
      features: ['Edited feature'],
      regularPrice: '72000.00',
    };
    expect(withProductContent(saved)).toBe(saved);
  });
  it('embeds only recognized YouTube and Vimeo URLs', () => {
    expect(videoEmbed('https://youtu.be/vuLrTGTWGJ8')).toBe(
      'https://www.youtube-nocookie.com/embed/vuLrTGTWGJ8',
    );
    expect(videoEmbed('https://www.youtube.com/watch?v=vuLrTGTWGJ8')).toContain(
      '/embed/vuLrTGTWGJ8',
    );
    expect(videoEmbed('https://vimeo.com/123456')).toBe('https://player.vimeo.com/video/123456');
    expect(videoEmbed('https://youtube.com.evil.test/watch?v=vuLrTGTWGJ8')).toBeNull();
    expect(videoEmbed('javascript:alert(1)')).toBeNull();
    expect(videoEmbed('/media/saved')).toBeNull();
  });
});
