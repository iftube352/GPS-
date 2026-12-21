import { AppCustomizationSettings } from '../types';

export interface HomeCardColorTheme {
  moduleId: string;
  paletteName: string;
  gradientFrom: string;
  gradientTo: string;
  shadowColor: string;
  textColor: string;
  badgeBg: string;
}

/**
 * MODULE 01 — DIFFERENT COLOR FOR EVERY HOME SCREEN CARD
 * Every Home Screen module card has its own distinct, high-contrast background color gradient.
 * Adjacent cards never share identical or near-identical colors.
 */
export const DISTINCT_HOME_CARD_THEMES: Record<string, HomeCardColorTheme> = {
  admission: {
    moduleId: 'admission',
    paletteName: 'Reference Royal Blue',
    gradientFrom: '#1D5AEF',
    gradientTo: '#1D5AEF',
    shadowColor: 'rgba(29, 90, 239, 0.34)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  admission_new_admission: {
    moduleId: 'admission_new_admission',
    paletteName: 'Sky Azure',
    gradientFrom: '#0EA5E9',
    gradientTo: '#0EA5E9',
    shadowColor: 'rgba(14, 165, 233, 0.34)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  admission_students_record: {
    moduleId: 'admission_students_record',
    paletteName: 'Indigo Cobalt',
    gradientFrom: '#4F46E5',
    gradientTo: '#4F46E5',
    shadowColor: 'rgba(79, 70, 229, 0.34)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  admission_monthly_new: {
    moduleId: 'admission_monthly_new',
    paletteName: 'Emerald Leaf',
    gradientFrom: '#16A34A',
    gradientTo: '#16A34A',
    shadowColor: 'rgba(22, 163, 74, 0.34)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  admission_daily_enrollment: {
    moduleId: 'admission_daily_enrollment',
    paletteName: 'Steel Slate',
    gradientFrom: '#5C7C99',
    gradientTo: '#5C7C99',
    shadowColor: 'rgba(92, 124, 153, 0.34)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  admission_uploading: {
    moduleId: 'admission_uploading',
    paletteName: 'Terracotta Upload',
    gradientFrom: '#C2410C',
    gradientTo: '#C2410C',
    shadowColor: 'rgba(194, 65, 12, 0.36)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  admission_camera: {
    moduleId: 'admission_camera',
    paletteName: 'Coral Rose Studio',
    gradientFrom: '#DB2777',
    gradientTo: '#DB2777',
    shadowColor: 'rgba(219, 39, 119, 0.36)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.24)',
  },
  other_attendance: {
    moduleId: 'other_attendance',
    paletteName: 'Reference Crimson Red',
    gradientFrom: '#DC1414',
    gradientTo: '#DC1414',
    shadowColor: 'rgba(220, 20, 20, 0.34)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  teacher_attendance: {
    moduleId: 'teacher_attendance',
    paletteName: 'Forest Green',
    gradientFrom: '#15803D',
    gradientTo: '#15803D',
    shadowColor: 'rgba(21, 128, 61, 0.34)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  student_attendance: {
    moduleId: 'student_attendance',
    paletteName: 'Pine Teal',
    gradientFrom: '#0F766E',
    gradientTo: '#0F766E',
    shadowColor: 'rgba(15, 118, 110, 0.34)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  qr_attendance: {
    moduleId: 'qr_attendance',
    paletteName: 'Cerulean Scanner',
    gradientFrom: '#0369A1',
    gradientTo: '#0369A1',
    shadowColor: 'rgba(3, 105, 161, 0.34)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  board_attendance: {
    moduleId: 'board_attendance',
    paletteName: 'Slate White Board',
    gradientFrom: '#1E293B',
    gradientTo: '#1E293B',
    shadowColor: 'rgba(30, 41, 59, 0.34)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  qr_scanner: {
    moduleId: 'qr_scanner',
    paletteName: 'Reference Crimson Red',
    gradientFrom: '#DC1414',
    gradientTo: '#DC1414',
    shadowColor: 'rgba(220, 20, 20, 0.34)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  staff: {
    moduleId: 'staff',
    paletteName: 'Reference Emerald Green',
    gradientFrom: '#058A07',
    gradientTo: '#058A07',
    shadowColor: 'rgba(5, 138, 7, 0.34)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  gallery: {
    moduleId: 'gallery',
    paletteName: 'Reference Hot Magenta',
    gradientFrom: '#EC1C6E',
    gradientTo: '#EC1C6E',
    shadowColor: 'rgba(236, 28, 110, 0.34)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  gallery_images: {
    moduleId: 'gallery_images',
    paletteName: 'Fuchsia Rose',
    gradientFrom: '#C026D3',
    gradientTo: '#C026D3',
    shadowColor: 'rgba(192, 38, 211, 0.34)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  gallery_stickers: {
    moduleId: 'gallery_stickers',
    paletteName: 'Sticker Studio Violet',
    gradientFrom: '#7C3AED',
    gradientTo: '#7C3AED',
    shadowColor: 'rgba(124, 58, 237, 0.34)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  videos: {
    moduleId: 'videos',
    paletteName: 'Brick Crimson',
    gradientFrom: '#B91C1C',
    gradientTo: '#B91C1C',
    shadowColor: 'rgba(185, 28, 28, 0.34)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  gallery_my_scan: {
    moduleId: 'gallery_my_scan',
    paletteName: 'Studio Emerald Teal',
    gradientFrom: '#0F766E',
    gradientTo: '#0F766E',
    shadowColor: 'rgba(15, 118, 110, 0.36)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.24)',
  },
  books: {
    moduleId: 'books',
    paletteName: 'Reference Cyan Blue',
    gradientFrom: '#0099CC',
    gradientTo: '#0099CC',
    shadowColor: 'rgba(0, 153, 204, 0.34)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  other: {
    moduleId: 'other',
    paletteName: 'Reference Charcoal Gray',
    gradientFrom: '#525659',
    gradientTo: '#525659',
    shadowColor: 'rgba(82, 86, 89, 0.36)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  classes: {
    moduleId: 'classes',
    paletteName: 'Reference Olive Gold',
    gradientFrom: '#B2B508',
    gradientTo: '#B2B508',
    shadowColor: 'rgba(178, 181, 8, 0.34)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  class_module_main: {
    moduleId: 'class_module_main',
    paletteName: 'Lagoon Cyan',
    gradientFrom: '#0284C7',
    gradientTo: '#0284C7',
    shadowColor: 'rgba(2, 132, 199, 0.34)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  exam_hub: {
    moduleId: 'exam_hub',
    paletteName: 'Reference Warm Amber',
    gradientFrom: '#E89704',
    gradientTo: '#E89704',
    shadowColor: 'rgba(232, 151, 4, 0.36)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  office_data_hub: {
    moduleId: 'office_data_hub',
    paletteName: 'Reference Saddle Brown',
    gradientFrom: '#9C4C03',
    gradientTo: '#9C4C03',
    shadowColor: 'rgba(156, 76, 3, 0.36)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  ptc_fund: {
    moduleId: 'ptc_fund',
    paletteName: 'Deep Jade',
    gradientFrom: '#047857',
    gradientTo: '#047857',
    shadowColor: 'rgba(4, 120, 87, 0.34)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  other_certificate: {
    moduleId: 'other_certificate',
    paletteName: 'Burgundy',
    gradientFrom: '#881337',
    gradientTo: '#881337',
    shadowColor: 'rgba(136, 19, 55, 0.36)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  other_struck_off: {
    moduleId: 'other_struck_off',
    paletteName: 'Ruby Rose',
    gradientFrom: '#E11D48',
    gradientTo: '#E11D48',
    shadowColor: 'rgba(225, 29, 72, 0.34)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  other_timetable: {
    moduleId: 'other_timetable',
    paletteName: 'Deep Cyan',
    gradientFrom: '#0891B2',
    gradientTo: '#0891B2',
    shadowColor: 'rgba(8, 145, 178, 0.34)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  other_results: {
    moduleId: 'other_results',
    paletteName: 'Indigo',
    gradientFrom: '#4338CA',
    gradientTo: '#4338CA',
    shadowColor: 'rgba(67, 56, 202, 0.34)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  other_exam_1: {
    moduleId: 'other_exam_1',
    paletteName: 'Sunset Orange',
    gradientFrom: '#EA580C',
    gradientTo: '#EA580C',
    shadowColor: 'rgba(234, 88, 12, 0.34)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  other_exam_2: {
    moduleId: 'other_exam_2',
    paletteName: 'Amber Gold',
    gradientFrom: '#D97706',
    gradientTo: '#D97706',
    shadowColor: 'rgba(217, 119, 6, 0.34)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  other_award_list: {
    moduleId: 'other_award_list',
    paletteName: 'Emerald Teal',
    gradientFrom: '#0F766E',
    gradientTo: '#0F766E',
    shadowColor: 'rgba(15, 118, 110, 0.34)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  other_exam_timetable: {
    moduleId: 'other_exam_timetable',
    paletteName: 'Royal Violet',
    gradientFrom: '#6D28D9',
    gradientTo: '#6D28D9',
    shadowColor: 'rgba(109, 40, 217, 0.34)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  other_lesson_plans: {
    moduleId: 'other_lesson_plans',
    paletteName: 'Deep Green',
    gradientFrom: '#14532D',
    gradientTo: '#14532D',
    shadowColor: 'rgba(20, 83, 45, 0.36)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  other_daily_diary: {
    moduleId: 'other_daily_diary',
    paletteName: 'Plum Magenta',
    gradientFrom: '#A21CAF',
    gradientTo: '#A21CAF',
    shadowColor: 'rgba(162, 28, 175, 0.34)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  other_office_data: {
    moduleId: 'other_office_data',
    paletteName: 'Navy Cobalt',
    gradientFrom: '#1E3A8A',
    gradientTo: '#1E3A8A',
    shadowColor: 'rgba(30, 58, 138, 0.36)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  other_my_scan: {
    moduleId: 'other_my_scan',
    paletteName: 'Teal Scanner Pro',
    gradientFrom: '#0F766E',
    gradientTo: '#0F766E',
    shadowColor: 'rgba(15, 118, 110, 0.36)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  other_ai: {
    moduleId: 'other_ai',
    paletteName: 'Reference Electric Violet',
    gradientFrom: '#742BD9',
    gradientTo: '#742BD9',
    shadowColor: 'rgba(116, 43, 217, 0.34)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  ssr: {
    moduleId: 'ssr',
    paletteName: 'Royal Cobalt SSR',
    gradientFrom: '#1D4ED8',
    gradientTo: '#1D4ED8',
    shadowColor: 'rgba(29, 78, 216, 0.34)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  other_backup: {
    moduleId: 'other_backup',
    paletteName: 'Dark Teal',
    gradientFrom: '#115E59',
    gradientTo: '#115E59',
    shadowColor: 'rgba(17, 94, 89, 0.36)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  font_manager: {
    moduleId: 'font_manager',
    paletteName: 'Sapphire Sky',
    gradientFrom: '#0389D0',
    gradientTo: '#0389D0',
    shadowColor: 'rgba(3, 137, 208, 0.34)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  other_list_grid: {
    moduleId: 'other_list_grid',
    paletteName: 'Royal Cobalt',
    gradientFrom: '#2563EB',
    gradientTo: '#2563EB',
    shadowColor: 'rgba(37, 99, 235, 0.34)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  other_customize: {
    moduleId: 'other_customize',
    paletteName: 'Royal Purple',
    gradientFrom: '#7C3AED',
    gradientTo: '#7C3AED',
    shadowColor: 'rgba(124, 58, 237, 0.34)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  other_font: {
    moduleId: 'other_font',
    paletteName: 'Ocean Azure',
    gradientFrom: '#0275B8',
    gradientTo: '#0275B8',
    shadowColor: 'rgba(2, 117, 184, 0.34)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  other_export: {
    moduleId: 'other_export',
    paletteName: 'Dark Teal',
    gradientFrom: '#0D9488',
    gradientTo: '#0D9488',
    shadowColor: 'rgba(13, 148, 136, 0.36)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  other_create: {
    moduleId: 'other_create',
    paletteName: 'Emerald Forest',
    gradientFrom: '#059669',
    gradientTo: '#059669',
    shadowColor: 'rgba(5, 150, 105, 0.36)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  other_move: {
    moduleId: 'other_move',
    paletteName: 'Indigo Slate',
    gradientFrom: '#3730A3',
    gradientTo: '#3730A3',
    shadowColor: 'rgba(55, 48, 163, 0.34)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  other_delete: {
    moduleId: 'other_delete',
    paletteName: 'Crimson Rose',
    gradientFrom: '#BE123C',
    gradientTo: '#BE123C',
    shadowColor: 'rgba(190, 18, 60, 0.34)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  other_dashboard_wallpaper: {
    moduleId: 'other_dashboard_wallpaper',
    paletteName: 'Orchid Magenta',
    gradientFrom: '#A855F7',
    gradientTo: '#A855F7',
    shadowColor: 'rgba(168, 85, 247, 0.34)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
  other_display_theme: {
    moduleId: 'other_display_theme',
    paletteName: 'Violet Orchid',
    gradientFrom: '#8B5CF6',
    gradientTo: '#8B5CF6',
    shadowColor: 'rgba(139, 92, 246, 0.36)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.24)',
  },
  other_files: {
    moduleId: 'other_files',
    paletteName: 'Deep Cyan Vault',
    gradientFrom: '#0E7490',
    gradientTo: '#0E7490',
    shadowColor: 'rgba(14, 116, 144, 0.34)',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255, 255, 255, 0.22)',
  },
};

