import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronRight,
  PlusCircle,
  Upload,
} from 'lucide-react';
import {
  ActiveScreen,
  AppCustomizationSettings,
  CustomModuleDefinition,
} from '../../../types';
import { StorageService } from '../../../services/storage';
import { HomeCardThemeManager } from '../../../services/homeCardThemeManager';
import { BUILT_IN_ICON_LIBRARY } from '../../common/MonochromeIcons';
import { getAllUnifiedModules } from '../../common/ModuleManagerModal';

interface OtherCreateModuleProps {
  lang: 'en' | 'ur';
  onBack: () => void;
  onNavigate?: (screen: ActiveScreen) => void;
}

const CREATE_NAMESPACE_KEY = 'gps_chambai_other_create_settings_v1';

const COLOR_GRADIENT_PRESETS = [
  { label: 'Emerald', from: '#059669', to: '#047857' },
  { label: 'Royal Blue', from: '#2563EB', to: '#1D4ED8' },
  { label: 'Purple', from: '#7C3AED', to: '#6D28D9' },
  { label: 'Amber', from: '#D97706', to: '#B45309' },
  { label: 'Crimson', from: '#E11D48', to: '#BE123C' },
];

export const OtherCreateModule: React.FC<OtherCreateModuleProps> = ({
  lang,
  onBack,
  onNavigate,
}) => {
  const [customization, setCustomization] = useState<AppCustomizationSettings>(() =>
    StorageService.getCustomization()
  );

  const [newEnName, setNewEnName] = useState('');
  const [newUrName, setNewUrName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newParentLoc, setNewParentLoc] = useState<string>('home');
  const [newGradFrom, setNewGradFrom] = useState<string>(
    () =>
      HomeCardThemeManager.assignUniqueColorForNewModule(
        StorageService.getCustomization().customModules || []
      ).gradientFrom
  );
  const [newGradTo, setNewGradTo] = useState<string>(
    () =>
      HomeCardThemeManager.assignUniqueColorForNewModule(
        StorageService.getCustomization().customModules || []
      ).gradientTo
  );
  const [newIconKey, setNewIconKey] = useState<string>('students');
  const [customIconDataUrl, setCustomIconDataUrl] = useState<string>('');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const iconInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const refresh = () => setCustomization(StorageService.getCustomization());
    window.addEventListener('gps-customization-updated', refresh);
    return () => window.removeEventListener('gps-customization-updated', refresh);
  }, []);

  const allModules = getAllUnifiedModules(customization);
  const activeModules = allModules.filter((m) => !m.isDeleted);
  const customModules = customization.customModules || [];

  const parentContainerOptions: { id: string; label: string }[] = [
    {
      id: 'home',
      label: lang === 'ur' ? 'ہوم اسکرین (Home Screen)' : 'Home Screen (Main Grid)',
    },
    ...activeModules
      .filter((m) => m.id !== 'other')
      .map((m) => ({
        id: m.id,
        label:
          lang === 'ur'
            ? `ماڈیول کے اندر: ${m.ur} (${m.en})`
            : `Inside Module: ${m.en} (${m.ur})`,
      })),
  ];

  const handleIconFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomIconDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCreateModuleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEn = newEnName.trim();
    if (!cleanEn) return;

    const modId = `custom_mod_${Date.now()}` as ActiveScreen;
    const newMod: CustomModuleDefinition = {
      id: modId,
      customKey: modId,
      en: cleanEn,
      ur: newUrName.trim() || cleanEn,
      desc: newDesc.trim() || 'Custom Records, Files & Sub-Modules',
      gradientFrom: newGradFrom,
      gradientTo: newGradTo,
      shadowColor: 'rgba(15, 23, 42, 0.28)',
      iconKey: newIconKey,
      customIconDataUrl: customIconDataUrl || undefined,
      parentLocation: newParentLoc,
      records: [],
      createdAt: new Date().toISOString(),
    };

    const nextCustomMods = [...(customization.customModules || []), newMod];
    const nextLocMap = {
      ...(customization.moduleLocationMap || {}),
      [modId]: newParentLoc,
    };
    const nextCustomIcons = { ...(customization.customIcons || {}) };
    if (customIconDataUrl) {
      nextCustomIcons[modId] = customIconDataUrl;
    }

    const nextHomeOrder = [...(customization.homeCardOrder || [])];
    if (newParentLoc === 'home') {
      nextHomeOrder.push(modId);
    }

    const updated: AppCustomizationSettings = {
      ...customization,
      customModules: nextCustomMods,
      moduleLocationMap: nextLocMap,
      customIcons: nextCustomIcons,
      homeCardOrder: nextHomeOrder,
    };

    StorageService.saveCustomization(updated);
    setCustomization(updated);

    try {
      localStorage.setItem(
        CREATE_NAMESPACE_KEY,
        JSON.stringify({
          lastCreatedModuleId: modId,
          totalCustomModules: nextCustomMods.length,
          updatedAt: new Date().toISOString(),
        })
      );
    } catch {
      // ignore
    }

    const nextColor = HomeCardThemeManager.assignUniqueColorForNewModule(nextCustomMods);
    setNewEnName('');
    setNewUrName('');
    setNewDesc('');
    setCustomIconDataUrl('');
    setNewGradFrom(nextColor.gradientFrom);
    setNewGradTo(nextColor.gradientTo);
    setStatusMessage(
      lang === 'ur'
        ? `ماڈیول "${cleanEn}" کامیابی سے بنا دیا گیا ہے!`
        : `Module "${cleanEn}" created and added!`
    );
  };

  return (
    <div
      data-testid="other-create-module-screen"
      className="min-h-full pb-28 bg-transparent text-slate-900 dark:text-slate-100"
    >
      {/* Header */}
      <div className="bg-gradient-to-r from-[#059669] to-[#047857] text-white px-4 py-3.5 shadow-sm">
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
                <PlusCircle size={18} className="text-emerald-200 shrink-0" />
                <h1 className="text-base sm:text-lg font-black tracking-tight truncate">
                  {lang === 'ur' ? 'نیا ماڈیول بنائیں (Create)' : 'Create'}
                </h1>
              </div>
              <p className="text-[11px] text-emerald-100/90 font-medium truncate">
                {lang === 'ur'
                  ? 'ہوم اسکرین یا کسی بھی ماڈیول کے اندر نیا کارڈ باکس ماڈیول بنائیں'
                  : 'Create new custom Cardbox modules with records, files & sub-modules'}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-3.5 pt-4 space-y-4">
        {statusMessage && (
          <div className="px-3.5 py-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-xs font-bold flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Check size={15} className="text-emerald-600 shrink-0" />
              <span className="truncate">{statusMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusMessage('')}
              className="text-[11px] font-black underline shrink-0"
            >
              OK
            </button>
          </div>
        )}

        {/* Create Form Card */}
        <form
          onSubmit={handleCreateModuleSubmit}
          className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/90 dark:border-slate-800 shadow-sm p-4 sm:p-5 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-black text-slate-700 dark:text-slate-300 mb-1">
                Module Name (English) *
              </label>
              <input
                type="text"
                required
                value={newEnName}
                onChange={(e) => setNewEnName(e.target.value)}
                placeholder="e.g. Sports & ECA, Library"
                className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-black text-slate-700 dark:text-slate-300 mb-1">
                Module Name (Urdu / اردو نام)
              </label>
              <input
                type="text"
                value={newUrName}
                onChange={(e) => setNewUrName(e.target.value)}
                dir="rtl"
                lang="ur"
                placeholder="مثلاً کھیل، لائبریری ریکارڈ"
                className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-black text-slate-700 dark:text-slate-300 mb-1">
              Short Description / Subtitle
            </label>
            <input
              type="text"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="e.g. Registers, Documents, Photos & Printable Records"
              className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-[11px] font-black text-slate-700 dark:text-slate-300 mb-1">
              Where to Place This Module
            </label>
            <select
              value={newParentLoc}
              onChange={(e) => setNewParentLoc(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-black text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              {parentContainerOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Color Presets */}
          <div>
            <label className="block text-[11px] font-black text-slate-700 dark:text-slate-300 mb-1.5">
              Card Color Theme
            </label>
            <div className="grid grid-cols-5 gap-2">
              {COLOR_GRADIENT_PRESETS.map((preset) => {
                const isSelected =
                  newGradFrom.toLowerCase() === preset.from.toLowerCase();
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setNewGradFrom(preset.from);
                      setNewGradTo(preset.to);
                    }}
                    style={{
                      background: `linear-gradient(135deg, ${preset.from} 0%, ${preset.to} 100%)`,
                    }}
                    className={`h-9 rounded-xl text-[10px] font-black text-white flex items-center justify-center shadow-2xs transition-transform ${
                      isSelected ? 'ring-2 ring-slate-950 dark:ring-white scale-105' : 'opacity-90'
                    }`}
                  >
                    {isSelected ? <Check size={14} /> : preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Icon Selection */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[11px] font-black text-slate-700 dark:text-slate-300">
                Select Module Icon
              </label>
              <input
                ref={iconInputRef}
                type="file"
                accept="image/*"
                onChange={handleIconFileUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => iconInputRef.current?.click()}
                className="h-8 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-800 dark:text-slate-200 text-[11px] font-bold flex items-center gap-1.5"
              >
                <Upload size={13} />
                <span>Upload Icon</span>
              </button>
            </div>

            <div className="grid grid-cols-6 sm:grid-cols-8 gap-1.5 p-2 bg-slate-50 dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700">
              {BUILT_IN_ICON_LIBRARY.slice(0, 16).map((item) => {
                const IconComp = item.Icon;
                const active = !customIconDataUrl && newIconKey === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setCustomIconDataUrl('');
                      setNewIconKey(item.id);
                    }}
                    title={item.label}
                    className={`h-9 rounded-xl flex items-center justify-center transition-all ${
                      active
                        ? 'bg-emerald-600 text-white shadow-xs scale-105'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 border border-slate-200/80 dark:border-slate-700'
                    }`}
                  >
                    <IconComp size={18} />
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            data-testid="create-custom-module-submit-btn"
            className="w-full min-h-[48px] px-4 py-3 rounded-2xl bg-gradient-to-r from-[#059669] to-[#047857] hover:from-[#047857] hover:to-[#065F46] text-white font-black text-xs sm:text-sm shadow-sm flex items-center justify-center gap-2 transition-all active:scale-[0.99]"
          >
            <PlusCircle size={17} />
            <span>
              {lang === 'ur'
                ? 'نیا ماڈیول محفوظ کریں (Create Module)'
                : 'Create New Module'}
            </span>
          </button>
        </form>

        {/* Created Custom Modules List */}
        {customModules.length > 0 && (
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/90 dark:border-slate-800 shadow-sm p-4 sm:p-5 space-y-3">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {lang === 'ur'
                ? `بنائے گئے کسٹم ماڈیولز (${customModules.length})`
                : `Created Custom Modules (${customModules.length})`}
            </h2>
            <div className="space-y-2">
              {customModules.map((cm) => (
                <div
                  key={cm.id}
                  className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-slate-100 truncate">
                      {cm.en} ({cm.ur})
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {cm.desc}
                    </div>
                  </div>
                  {onNavigate && (
                    <button
                      type="button"
                      onClick={() => onNavigate(cm.id)}
                      className="h-8 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black flex items-center gap-1 shrink-0"
                    >
                      <span>Open</span>
                      <ChevronRight size={13} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
