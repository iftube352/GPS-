import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { AppCustomizationSettings } from '../../../types';
import { StorageService } from '../../../services/storage';
import {
  PERMANENT_NON_DELETABLE_MODULES,
  getAllUnifiedModules,
  getLocationLabel,
  restoreModuleDeletion,
  saveModuleDeletion,
} from '../../common/ModuleManagerModal';

interface OtherDeleteModuleProps {
  lang: 'en' | 'ur';
  onBack: () => void;
}

const DELETE_NAMESPACE_KEY = 'gps_chambai_other_delete_settings_v1';

export const OtherDeleteModule: React.FC<OtherDeleteModuleProps> = ({
  lang,
  onBack,
}) => {
  const [customization, setCustomization] = useState<AppCustomizationSettings>(() =>
    StorageService.getCustomization()
  );
  const [confirmTargetId, setConfirmTargetId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>('');

  useEffect(() => {
    const refresh = () => setCustomization(StorageService.getCustomization());
    window.addEventListener('gps-customization-updated', refresh);
    return () => window.removeEventListener('gps-customization-updated', refresh);
  }, []);

  const allModules = getAllUnifiedModules(customization);
  const activeModules = allModules.filter((m) => !m.isDeleted);
  const deletedModules = allModules.filter((m) => m.isDeleted);

  const persistDeleteAudit = (action: 'delete' | 'restore', moduleId: string) => {
    try {
      localStorage.setItem(
        DELETE_NAMESPACE_KEY,
        JSON.stringify({
          lastAction: action,
          lastModuleId: moduleId,
          updatedAt: new Date().toISOString(),
        })
      );
    } catch {
      // ignore
    }
  };

  const handleConfirmSoftDelete = (moduleId: string, moduleName: string) => {
    const next = saveModuleDeletion(customization, moduleId, false);
    setCustomization(next);
    setConfirmTargetId(null);
    persistDeleteAudit('delete', moduleId);
    setStatusMessage(
      lang === 'ur'
        ? `"${moduleName}" کو حذف شدہ فہرست میں منتقل کر دیا گیا۔ آپ کسی بھی وقت اسے بحال (Restore) کر سکتے ہیں۔`
        : `"${moduleName}" moved to Recoverable Deleted Modules. You can restore it anytime above.`
    );
  };

  const handleRestoreModule = (moduleId: string, moduleName: string) => {
    const next = restoreModuleDeletion(customization, moduleId);
    setCustomization(next);
    persistDeleteAudit('restore', moduleId);
    setStatusMessage(
      lang === 'ur'
        ? `"${moduleName}" کامیابی سے بحال کر دیا گیا ہے!`
        : `Restored "${moduleName}" to its original location!`
    );
  };

  return (
    <div
      data-testid="other-delete-module-screen"
      className="min-h-full pb-28 bg-transparent text-slate-900 dark:text-slate-100"
    >
      {/* Header */}
      <div className="bg-gradient-to-r from-[#E11D48] to-[#BE123C] text-white px-4 py-3.5 shadow-sm">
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
                <Trash2 size={18} className="text-rose-200 shrink-0" />
                <h1 className="text-base sm:text-lg font-black tracking-tight truncate">
                  {lang === 'ur' ? 'حذف اور بحال کریں (Delete)' : 'Delete'}
                </h1>
              </div>
              <p className="text-[11px] text-rose-100/90 font-medium truncate">
                {lang === 'ur'
                  ? 'ماڈیولز کو محفوظ طریقے سے حذف کریں یا حذف شدہ ماڈیولز دوبارہ بحال کریں'
                  : 'Recoverable module deletion manager with confirmation & instant restore'}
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

        {/* 1. Recoverable Deleted Modules Section */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/90 dark:border-slate-800 shadow-sm p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <RotateCcw size={14} className="text-emerald-600" />
              <span>
                {lang === 'ur'
                  ? `1. حذف شدہ ماڈیولز — بحال کریں (${deletedModules.length})`
                  : `1. Recoverable Deleted Modules (${deletedModules.length})`}
              </span>
            </h2>
          </div>

          {deletedModules.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-3 text-center">
              {lang === 'ur'
                ? 'کوئی ماڈیول حذف شدہ فہرست میں نہیں ہے۔ تمام ماڈیولز فعال ہیں۔'
                : 'No deleted modules. All modules are currently active.'}
            </p>
          ) : (
            <div className="space-y-2">
              {deletedModules.map((dm) => (
                <div
                  key={dm.id}
                  className="p-3 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-black text-slate-900 dark:text-slate-100 truncate">
                      {dm.en} ({dm.ur})
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                      Original Location: {getLocationLabel(dm.currentLocation, allModules, lang)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRestoreModule(dm.id, dm.en)}
                    className="h-8 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black flex items-center gap-1 shrink-0"
                  >
                    <RotateCcw size={12} />
                    <span>{lang === 'ur' ? 'بحال کریں' : 'Restore'}</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 2. Active Modules List with Confirmation */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/90 dark:border-slate-800 shadow-sm p-4 sm:p-5 space-y-3">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {lang === 'ur'
              ? '2. فعال ماڈیولز (منتخب ماڈیول حذف کریں)'
              : '2. Active Modules (Recoverable Deletion with Confirmation)'}
          </h2>

          <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
            {activeModules
              .filter((m) => !PERMANENT_NON_DELETABLE_MODULES.has(m.id))
              .map((m) => {
                const isConfirming = confirmTargetId === m.id;
                return (
                  <div
                    key={m.id}
                    className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-black text-slate-900 dark:text-slate-100 truncate">
                        {m.en}{' '}
                        <span dir="rtl" lang="ur" className="font-urdu text-slate-500 dark:text-slate-400">
                          ({m.ur})
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                        In: {getLocationLabel(m.currentLocation, allModules, lang)}
                      </div>
                    </div>

                    {isConfirming ? (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[10px] font-extrabold text-rose-700 dark:text-rose-400 flex items-center gap-1 mr-1">
                          <AlertTriangle size={12} />
                          <span>Confirm?</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => handleConfirmSoftDelete(m.id, m.en)}
                          className="h-8 px-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-black"
                        >
                          Yes, Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmTargetId(null)}
                          className="h-8 px-2.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 text-[10px] font-black"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmTargetId(m.id)}
                        className="h-8 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-black flex items-center gap-1 self-end sm:self-auto shrink-0"
                      >
                        <Trash2 size={13} />
                        <span>{lang === 'ur' ? 'حذف کریں' : 'Delete'}</span>
                      </button>
                    )}
                  </div>
                );
              })}
          </div>
        </div>
      </div>
    </div>
  );
};