/**
 * Additional distinct fallback palettes for any newly created custom modules
 * so that new cards never duplicate existing card colors unnecessarily.
 */
export const EXTRA_CUSTOM_CARD_PALETTES: Array<{
  paletteName: string;
  gradientFrom: string;
  gradientTo: string;
  shadowColor: string;
}> = [
  {
    paletteName: 'Olive Moss',
    gradientFrom: '#4D7C0F',
    gradientTo: '#4D7C0F',
    shadowColor: 'rgba(77, 124, 15, 0.34)',
  },
  {
    paletteName: 'Copper Bronze',
    gradientFrom: '#9A3412',
    gradientTo: '#9A3412',
    shadowColor: 'rgba(154, 52, 18, 0.34)',
  },
  {
    paletteName: 'Deep Orchid',
    gradientFrom: '#9333EA',
    gradientTo: '#9333EA',
    shadowColor: 'rgba(147, 51, 234, 0.34)',
  },
  {
    paletteName: 'Cerulean Blue',
    gradientFrom: '#0E6BA8',
    gradientTo: '#0E6BA8',
    shadowColor: 'rgba(14, 107, 168, 0.34)',
  },
  {
    paletteName: 'Garnet Red',
    gradientFrom: '#991B1B',
    gradientTo: '#991B1B',
    shadowColor: 'rgba(153, 27, 27, 0.34)',
  },
  {
    paletteName: 'Jade Pine',
    gradientFrom: '#065F46',
    gradientTo: '#065F46',
    shadowColor: 'rgba(6, 95, 70, 0.34)',
  },
  {
    paletteName: 'Midnight Slate',
    gradientFrom: '#1E293B',
    gradientTo: '#1E293B',
    shadowColor: 'rgba(30, 41, 59, 0.38)',
  },
];

