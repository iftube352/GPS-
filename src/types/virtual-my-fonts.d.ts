declare module 'virtual:my-fonts-manifest' {
  export interface ScannedMyFontAsset {
    id: string;
    displayName: string;
    familyName: string;
    subfamilyName: string;
    fullName: string | null;
    rawSfntName: string | null;
    originalFileName: string;
    relativePath: string;
    url: string;
    format: 'ttf' | 'otf' | 'woff' | 'woff2';
    mimeType: string;
    cssFormat: 'truetype' | 'opentype' | 'woff' | 'woff2';
    cssFamily: string;
    sizeBytes: number;
    fileHash: string;
    isBoldVariant: boolean;
    supportsEnglish: boolean;
    supportsUrdu: boolean;
    supportsPashto: boolean;
    supportsArabic: boolean;
    isNastaleeq: boolean;
    isEmojiOrSymbol: boolean;
  }

  export const MY_FONTS_MANIFEST: ScannedMyFontAsset[];
  export const MY_FONTS_SKIPPED: { relativePath: string; reason: string }[];
}
