import React from 'react';

export interface PickImageOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
  fallbackInputRef?: React.RefObject<HTMLInputElement | null>;
}

export interface PickedImageResult {
  dataUrl: string;
  fileName: string;
  mimeType: string;
}

export function compressDataUrlString(
  rawDataUrl: string,
  maxWidth = 720,
  maxHeight = 720,
  quality = 0.8
): Promise<string> {
  return new Promise((resolve) => {
    if (
      !rawDataUrl ||
      typeof rawDataUrl !== 'string' ||
      !rawDataUrl.startsWith('data:image/') ||
      rawDataUrl.startsWith('data:image/svg+xml')
    ) {
      resolve(rawDataUrl);
      return;
    }

    const img = new Image();
    img.onerror = () => resolve(rawDataUrl);
    img.onload = () => {
      try {
        let w = img.width || 400;
        let h = img.height || 400;
        if (w > maxWidth || h > maxHeight) {
          const ratio = Math.min(maxWidth / w, maxHeight / h);
          w = Math.max(1, Math.round(w * ratio));
          h = Math.max(1, Math.round(h * ratio));
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        const hasAlphaMime =
          rawDataUrl.startsWith('data:image/png') ||
          rawDataUrl.startsWith('data:image/webp');
        if (!hasAlphaMime) {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, w, h);
        }
        ctx.drawImage(img, 0, 0, w, h);

        // Prefer image/webp for transparent images so quality compression works while keeping alpha channel
        let compressed = '';
        if (hasAlphaMime) {
          const webpCandidate = canvas.toDataURL('image/webp', quality);
          if (webpCandidate.startsWith('data:image/webp')) {
            compressed = webpCandidate;
          } else {
            compressed = canvas.toDataURL('image/png');
          }
        } else {
          compressed = canvas.toDataURL('image/jpeg', quality);
        }

        // Only keep compressed version if it is smaller than original
        resolve(compressed && compressed.length < rawDataUrl.length ? compressed : rawDataUrl);
      } catch {
        resolve(rawDataUrl);
      }
    };
    img.src = rawDataUrl;
  });
}

