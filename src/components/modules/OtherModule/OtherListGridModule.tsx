import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Columns,
  LayoutGrid,
  List,
  Maximize2,
  RotateCcw,
} from 'lucide-react';
import { AppCustomizationSettings } from '../../../types';
import { StorageService } from '../../../services/storage';
import { setGlobalViewMode, DisplayViewMode } from '../../common/ViewModeToggle';

interface OtherListGridModuleProps {
  lang: 'en' | 'ur';
  onBack: () => void;
}

const LIST_GRID_NAMESPACE_KEY = 'gps_chambai_other_list_grid_settings_v1';

interface ListGridNamespaceState {
  homeViewMode: DisplayViewMode;
  dashboardColumns: 1 | 2 | 3 | 4;
  cardSize: 'compact' | 'normal' | 'spacious' | 'standard';
  updatedAt: string;
}

export const OtherListGridModule: React.FC<OtherListGridModuleProps> = ({
  lang,
  onBack,
}) => {
  const [customization, setCustomization] = useState<AppCustomizationSettings>(() =>
    StorageService.getCustomization()
  );
  const [statusNotice, setStatusNotice] = useState<string>('');

  const currentViewMode: DisplayViewMode =
    customization.homeViewMode === 'list' ? 'list' : 'grid';
  const currentColumns: 1 | 2 | 3 | 4 = customization.dashboardColumns || 2;
  const currentCardSize: 'compact' | 'normal' | 'spacious' | 'standard' =
    customization.cardSize || 'normal';

  useEffect(() => {
    const refresh = () => setCustomization(StorageService.getCustomization());
    window.addEventListener('gps-customization-updated', refresh);
    return () => window.removeEventListener('gps-customization-updated', refresh);
  }, []);

  const persistNamespace = (nextCustom: AppCustomizationSettings) => {
    const ns: ListGridNamespaceState = {
      homeViewMode: nextCustom.homeViewMode === 'list' ? 'list' : 'grid',
      dashboardColumns: nextCustom.dashboardColumns || 2,
      cardSize: nextCustom.cardSize || 'normal',
      updatedAt: new Date().toISOString(),
    };
    try {
      localStorage.setItem(LIST_GRID_NAMESPACE_KEY, JSON.stringify(ns));
    } catch {
      // ignore
    }
  };

  const handleUpdateDisplayPreference = (
    patch: Partial<Pick<AppCustomizationSettings, 'homeViewMode' | 'dashboardColumns' | 'cardSize'>>,
    label: string
  ) => {
    const latest = StorageService.getCustomization();
    const updated: AppCustomizationSettings = {
      ...latest,
      ...patch,
    };
    StorageService.saveCustomization(updated);
    if (patch.homeViewMode) {
      setGlobalViewMode(patch.homeViewMode);
    }
    setCustomization(updated);
    persistNamespace(updated);
    setStatusNotice(label);
  };

  const handleResetDefaults = () => {
    handleUpdateDisplayPreference(
      {
        homeViewMode: 'grid',
        dashboardColumns: 2,
        cardSize: 'normal',
      },
      lang === 'ur'
        ? 'لسٹ اور گرڈ ڈسپلے سیٹنگز ڈیفالٹ پر بحال کر دی گئیں۔'
        : 'Display preferences restored to default (Grid • 2 Columns • Normal).'
    );
  };

  return (
    <div
      data-testid="other-list-grid-module-screen"
      className="min-h-full pb-28 bg-transparent text-slate-900 dark:text-slate-100"
    >
      {/* Header */}
      <div className="bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] text-white px-4 py-3.5 shadow-sm">
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 active:scale-95 flex items-center justify-center transition-all shrink-0"
              aria-label="Back"
            >
              <ArrowLeft size={19} />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <LayoutGrid size={18} className="text-blue-200 shrink-0" />
                <h1 className="text-base sm:text-lg font-black tracking-tight truncate">
                  {lang === 'ur' ? 'لسٹ اور گرڈ (List Grid)' : 'List Grid'}
                </h1>
              </div>
              <p className="text-[11px] text-blue-100/90 font-medium truncate">
                {lang === 'ur'
                  ? 'ایپ کے تمام کارڈز اور فہرستوں کے لیے گرڈ یا لسٹ ویو منتخب کریں'
                  : 'Manage List and Grid layout preferences across application screens'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleResetDefaults}
            className="h-9 px-3 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1.5 transition-all shrink-0"
          >
            <RotateCcw size={14} />
            <span>{lang === 'ur' ? 'ری سیٹ' : 'Reset'}</span>
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="max-w-2xl mx-auto px-3.5 pt-4 space-y-4">
        {statusNotice && (
          <div className="px-3.5 py-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-xs font-bold flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Check size={15} className="text-emerald-600 shrink-0" />
              <span className="truncate">{statusNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusNotice('')}
              className="text-[11px] font-black underline shrink-0"
            >
              OK
            </button>
          </div>
        )}

        {/* 1. Primary View Mode (Grid vs List) */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/90 dark:border-slate-800 shadow-sm p-4 sm:p-5 space-y-4">
          <div>
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {lang === 'ur' ? '1. ڈسپلے موڈ (View Mode)' : '1. Primary Display Mode'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {lang === 'ur'
                ? 'ہوم اسکرین اور ماڈیولز کو کارڈ گرڈ یا تفصیلی لسٹ میں دیکھیں'
                : 'Choose how module cards and directories are displayed by default'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              data-testid="list-grid-select-grid"
              onClick={() =>
                handleUpdateDisplayPreference(
                  { homeViewMode: 'grid' },
                  lang === 'ur' ? 'گرڈ ویو (Grid View) فعال کر دیا گیا۔' : 'Switched to Grid View.'
                )
              }
              className={`p-4 rounded-2xl border text-left transition-all flex flex-col justify-between gap-3 ${
                currentViewMode === 'grid'
                  ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                  : 'bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
              }`}
            >
              <div className="flex items-center justify-between">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                    currentViewMode === 'grid'
                      ? 'bg-white/20 text-white'
                      : 'bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300'
                  }`}
                >
                  <LayoutGrid size={20} />
                </div>
                {currentViewMode === 'grid' && <Check size={18} />}
              </div>
              <div>
                <div className="text-sm font-black">
                  {lang === 'ur' ? 'کارڈ گرڈ ویو (Grid View)' : 'Cardbox Grid View'}
                </div>
                <div
                  className={`text-[11px] font-medium mt-0.5 ${
                    currentViewMode === 'grid'
                      ? 'text-blue-100'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  3D Cardbox tiles in multi-column responsive rows
                </div>
              </div>
            </button>

            <button
              type="button"
              data-testid="list-grid-select-list"
              onClick={() =>
                handleUpdateDisplayPreference(
                  { homeViewMode: 'list' },
                  lang === 'ur' ? 'لسٹ ویو (List View) فعال کر دیا گیا۔' : 'Switched to List View.'
                )
              }
              className={`p-4 rounded-2xl border text-left transition-all flex flex-col justify-between gap-3 ${
                currentViewMode === 'list'
                  ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                  : 'bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
              }`}
            >
              <div className="flex items-center justify-between">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                    currentViewMode === 'list'
                      ? 'bg-white/20 text-white'
                      : 'bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300'
                  }`}
                >
                  <List size={20} />
                </div>
                {currentViewMode === 'list' && <Check size={18} />}
              </div>
              <div>
                <div className="text-sm font-black">
                  {lang === 'ur' ? 'فہرست ویو (List View)' : 'Compact List View'}
                </div>
                <div
                  className={`text-[11px] font-medium mt-0.5 ${
                    currentViewMode === 'list'
                      ? 'text-blue-100'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Full-width horizontal rows with quick descriptions
                </div>
              </div>
            </button>
          </div>
        </div>

        {/* 2. Grid Columns Count */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/90 dark:border-slate-800 shadow-sm p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Columns size={16} className="text-blue-600 dark:text-blue-400" />
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {lang === 'ur' ? '2. فی قطار کارڈز (Mobile Grid Columns)' : '2. Mobile Grid Columns'}
            </h2>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {([1, 2, 3] as const).map((cols) => {
              const active = currentColumns === cols;
              return (
                <button
                  key={cols}
                  type="button"
                  onClick={() =>
                    handleUpdateDisplayPreference(
                      { dashboardColumns: cols },
                      `Grid columns set to ${cols} per row.`
                    )
                  }
                  className={`min-h-[48px] px-3 py-2.5 rounded-2xl font-black text-xs sm:text-sm border flex items-center justify-center gap-1.5 transition-all ${
                    active
                      ? 'bg-slate-900 dark:bg-blue-600 text-white border-slate-900 dark:border-blue-500 shadow-xs'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span>
                    {cols} {cols === 1 ? 'Column' : 'Columns'}
                  </span>
                  {active && <Check size={14} />}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Card Density / Size */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/90 dark:border-slate-800 shadow-sm p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Maximize2 size={16} className="text-blue-600 dark:text-blue-400" />
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {lang === 'ur' ? '3. کارڈ کا سائز (Card Density)' : '3. Card Density & Sizing'}
            </h2>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {(
              [
                { id: 'compact', label: 'Compact' },
                { id: 'normal', label: 'Standard' },
                { id: 'spacious', label: 'Spacious' },
              ] as const
            ).map((opt) => {
              const active = currentCardSize === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    handleUpdateDisplayPreference(
                      { cardSize: opt.id },
                      `Card density updated to ${opt.label}.`
                    )
                  }
                  className={`min-h-[48px] px-3 py-2.5 rounded-2xl font-black text-xs sm:text-sm border flex items-center justify-center gap-1.5 transition-all ${
                    active
                      ? 'bg-slate-900 dark:bg-blue-600 text-white border-slate-900 dark:border-blue-500 shadow-xs'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span>{opt.label}</span>
                  {active && <Check size={14} />}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
