import type { ProductImage } from '../../shared/types';
import { safeUrl } from '../lib/format.ts';

export function mergeProductImages(
  images: ProductImage[] | undefined,
  fallbackImages: ProductImage[] = [],
): ProductImage[] {
  // Vite source paths are only served by the development server, not the production bundle.
  const usableImages = (candidates: ProductImage[] | undefined) =>
    (Array.isArray(candidates) ? candidates : []).filter(
      (image) =>
        typeof image?.url === 'string' &&
        Boolean(safeUrl(image.url)) &&
        !image.url.startsWith('/src/assets/'),
    );

  const firestoreImages = usableImages(images);
  return firestoreImages.length > 0 ? firestoreImages : usableImages(fallbackImages);
}