export async function compressCustomizationImages<T extends Record<string, any>>(
  settings: T
): Promise<T> {
  if (!settings || typeof settings !== 'object') return settings;
  const clone: any = JSON.parse(JSON.stringify(settings));

  // 1. Compress customIcons (icon size: 256x256)
  if (clone.customIcons && typeof clone.customIcons === 'object') {
    for (const [k, val] of Object.entries(clone.customIcons)) {
      if (typeof val === 'string' && val.startsWith('data:image/') && val.length > 35000) {
        clone.customIcons[k] = await compressDataUrlString(val, 256, 256, 0.8);
      }
    }
  }

  // 2. Compress fileFormatIcons (icon size: 200x200)
  if (clone.fileFormatIcons && typeof clone.fileFormatIcons === 'object') {
    for (const [k, val] of Object.entries(clone.fileFormatIcons)) {
      if (typeof val === 'string' && val.startsWith('data:image/') && val.length > 30000) {
        clone.fileFormatIcons[k] = await compressDataUrlString(val, 200, 200, 0.8);
      }
    }
  }

  // 3. Compress homeBottomButtonsConfig customIconUrl (icon size: 200x200)
  if (clone.homeBottomButtonsConfig && typeof clone.homeBottomButtonsConfig === 'object') {
    for (const btnCfg of Object.values(clone.homeBottomButtonsConfig) as any[]) {
      if (
        btnCfg &&
        typeof btnCfg.customIconUrl === 'string' &&
        btnCfg.customIconUrl.startsWith('data:image/') &&
        btnCfg.customIconUrl.length > 30000
      ) {
        btnCfg.customIconUrl = await compressDataUrlString(btnCfg.customIconUrl, 200, 200, 0.8);
      }
    }
  }

  // 4. Compress cardAdvancedConfigs pictureUrl (card background size: 540x360)
  if (clone.cardAdvancedConfigs && typeof clone.cardAdvancedConfigs === 'object') {
    for (const adv of Object.values(clone.cardAdvancedConfigs) as any[]) {
      if (
        adv &&
        typeof adv.pictureUrl === 'string' &&
        adv.pictureUrl.startsWith('data:image/') &&
        adv.pictureUrl.length > 45000
      ) {
        adv.pictureUrl = await compressDataUrlString(adv.pictureUrl, 540, 360, 0.78);
      }
    }
  }

  // 5. Compress wallpaperConfig customWallpaperUrl (wallpaper size: 960x960)
  if (
    clone.wallpaperConfig &&
    typeof clone.wallpaperConfig.customWallpaperUrl === 'string' &&
    clone.wallpaperConfig.customWallpaperUrl.startsWith('data:image/') &&
    clone.wallpaperConfig.customWallpaperUrl.length > 90000
  ) {
    clone.wallpaperConfig.customWallpaperUrl = await compressDataUrlString(
      clone.wallpaperConfig.customWallpaperUrl,
      960,
      960,
      0.78
    );
  }
  if (
    typeof clone.homeWallpaperUrl === 'string' &&
    clone.homeWallpaperUrl.startsWith('data:image/') &&
    clone.homeWallpaperUrl.length > 140000
  ) {
    clone.homeWallpaperUrl = await compressDataUrlString(
      clone.homeWallpaperUrl,
      1080,
      1080,
      0.78
    );
  }
  if (
    typeof clone.dashboardWallpaperUrl === 'string' &&
    clone.dashboardWallpaperUrl.startsWith('data:image/') &&
    clone.dashboardWallpaperUrl.length > 140000
  ) {
    clone.dashboardWallpaperUrl = await compressDataUrlString(
      clone.dashboardWallpaperUrl,
      1080,
      1080,
      0.78
    );
  }
  if (
    clone.dashboardWallpaperConfig &&
    typeof clone.dashboardWallpaperConfig.url === 'string' &&
    clone.dashboardWallpaperConfig.url.startsWith('data:image/') &&
    clone.dashboardWallpaperConfig.url.length > 140000
  ) {
    clone.dashboardWallpaperConfig.url = await compressDataUrlString(
      clone.dashboardWallpaperConfig.url,
      1080,
      1080,
      0.78
    );
  }

  // 6. Compress profile / header logo images if large
  if (
    typeof clone.teacherProfilePhotoUrl === 'string' &&
    clone.teacherProfilePhotoUrl.startsWith('data:image/') &&
    clone.teacherProfilePhotoUrl.length > 60000
  ) {
    clone.teacherProfilePhotoUrl = await compressDataUrlString(
      clone.teacherProfilePhotoUrl,
      480,
      480,
      0.8
    );
  }
  if (
    typeof clone.customHeaderLogoUrl === 'string' &&
    clone.customHeaderLogoUrl.startsWith('data:image/') &&
    clone.customHeaderLogoUrl.length > 45000
  ) {
    clone.customHeaderLogoUrl = await compressDataUrlString(
      clone.customHeaderLogoUrl,
      300,
      300,
      0.82
    );
  }

  return clone as T;
}

export function compressFileToDataUrl(
  file: File,
  maxWidth = 720,
  maxHeight = 720,
  quality = 0.82
): Promise<PickedImageResult> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = async () => {
      const rawDataUrl = reader.result as string;
      if (!rawDataUrl || !rawDataUrl.startsWith('data:')) {
        reject(new Error('Invalid image data.'));
        return;
      }
      // Keep SVG as-is
      if (file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg')) {
        resolve({
          dataUrl: rawDataUrl,
          fileName: file.name,
          mimeType: 'image/svg+xml',
        });
        return;
      }

      const compressed = await compressDataUrlString(rawDataUrl, maxWidth, maxHeight, quality);
      const mimeMatch = compressed.match(/^data:([^;]+);/);
      resolve({
        dataUrl: compressed,
        fileName: file.name,
        mimeType: mimeMatch?.[1] || file.type || 'image/jpeg',
      });
    };
    reader.readAsDataURL(file);
  });
}

export async function pickImageFromAndroidOrWeb(
  options: PickImageOptions = {}
): Promise<PickedImageResult | null> {
  const { maxWidth = 900, maxHeight = 900, quality = 0.88, fallbackInputRef } = options;

  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/jpeg,image/png,image/webp,image/svg+xml,image/*';
    input.style.position = 'fixed';
    input.style.left = '-9999px';
    input.style.opacity = '0';
    document.body.appendChild(input);

    let settled = false;
    const cleanup = () => {
      if (input.parentNode) {
        input.parentNode.removeChild(input);
      }
    };

    input.onchange = async () => {
      if (settled) return;
      settled = true;
      const file = input.files?.[0];
      cleanup();
      if (!file) {
        resolve(null);
        return;
      }
      try {
        const res = await compressFileToDataUrl(file, maxWidth, maxHeight, quality);
        resolve(res);
      } catch {
        resolve(null);
      }
    };

    try {
      input.click();
    } catch {
      cleanup();
      if (fallbackInputRef?.current) {
        fallbackInputRef.current.click();
      }
      resolve(null);
    }
  });
}
