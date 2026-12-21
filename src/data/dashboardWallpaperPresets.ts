import {
  CardVisualFinishId,
  DashboardCardFinishId,
  DashboardDesignStyleId,
  DashboardWallpaperConfig,
} from '../types';

export interface DashboardWallpaperPreset {
  id: string;
  nameEn: string;
  nameUr: string;
  cssBackground: string;
  accentSwatch: string;
  previewImageUrl?: string;
}

export interface DashboardDesignThemeSpec {
  id: DashboardDesignStyleId;
  order: number;
  nameEn: string;
  nameUr: string;
  subtitleEn: string;
  referenceThumbUrl: string;
  defaultBackdropCss: string;
  sceneType?: 'campus_blur' | 'courtyard_assembly' | 'veranda_blur' | 'none';
  swatchGradient: string;
}

export interface CardVisualFinishSpec {
  id: CardVisualFinishId;
  shortCode: string;
  nameEn: string;
  nameUr: string;
  descEn: string;
  descUr: string;
  swatchCss: string;
  badgeColor: string;
  buttonBg: string;
  buttonText: string;
}

export const CARD_VISUAL_FINISHES: CardVisualFinishSpec[] = [
  {
    id: '3d_glassmorphism',
    shortCode: '3D',
    nameEn: '3D Glassmorphism',
    nameUr: 'تھری ڈی گلاس مورفزم',
    descEn: 'Elevated 3D frosted chrome rim with luminous top highlight',
    descUr: 'تھری ڈی چمکدار گلاس اور کروم کنارہ',
    swatchCss:
      'linear-gradient(145deg, rgba(255,255,255,0.72) 0%, rgba(167,243,208,0.52) 55%, rgba(125,211,252,0.58) 100%)',
    badgeColor: '#059669',
    buttonBg: 'linear-gradient(135deg, #10B981 0%, #0284C7 100%)',
    buttonText: '#FFFFFF',
  },
  {
    id: 'futuristic_glow',
    shortCode: 'GF',
    nameEn: 'Glow Futuristic',
    nameUr: 'گلو فیوچرسٹک',
    descEn: 'Cyber neon-rimmed luminous glass with futuristic edge aura',
    descUr: 'نیون روشنی والا جدید گلو گلاس',
    swatchCss:
      'linear-gradient(135deg, rgba(34,211,238,0.68) 0%, rgba(99,102,241,0.74) 52%, rgba(217,70,239,0.68) 100%)',
    badgeColor: '#4F46E5',
    buttonBg: 'linear-gradient(135deg, #06B6D4 0%, #6366F1 100%)',
    buttonText: '#FFFFFF',
  },
  {
    id: 'natural_glass',
    shortCode: 'NG',
    nameEn: 'Natural Glass',
    nameUr: 'نیچرل گلاس',
    descEn: 'Airy natural daylight frosted glass with soft warm clarity',
    descUr: 'قدرتی ہلکا شفاف گلاس اسٹائل',
    swatchCss:
      'linear-gradient(145deg, rgba(255,255,255,0.62) 0%, rgba(204,251,241,0.56) 55%, rgba(254,243,199,0.52) 100%)',
    badgeColor: '#0D9488',
    buttonBg: 'linear-gradient(135deg, #14B8A6 0%, #F59E0B 100%)',
    buttonText: '#FFFFFF',
  },
  {
    id: 'metallic_edge',
    shortCode: 'ME',
    nameEn: 'Metallic Edge',
    nameUr: 'میٹالک ایج',
    descEn: 'Brushed silver & golden double-bevel metallic glass',
    descUr: 'میٹالک سلور اور گولڈ بارڈر گلاس',
    swatchCss:
      'linear-gradient(145deg, rgba(226,232,240,0.72) 0%, rgba(100,116,139,0.82) 55%, rgba(212,180,106,0.78) 100%)',
    badgeColor: '#B45309',
    buttonBg: 'linear-gradient(135deg, #64748B 0%, #D97706 100%)',
    buttonText: '#FFFFFF',
  },
  {
    id: 'vibrant_frosted',
    shortCode: 'VF',
    nameEn: 'Vibrant Frosted',
    nameUr: 'وائبرینٹ فراسٹڈ',
    descEn: 'Saturated colorful frosted jewel glass with rich chroma glow',
    descUr: 'رنگین شوخ فراسٹڈ گلاس اسٹائل',
    swatchCss:
      'linear-gradient(135deg, rgba(168,85,247,0.76) 0%, rgba(236,72,153,0.72) 52%, rgba(56,189,248,0.75) 100%)',
    badgeColor: '#C026D3',
    buttonBg: 'linear-gradient(135deg, #EC4899 0%, #8B5CF6 100%)',
    buttonText: '#FFFFFF',
  },
  {
    id: 'minimalist_crystal',
    shortCode: 'CM',
    nameEn: 'Crystal Minimalist',
    nameUr: 'کرسٹل منیملسٹ',
    descEn: 'Ultra-clean icy translucent crystal glass with thin frost rim',
    descUr: 'صاف شفاف آئس کرسٹل گلاس اسٹائل',
    swatchCss:
      'linear-gradient(145deg, rgba(248,250,252,0.84) 0%, rgba(186,230,253,0.68) 100%)',
    badgeColor: '#0284C7',
    buttonBg: 'linear-gradient(135deg, #38BDF8 0%, #2563EB 100%)',
    buttonText: '#FFFFFF',
  },
  {
    id: 'eco_glass',
    shortCode: 'EG',
    nameEn: 'Eco Glass',
    nameUr: 'ایکو گلاس',
    descEn: 'Botanical sage & emerald leaf-tinted organic frosted glass',
    descUr: 'قدرتی سبز پتوں والا ایکو گلاس اسٹائل',
    swatchCss:
      'linear-gradient(145deg, rgba(220,252,231,0.78) 0%, rgba(134,239,172,0.62) 55%, rgba(52,211,153,0.66) 100%)',
    badgeColor: '#16A34A',
    buttonBg: 'linear-gradient(135deg, #22C55E 0%, #15803D 100%)',
    buttonText: '#FFFFFF',
  },
];