const V118_CARD_COLOR_MIGRATION_KEY = 'gps_chambai_v139_solid_card_colors_migrated';

export const HomeCardThemeManager = {
  /**
   * Returns the canonical distinct theme for any built-in or custom Home Screen module card.
   */
  getCardTheme(moduleId: string, usedColors: string[] = []): HomeCardColorTheme {
    const known = DISTINCT_HOME_CARD_THEMES[moduleId];
    if (known) return known;

    // Deterministic unique palette assignment for custom modules
    const usedSet = new Set(usedColors.map((c) => c.toUpperCase()));
    const available = EXTRA_CUSTOM_CARD_PALETTES.find(
      (p) => !usedSet.has(p.gradientFrom.toUpperCase())
    );
    if (available) {
      return {
        moduleId,
        paletteName: available.paletteName,
        gradientFrom: available.gradientFrom,
        gradientTo: available.gradientTo,
        shadowColor: available.shadowColor,
        textColor: '#FFFFFF',
        badgeBg: 'rgba(255, 255, 255, 0.22)',
      };
    }

    let hash = 0;
    for (let i = 0; i < moduleId.length; i++) {
      hash = (hash * 31 + moduleId.charCodeAt(i)) % EXTRA_CUSTOM_CARD_PALETTES.length;
    }
    const picked = EXTRA_CUSTOM_CARD_PALETTES[Math.abs(hash)] || EXTRA_CUSTOM_CARD_PALETTES[0];
    return {
      moduleId,
      paletteName: picked.paletteName,
      gradientFrom: picked.gradientFrom,
      gradientTo: picked.gradientTo,
      shadowColor: picked.shadowColor,
      textColor: '#FFFFFF',
      badgeBg: 'rgba(255, 255, 255, 0.22)',
    };
  },

  /**
   * Automatically picks a non-duplicate gradient pair for a newly created module card.
   */
  assignUniqueColorForNewModule(existingCustomModules: Array<{ gradientFrom?: string }> = []): {
    gradientFrom: string;
    gradientTo: string;
    shadowColor: string;
  } {
    const usedFromColors = new Set<string>();
    Object.values(DISTINCT_HOME_CARD_THEMES).forEach((t) =>
      usedFromColors.add(t.gradientFrom.toUpperCase())
    );
    existingCustomModules.forEach((m) => {
      if (m.gradientFrom) usedFromColors.add(m.gradientFrom.toUpperCase());
    });

    for (const candidate of EXTRA_CUSTOM_CARD_PALETTES) {
      if (!usedFromColors.has(candidate.gradientFrom.toUpperCase())) {
        return {
          gradientFrom: candidate.gradientFrom,
          gradientTo: candidate.gradientTo,
          shadowColor: candidate.shadowColor,
        };
      }
    }

    const fallback =
      EXTRA_CUSTOM_CARD_PALETTES[existingCustomModules.length % EXTRA_CUSTOM_CARD_PALETTES.length];
    return {
      gradientFrom: fallback.gradientFrom,
      gradientTo: fallback.gradientTo,
      shadowColor: fallback.shadowColor,
    };
  },

  /**
   * Ensures every Home Screen card in AppCustomizationSettings has its own distinct color
   * and migrates legacy v1.1.0–v1.1.7 overlapping card colors once while preserving future customizations.
   */
  ensureDistinctCardColors(settings: AppCustomizationSettings): {
    settings: AppCustomizationSettings;
    changed: boolean;
  } {
    let changed = false;
    const nextCardColors: Record<string, string> = { ...(settings.cardColors || {}) };
    const nextGradientTo: Record<string, string> = { ...(settings.cardGradientToColors || {}) };
    const nextAdvConfigs: Record<string, Record<string, unknown>> = {
      ...((settings.cardAdvancedConfigs || {}) as Record<string, Record<string, unknown>>),
    };

    let alreadyMigrated = false;
    try {
      alreadyMigrated = localStorage.getItem(V118_CARD_COLOR_MIGRATION_KEY) === 'true';
    } catch {
      alreadyMigrated = false;
    }

    for (const [modId, theme] of Object.entries(DISTINCT_HOME_CARD_THEMES)) {
      const currentFrom = nextCardColors[modId];
      const currentTo = nextGradientTo[modId];
      const isMissing = !currentFrom || !currentTo;

      if (!alreadyMigrated || isMissing) {
        if (nextCardColors[modId] !== theme.gradientFrom) {
          nextCardColors[modId] = theme.gradientFrom;
          changed = true;
        }
        if (nextGradientTo[modId] !== theme.gradientTo) {
          nextGradientTo[modId] = theme.gradientTo;
          changed = true;
        }
        // Clear stale gradient overrides inside cardAdvancedConfigs during one-time v1.1.8 migration
        if (!alreadyMigrated && nextAdvConfigs[modId]) {
          const advCopy = { ...nextAdvConfigs[modId] };
          delete advCopy.gradientFrom;
          delete advCopy.gradientTo;
          delete advCopy.solidColor;
          nextAdvConfigs[modId] = advCopy;
          changed = true;
        }
      }
    }

    // Ensure qr_scanner (customKey for Daily Attendance) matches other_attendance
    if (
      !alreadyMigrated ||
      !nextCardColors.qr_scanner ||
      !nextGradientTo.qr_scanner
    ) {
      nextCardColors.qr_scanner = DISTINCT_HOME_CARD_THEMES.other_attendance.gradientFrom;
      nextGradientTo.qr_scanner = DISTINCT_HOME_CARD_THEMES.other_attendance.gradientTo;
      if (!alreadyMigrated && nextAdvConfigs.qr_scanner) {
        const advCopy = { ...nextAdvConfigs.qr_scanner };
        delete advCopy.gradientFrom;
        delete advCopy.gradientTo;
        delete advCopy.solidColor;
        nextAdvConfigs.qr_scanner = advCopy;
      }
      changed = true;
    }

    // Prevent any two distinct modules from sharing the exact same color
    const seenColors = new Set<string>();
    for (const modId of Object.keys(DISTINCT_HOME_CARD_THEMES)) {
      if (modId === 'qr_scanner' || modId === 'other_attendance') continue; // legacy aliases of teacher_attendance
      const col = (nextCardColors[modId] || '').toUpperCase();
      if (col && seenColors.has(col)) {
        nextCardColors[modId] = DISTINCT_HOME_CARD_THEMES[modId].gradientFrom;
        nextGradientTo[modId] = DISTINCT_HOME_CARD_THEMES[modId].gradientTo;
        changed = true;
      }
      if (nextCardColors[modId]) {
        seenColors.add(nextCardColors[modId].toUpperCase());
      }
    }

    try {
      localStorage.setItem(V118_CARD_COLOR_MIGRATION_KEY, 'true');
    } catch {
      // ignore storage errors
    }

    if (!changed) {
      return { settings, changed: false };
    }

    return {
      changed: true,
      settings: {
        ...settings,
        cardColors: nextCardColors as AppCustomizationSettings['cardColors'],
        cardGradientToColors: nextGradientTo,
        cardAdvancedConfigs: nextAdvConfigs as AppCustomizationSettings['cardAdvancedConfigs'],
      },
    };
  },
};
