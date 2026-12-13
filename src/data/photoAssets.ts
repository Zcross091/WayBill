import type { ExpenseCategory } from '../types/trip';

export interface MobilePhotoAsset {
  id: string;
  label: string;
  alt: string;
  src: string;
  aspect: '16:9' | '3:4';
  kind: 'cover' | 'receipt';
  category?: ExpenseCategory;
}

export const TRIP_COVER_ASSET: MobilePhotoAsset = {
  id: 'asset_kyoto_cover',
  label: 'Kyoto Gion Twilight',
  alt: 'Kyoto Gion wooden machiya street at autumn dusk with warm glowing paper lanterns',
  src: '/src/assets/images/kyoto_trip_cover_1797094944516.jpg',
  aspect: '16:9',
  kind: 'cover',
};

export const RECEIPT_PHOTO_ASSETS: MobilePhotoAsset[] = [
  {
    id: 'asset_machiya_lodging',
    label: 'Gion Machiya Stay',
    alt: 'Kyoto wooden machiya townhouse tatami room opening onto a mossy courtyard garden',
    src: '/src/assets/images/receipt_machiya_lodging_1797094945808.jpg',
    aspect: '3:4',
    kind: 'receipt',
    category: 'lodging',
  },
  {
    id: 'asset_haruka_transit',
    label: 'Express Rail Tickets',
    alt: 'Japanese express train tickets and passport wallet on a seat tray table at Kyoto Station',
    src: '/src/assets/images/receipt_haruka_transit_1797094947097.jpg',
    aspect: '3:4',
    kind: 'receipt',
    category: 'transit',
  },
  {
    id: 'asset_pontocho_meals',
    label: 'Pontocho Yakitori',
    alt: 'Grilled yakitori skewers with ceramic sake cups on a wooden izakaya counter in Kyoto',
    src: '/src/assets/images/receipt_pontocho_meals_1797094946380.jpg',
    aspect: '3:4',
    kind: 'receipt',
    category: 'meals',
  },
  {
    id: 'asset_dotonbori_ramen',
    label: 'Osaka Ramen Counter',
    alt: 'Steaming bowls of tonkotsu ramen and crispy gyoza on a bustling Osaka diner counter',
    src: '/src/assets/images/receipt_dotonbori_ramen_1797094947116.jpg',
    aspect: '3:4',
    kind: 'receipt',
    category: 'meals',
  },
  {
    id: 'asset_nishiki_matcha',
    label: 'Nishiki Matcha Cafe',
    alt: 'Ceremonial matcha bowl and bakery pastries on a dark slate cafe table in Kyoto',
    src: '/src/assets/images/receipt_nishiki_matcha_1797094947861.jpg',
    aspect: '3:4',
    kind: 'receipt',
    category: 'meals',
  },
];

export const ALL_MOBILE_PHOTO_ASSETS: MobilePhotoAsset[] = [
  TRIP_COVER_ASSET,
  ...RECEIPT_PHOTO_ASSETS,
];

/** Default mobile photo URLs mapped by seed expense ID for seamless localStorage upgrades */
export const SEED_EXPENSE_PHOTOS: Record<string, string> = {
  exp_ryokan: RECEIPT_PHOTO_ASSETS[0].src,
  exp_haruka: RECEIPT_PHOTO_ASSETS[1].src,
  exp_pontocho: RECEIPT_PHOTO_ASSETS[2].src,
  exp_dotonbori: RECEIPT_PHOTO_ASSETS[3].src,
  exp_nishiki_coffee: RECEIPT_PHOTO_ASSETS[4].src,
};

/**
 * Resizes an uploaded mobile camera/gallery image into a compact JPEG data URL
 * so user-captured photos persist cleanly in localStorage without exceeding quota.
 */
export function compressMobileImageFile(
  file: File,
  maxDimension = 900,
  quality = 0.78
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read selected photo.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported image format.'));
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