export const ORIGINAL_SOLID_FINISH: CardVisualFinishSpec = {
  id: 'original_solid',
  shortCode: 'OS',
  nameEn: 'Original Solid Color',
  nameUr: 'اصل سولڈ رنگ',
  descEn: 'Classic rich opaque module gradient & solid card colors',
  descUr: 'اصل سولڈ گہرے رنگوں والے کارڈز',
  swatchCss: 'linear-gradient(135deg, #1D4ED8 0%, #15803D 50%, #7E22CE 100%)',
  badgeColor: '#1E293B',
  buttonBg: '#1E293B',
  buttonText: '#FFFFFF',
};

export const DASHBOARD_DESIGN_THEMES: DashboardDesignThemeSpec[] = [
  {
    id: 'design_01',
    order: 1,
    nameEn: 'Design 01 — Soft Mint Frosted List',
    nameUr: 'ڈیزائن 01 — سوفٹ منٹ لسٹ لے آؤٹ',
    subtitleEn: 'Full-width sticker cards, student avatars, monthly F/G/P/D rows & fund cards',
    referenceThumbUrl: '/assets/aistudio/Dashboard_01_c0516048.jpg',
    defaultBackdropCss:
      'radial-gradient(circle at 20% 10%, rgba(209, 250, 229, 0.72) 0%, transparent 50%), linear-gradient(180deg, #EAF3F2 0%, #F2F7F6 52%, #E8F1F0 100%)',
    sceneType: 'none',
    swatchGradient: 'linear-gradient(135deg, #D1FAE5 0%, #FFFFFF 52%, #BFDBFE 100%)',
  },
  {
    id: 'design_02',
    order: 2,
    nameEn: 'Design 02 — Compact 2×2 Mint Grid',
    nameUr: 'ڈیزائن 02 — کومپیکٹ 2×2 گرڈ',
    subtitleEn: '2×2 middle cards, smooth ring gauges, pastel bar pills & square PTC tiles',
    referenceThumbUrl: '/assets/aistudio/Dashboard_02_f25bc68f.jpg',
    defaultBackdropCss:
      'radial-gradient(circle at 18% 15%, rgba(167, 243, 208, 0.55) 0%, transparent 48%), linear-gradient(180deg, #E1F2EB 0%, #EDF6F2 55%, #E3EFEA 100%)',
    sceneType: 'none',
    swatchGradient: 'linear-gradient(135deg, #A7F3D0 0%, #E0F2FE 50%, #FCE7F3 100%)',
  },
  {
    id: 'design_03',
    order: 3,
    nameEn: 'Design 03 — Gold-Rim Segmented Grid',
    nameUr: 'ڈیزائن 03 — گولڈ بارڈر سیگمنٹڈ گرڈ',
    subtitleEn: 'Gold-framed banner, segmented attendance ring & outlined status capsules',
    referenceThumbUrl: '/assets/aistudio/Dashboard_03_5db03ed7.jpg',
    defaultBackdropCss:
      'radial-gradient(circle at 80% 18%, rgba(167, 243, 208, 0.5) 0%, transparent 45%), linear-gradient(180deg, #E3F2EC 0%, #EFF7F4 55%, #E7F2EE 100%)',
    sceneType: 'none',
    swatchGradient: 'linear-gradient(135deg, #FDE68A 0%, #6EE7B7 50%, #93C5FD 100%)',
  },
  {
    id: 'design_04',
    order: 4,
    nameEn: 'Design 04 — Gradient Wallet & Bar Pills',
    nameUr: 'ڈیزائن 04 — والٹ گریڈینٹ اور بار پیلز',
    subtitleEn: '2×2 bar-accent teachers box, amber highlighted admission row & teal-violet PTC wallet',
    referenceThumbUrl: '/assets/aistudio/Dashboard_04_38913f21.jpg',
    defaultBackdropCss:
      'radial-gradient(circle at 15% 15%, rgba(204, 251, 241, 0.65) 0%, transparent 45%), linear-gradient(180deg, #E9F5F2 0%, #F1F6F9 56%, #ECFDF5 100%)',
    sceneType: 'none',
    swatchGradient: 'linear-gradient(135deg, #0D9488 0%, #3B82F6 50%, #7C3AED 100%)',
  },
  {
    id: 'design_05',
    order: 5,
    nameEn: 'Design 05 — Circle-Badge 2×2 Grid',
    nameUr: 'ڈیزائن 05 — سرکل بیج 2×2 گرڈ',
    subtitleEn: '2×2 circular badge teachers metrics with 2×2 compact class & monthly cards',
    referenceThumbUrl: '/assets/aistudio/Dashboard_05_7ac66dec.jpg',
    defaultBackdropCss:
      'radial-gradient(circle at 22% 18%, rgba(187, 247, 208, 0.56) 0%, transparent 48%), linear-gradient(180deg, #E4F2EC 0%, #F0F6F3 55%, #E7F1EC 100%)',
    sceneType: 'none',
    swatchGradient: 'linear-gradient(135deg, #22C55E 0%, #F59E0B 50%, #3B82F6 100%)',
  },
  {
    id: 'design_06',
    order: 6,
    nameEn: 'Design 06 — Weather Pill & Pastel Tile',
    nameUr: 'ڈیزائن 06 — ویدر پیل اور پیسٹل ٹائل',
    subtitleEn: 'Kohat weather pill on banner, 2×2 pastel status tiles & side-avatar class strip',
    referenceThumbUrl: '/assets/aistudio/Dashboard_06_24abfcf8.jpg',
    defaultBackdropCss:
      'radial-gradient(circle at 75% 16%, rgba(167, 243, 208, 0.45) 0%, transparent 45%), linear-gradient(180deg, #EDF4F3 0%, #F5F8FA 55%, #EEF3F5 100%)',
    sceneType: 'none',
    swatchGradient: 'linear-gradient(135deg, #10B981 0%, #F8FAFC 52%, #BAE6FD 100%)',
  },
  {
    id: 'design_07',
    order: 7,
    nameEn: 'Design 07 — Triple Glass Badges',
    nameUr: 'ڈیزائن 07 — ٹرپل گلاس بیجز',
    subtitleEn: 'Stacked weather/time/date banner pills, amber-highlighted row & star enrollment tag',
    referenceThumbUrl: '/assets/aistudio/Dashboard_07_664adcfd.jpg',
    defaultBackdropCss:
      'radial-gradient(circle at 20% 18%, rgba(209, 250, 229, 0.5) 0%, transparent 46%), linear-gradient(180deg, #ECF3F3 0%, #F4F7F9 55%, #ECF2F4 100%)',
    sceneType: 'none',
    swatchGradient: 'linear-gradient(135deg, #047857 0%, #F59E0B 50%, #EF4444 100%)',
  },
  {
    id: 'design_08',
    order: 8,
    nameEn: 'Design 08 — 3D Emerald Aurora Pillars',
    nameUr: 'ڈیزائن 08 — تھری ڈی ایمرلڈ پِلرز',
    subtitleEn: 'Aurora emerald backdrop, 3D vertical attendance pillars, floating tab capsules & neon clicker',
    referenceThumbUrl: '/assets/aistudio/Dashboard_08_8c5a05d4.jpg',
    defaultBackdropCss:
      'radial-gradient(circle at 50% 0%, rgba(110, 231, 183, 0.35) 0%, transparent 48%), linear-gradient(165deg, #346954 0%, #75AC92 38%, #D1E7DC 74%, #B8DDD1 100%)',
    sceneType: 'none',
    swatchGradient: 'linear-gradient(135deg, #10B981 0%, #EC4899 50%, #8B5CF6 100%)',
  },
  {
    id: 'design_09',
    order: 9,
    nameEn: 'Design 09 — Clean Minimal Track 2×2',
    nameUr: 'ڈیزائن 09 — کلین منیمل 2×2 گرڈ',
    subtitleEn: 'Segmented green progress ring with crisp borderless dot-track metrics',
    referenceThumbUrl: '/assets/aistudio/Dashboard_09_39911e27.jpg',
    defaultBackdropCss:
      'radial-gradient(circle at 30% 12%, rgba(167, 243, 208, 0.55) 0%, transparent 48%), linear-gradient(180deg, #DFEFE8 0%, #ECF5F1 55%, #E3F0EA 100%)',
    sceneType: 'none',
    swatchGradient: 'linear-gradient(135deg, #6EE7B7 0%, #FFFFFF 52%, #DDD6FE 100%)',
  },
  {
    id: 'design_10',
    order: 10,
    nameEn: 'Design 10 — Executive Dark Wallet',
    nameUr: 'ڈیزائن 10 — ایگزیکٹو ڈارک والٹ',
    subtitleEn: 'Titled overview blocks, progress-bar class cards & dark emerald-gold PTC wallet',
    referenceThumbUrl: '/assets/aistudio/Dashboard_10_70f46ed8.jpg',
    defaultBackdropCss:
      'linear-gradient(180deg, #EEF3F2 0%, #F4F7F6 50%, #EDF2F1 100%)',
    sceneType: 'none',
    swatchGradient: 'linear-gradient(135deg, #0F4C3A 0%, #857636 52%, #10B981 100%)',
  },
  {
    id: 'design_11',
    order: 11,
    nameEn: 'Design 11 — Vivid Halo & Saturated Bars',
    nameUr: 'ڈیزائن 11 — شوخ ہیلو اور گہرے بارز',
    subtitleEn: 'Crisp outlined green title, bright gold EMIS pill & saturated attendance tracks',
    referenceThumbUrl: '/assets/aistudio/Dashboard_11_2fe89bb1.jpg',
    defaultBackdropCss:
      'radial-gradient(circle at 20% 12%, rgba(110, 231, 183, 0.5) 0%, transparent 48%), linear-gradient(180deg, #D9ECE4 0%, #EAF4EF 55%, #DFEEE7 100%)',
    sceneType: 'none',
    swatchGradient: 'linear-gradient(135deg, #047857 0%, #FACC15 52%, #10B981 100%)',
  },
];

