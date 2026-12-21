import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  FolderInput,
} from 'lucide-react';
import { AppCustomizationSettings } from '../../../types';
import { StorageService } from '../../../services/storage';
import {
  PERMANENT_LOCKED_FROM_MOVE,
  getAllUnifiedModules,
  getLocationLabel,
  saveModuleMove,
} from '../../common/ModuleManagerModal';

interface OtherMoveModuleProps {
  lang: 'en' | 'ur';
  onBack: () => void;
}

const MOVE_NAMESPACE_KEY = 'gps_chambai_other_move_settings_v1';

export const OtherMoveModule: React.FC<OtherMoveModuleProps> = ({
  lang,
  onBack,
}) => {
  const [customization, setCustomization] = useState<AppCustomizationSettings>(() =>
    StorageService.getCustomization()
  );
  const [moveSourceId, setMoveSourceId] = useState<string>('classes');
  const [moveTargetLocation, setMoveTargetLocation] = useState<string>('home');
  const [statusMessage, setStatusMessage] = useState<string>('');

  useEffect(() => {
    const refresh = () => setCustomization(StorageService.getCustomization());
    window.addEventListener('gps-customization-updated', refresh);
    return () => window.removeEventListener('gps-customization-updated', refresh);
  }, []);

  const allModules = getAllUnifiedModules(customization);
  const activeModules = allModules.filter((m) => !m.isDeleted);

  const parentContainerOptions: { id: string; label: string }[] = [
    {
      id: 'home',
      label: lang === 'ur' ? 'ہوم اسکرین (Home Screen)' : 'Home Screen (Main Grid)',
    },
    {
      id: 'other',
      label: lang === 'ur' ? 'دیگر ماڈیولز (Other Module)' : 'Other Module (Main Dashboard)',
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

  const recordMoveHistory = (sourceId: string, targetLoc: string) => {
    try {
      localStorage.setItem(
        MOVE_NAMESPACE_KEY,
        JSON.stringify({
          lastMovedModuleId: sourceId,
          lastTargetLocation: targetLoc,
          updatedAt: new Date().toISOString(),
        })
      );
    } catch {
      // ignore
    }
  };

  const handleMoveModuleSubmit = () => {
    if (!moveSourceId || !moveTargetLocation || moveSourceId === moveTargetLocation) {
      return;
    }
    const sourceMod = allModules.find((m) => m.id === moveSourceId);
    const updated = saveModuleMove(customization, moveSourceId, moveTargetLocation);
    setCustomization(updated);
    recordMoveHistory(moveSourceId, moveTargetLocation);

    const targetName = getLocationLabel(moveTargetLocation, allModules, lang);
    setStatusMessage(
      lang === 'ur'
        ? `"${sourceMod?.en || moveSourceId}" کو ${targetName} میں منتقل کر دیا گیا ہے!`
        : `Moved "${sourceMod?.en || moveSourceId}" to ${targetName}!`
    );
  };

  return (
    <div
      data-testid="other-move-module-screen"
      className="min-h-full pb-28 bg-transparent text-slate-900 dark:text-slate-100"
    >
      {/* Header */}
      <div className="bg-gradient-to-r from-[#4338CA] to-[#312E81] text-white px-4 py-3.5 shadow-sm">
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
                <FolderInput size={18} className="text-indigo-200 shrink-0" />
                <h1 className="text-base sm:text-lg font-black tracking-tight truncate">
                  {lang === 'ur' ? 'منتقل کریں (Move)' : 'Move'}
                </h1>
              </div>
              <p className="text-[11px] text-indigo-100/90 font-medium truncate">
                {lang === 'ur'
                  ? 'کسی بھی ماڈیول کو ہوم اسکرین یا دوسرے ماڈیول کے اندر منتقل کریں'
                  : 'Move and reorganize modules across Home Screen and module containers'}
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

        {/* Move Control Card */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/90 dark:border-slate-800 shadow-sm p-4 sm:p-5 space-y-4">
          <div>
            <label className="block text-[11px] font-black text-slate-700 dark:text-slate-300 mb-1">
              1. Select Module to Move
            </label>
            <select
              value={moveSourceId}
              onChange={(e) => setMoveSourceId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-black text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {activeModules
                .filter((m) => m.id !== 'other' && !PERMANENT_LOCKED_FROM_MOVE.has(m.id))
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.en} ({m.ur}) — Currently in:{' '}
                    {getLocationLabel(m.currentLocation, allModules, 'en')}
                  </option>
                ))}
            </select>
          </div>

          <div className="flex justify-center">
            <div className="w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 flex items-center justify-center">
              <ArrowRight size={16} className="rotate-90" />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-black text-slate-700 dark:text-slate-300 mb-1">
              2. Select Destination Container
            </label>
            <select
              value={moveTargetLocation}
              onChange={(e) => setMoveTargetLocation(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-black text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {parentContainerOptions
                .filter((opt) => opt.id !== moveSourceId)
                .map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
            </select>
          </div>

          <button
            type="button"
            data-testid="move-module-submit-btn"
            onClick={handleMoveModuleSubmit}
            className="w-full min-h-[48px] px-4 py-3 rounded-2xl bg-gradient-to-r from-[#4338CA] to-[#312E81] hover:from-[#3730A3] hover:to-[#1E1B4B] text-white font-black text-xs sm:text-sm shadow-sm flex items-center justify-center gap-2 transition-all active:scale-[0.99]"
          >
            <FolderInput size={17} />
            <span>
              {lang === 'ur'
                ? 'ماڈیول کو منتخب جگہ منتقل کریں (Move Module)'
                : 'Move Module to Selected Destination'}
            </span>
          </button>
        </div>

        {/* All Modules & Current Locations */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/90 dark:border-slate-800 shadow-sm p-4 sm:p-5 space-y-3">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {lang === 'ur'
              ? 'تمام ماڈیولز کی موجودہ جگہ (Quick Move List)'
              : 'All Modules & Current Locations'}
          </h2>
          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {activeModules
              .filter((m) => m.id !== 'other' && !PERMANENT_LOCKED_FROM_MOVE.has(m.id))
              .map((m) => (
                <div
                  key={m.id}
                  className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-black text-slate-900 dark:text-slate-100 truncate">
                      {m.en}{' '}
                      <span dir="rtl" lang="ur" className="font-urdu text-slate-500 dark:text-slate-400">
                        ({m.ur})
                      </span>
                    </div>
                    <div className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 truncate">
                      Location: {getLocationLabel(m.currentLocation, allModules, lang)}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {m.currentLocation !== 'home' && (
                      <button
                        type="button"
                        onClick={() => {
                          const next = saveModuleMove(customization, m.id, 'home');
                          setCustomization(next);
                          recordMoveHistory(m.id, 'home');
                          setStatusMessage(`Moved "${m.en}" to Home Screen.`);
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black"
                      >
                        To Home
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setMoveSourceId(m.id)}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 text-[10px] font-black"
                    >
                      Select
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
};