export const DASHBOARD_WALLPAPER_PRESETS: DashboardWallpaperPreset[] = [
  {
    id: 'aurora_emerald',
    nameEn: 'Emerald Sky Breeze',
    nameUr: 'سبز آسمانی وال پیپر',
    cssBackground:
      'radial-gradient(circle at 12% 18%, rgba(56, 189, 248, 0.58) 0%, transparent 48%), radial-gradient(circle at 86% 20%, rgba(52, 211, 153, 0.52) 0%, transparent 45%), radial-gradient(circle at 52% 85%, rgba(251, 191, 36, 0.35) 0%, transparent 52%), linear-gradient(135deg, #bae6fd 0%, #a7f3d0 48%, #ddd6fe 100%)',
    accentSwatch: 'linear-gradient(135deg, #38bdf8 0%, #10b981 55%, #a78bfa 100%)',
  },
  {
    id: 'kohat_dawn',
    nameEn: 'Mountain Morning',
    nameUr: 'کوہاٹ صبح کا منظر',
    cssBackground:
      'radial-gradient(circle at 80% 18%, rgba(253, 224, 71, 0.65) 0%, transparent 42%), radial-gradient(circle at 18% 72%, rgba(99, 102, 241, 0.42) 0%, transparent 55%), linear-gradient(160deg, #7dd3fc 0%, #fde68a 46%, #fca5a5 100%)',
    accentSwatch: 'linear-gradient(135deg, #7dd3fc 0%, #fde68a 55%, #f87171 100%)',
  },
  {
    id: 'royal_orchid',
    nameEn: 'Royal Orchid Glass',
    nameUr: 'بنفشی شیشہ وال پیپر',
    cssBackground:
      'radial-gradient(circle at 15% 20%, rgba(244, 114, 182, 0.55) 0%, transparent 46%), radial-gradient(circle at 85% 75%, rgba(56, 189, 248, 0.52) 0%, transparent 52%), linear-gradient(135deg, #a855f7 0%, #6366f1 50%, #0ea5e9 100%)',
    accentSwatch: 'linear-gradient(135deg, #a855f7 0%, #6366f1 50%, #0ea5e9 100%)',
  },
  {
    id: 'golden_garden',
    nameEn: 'Spring Meadow',
    nameUr: 'ہریالی اور بہار',
    cssBackground:
      'radial-gradient(circle at 20% 25%, rgba(163, 230, 53, 0.58) 0%, transparent 48%), radial-gradient(circle at 82% 72%, rgba(20, 184, 166, 0.55) 0%, transparent 52%), linear-gradient(145deg, #d9f99d 0%, #6ee7b7 52%, #67e8f9 100%)',
    accentSwatch: 'linear-gradient(135deg, #a3e635 0%, #10b981 55%, #06b6d4 100%)',
  },
  {
    id: 'pastel_blossom',
    nameEn: 'Rose Pastel Silk',
    nameUr: 'گلابی پیسٹل وال پیپر',
    cssBackground:
      'radial-gradient(circle at 22% 22%, rgba(251, 146, 60, 0.45) 0%, transparent 45%), radial-gradient(circle at 80% 78%, rgba(192, 132, 252, 0.55) 0%, transparent 50%), linear-gradient(135deg, #fbcfe8 0%, #fde68a 52%, #ddd6fe 100%)',
    accentSwatch: 'linear-gradient(135deg, #f472b6 0%, #fbbf24 52%, #c084fc 100%)',
  },
  {
    id: 'deep_starlight',
    nameEn: 'Midnight Aurora',
    nameUr: 'نیلی رات وال پیپر',
    cssBackground:
      'radial-gradient(circle at 20% 18%, rgba(45, 212, 191, 0.48) 0%, transparent 44%), radial-gradient(circle at 84% 76%, rgba(168, 85, 247, 0.48) 0%, transparent 48%), linear-gradient(135deg, #0f172a 0%, #1e3a8a 52%, #312e81 100%)',
    accentSwatch: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 55%, #2dd4bf 100%)',
  },
];

export const DEFAULT_DASHBOARD_WALLPAPER_CONFIG: DashboardWallpaperConfig = {
  url: '',
  presetId: 'theme_default',
  bgColor: '',
  designStyleId: 'design_01',
  homeCardDesign: 'original_solid',
  otherCardDesign: 'original_solid',
  applyBackgroundEverywhere: true,
  homeCards3dGlass: false,
  otherCards3dGlass: false,
  blur: 0,
  brightness: 100,
  opacity: 100,
  fit: 'cover',
  overlayColor: '#0f172a',
  overlayOpacity: 4,
  cardGlassOpacity: 36,
};

const VALID_FINISH_IDS = new Set<string>([
  '3d_glassmorphism',
  'minimalist_crystal',
  'vibrant_frosted',
  'metallic_edge',
  'natural_glass',
  'futuristic_glow',
  'eco_glass',
  'original_solid',
]);

const LEGACY_STYLE_MIGRATION: Record<string, DashboardDesignStyleId> = {
  metallic_edge: 'design_02',
  pastel_chrome_3d: 'design_01',
  crystal_campus_orbs: 'design_03',
  rainbow_neon_glass: 'design_08',
  courtyard_assembly_glass: 'design_07',
  vivid_gradient_tiles: 'design_08',
  frosted_pastel_rim: 'design_06',
  ice_blue_minimal: 'design_09',
};

export function normalizeDashboardDesignStyleId(
  styleId?: string
): DashboardDesignStyleId {
  if (!styleId) return 'design_01';
  if (DASHBOARD_DESIGN_THEMES.some((t) => t.id === styleId)) {
    return styleId as DashboardDesignStyleId;
  }
  return LEGACY_STYLE_MIGRATION[styleId] || 'design_01';
}

export function resolveCardVisualFinish(
  wp?: DashboardWallpaperConfig | null,
  target: 'home' | 'other' = 'home'
): CardVisualFinishId {
  const explicit = target === 'home' ? wp?.homeCardDesign : wp?.otherCardDesign;
  if (explicit && VALID_FINISH_IDS.has(explicit)) {
    return explicit as CardVisualFinishId;
  }
  const legacyBool = target === 'home' ? wp?.homeCards3dGlass : wp?.otherCards3dGlass;
  if (legacyBool === true) return '3d_glassmorphism';
  return 'original_solid';
}

export function resolveDashboardCardFinish(
  wp?: DashboardWallpaperConfig | null
): DashboardCardFinishId {
  if (
    wp?.dashboardCardDesign &&
    wp.dashboardCardDesign !== 'none' &&
    wp.dashboardCardDesign !== ('original_solid' as string) &&
    VALID_FINISH_IDS.has(wp.dashboardCardDesign)
  ) {
    return wp.dashboardCardDesign;
  }
  return '3d_glassmorphism';
}

export function resolveTemplateCardFilter(
  wp: DashboardWallpaperConfig | null | undefined,
  styleId: DashboardDesignStyleId
): DashboardCardFinishId | 'none' {
  const perTemplate = wp?.dashboardTemplateFilters?.[styleId];
  if (perTemplate === 'none') return 'none';
  if (perTemplate && VALID_FINISH_IDS.has(perTemplate) && perTemplate !== ('original_solid' as string)) {
    return perTemplate as DashboardCardFinishId;
  }
  if (
    normalizeDashboardDesignStyleId(wp?.designStyleId) === styleId &&
    wp?.dashboardCardDesign &&
    wp.dashboardCardDesign !== 'none' &&
    VALID_FINISH_IDS.has(wp.dashboardCardDesign)
  ) {
    return wp.dashboardCardDesign as DashboardCardFinishId;
  }
  return 'none';
}

export function getCardFinishSpec(finishId: CardVisualFinishId): CardVisualFinishSpec {
  if (finishId === 'original_solid') return ORIGINAL_SOLID_FINISH;
  return CARD_VISUAL_FINISHES.find((f) => f.id === finishId) || CARD_VISUAL_FINISHES[0];
}

export function resolveDashboardDesignTheme(
  styleId?: string
): DashboardDesignThemeSpec {
  const normalized = normalizeDashboardDesignStyleId(styleId);
  return (
    DASHBOARD_DESIGN_THEMES.find((t) => t.id === normalized) ||
    DASHBOARD_DESIGN_THEMES[0]
  );
}

export function resolveDashboardPreset(
  presetId?: string,
  designStyleId?: string
): DashboardWallpaperPreset {
  if (!presetId || presetId === 'theme_default') {
    const theme = resolveDashboardDesignTheme(designStyleId);
    return {
      id: 'theme_default',
      nameEn: theme.nameEn,
      nameUr: theme.nameUr,
      cssBackground: theme.defaultBackdropCss,
      accentSwatch: theme.swatchGradient,
    };
  }
  return (
    DASHBOARD_WALLPAPER_PRESETS.find((p) => p.id === presetId) ||
    DASHBOARD_WALLPAPER_PRESETS[0]
  );
}
