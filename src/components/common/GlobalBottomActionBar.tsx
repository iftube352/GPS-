import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  MoreHorizontal,
  X,
  ArrowLeft,
  Upload,
  RefreshCw,
} from 'lucide-react';
import { ActiveScreen } from '../../types';
import {
  getAcceptStringForCategory,
  importFileFromPhoneStorage,
} from '../../services/universalFileService';

export type BottomActionVariant =
  | 'primary'
  | 'secondary'
  | 'success'
  | 'danger'
  | 'warning'
  | 'info'
  | 'neutral';

export interface BottomActionItem {
  id: string;
  label: string;
  labelUr?: string;
  icon: React.ReactNode;
  onClick: () => void;
  variant?: BottomActionVariant;
  active?: boolean;
  disabled?: boolean;
  badge?: string | number;
  title?: string;
  /** Place inside the overflow "More" drawer when space is tight */
  overflowOnly?: boolean;
}

interface BottomActionBarDispatchValue {
  setActions: (ownerId: string, actions: BottomActionItem[], signature: string) => void;
  clearActions: (ownerId: string) => void;
}

const BottomActionBarStateContext = createContext<BottomActionItem[]>([]);
const BottomActionBarDispatchContext = createContext<BottomActionBarDispatchValue | null>(null);

function computeActionsSignature(ownerId: string, actions: BottomActionItem[]): string {
  return (
    ownerId +
    '|' +
    actions
      .map(
        (a) =>
          `${a.id}:${a.label}:${a.labelUr || ''}:${a.variant || ''}:${a.active ? 1 : 0}:${
            a.disabled ? 1 : 0
          }:${a.badge ?? ''}:${a.title || ''}:${a.overflowOnly ? 1 : 0}`
      )
      .join(';')
  );
}

export const BottomActionBarProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [ownerActions, setOwnerActions] = useState<{
    ownerId: string;
    signature: string;
    actions: BottomActionItem[];
  }>({ ownerId: '', signature: '', actions: [] });

  const setActions = useCallback(
    (ownerId: string, actions: BottomActionItem[], signature: string) => {
      if (!ownerId) return;
      setOwnerActions((prev) => {
        if (prev.ownerId === ownerId && prev.signature === signature) {
          return prev;
        }
        return { ownerId, signature, actions };
      });
    },
    []
  );

  const clearActions = useCallback((ownerId: string) => {
    if (!ownerId) return;
    setOwnerActions((prev) =>
      prev.ownerId === ownerId ? { ownerId: '', signature: '', actions: [] } : prev
    );
  }, []);

  // Referentially stable forever so calling setActions NEVER re-triggers consumer effects
  const dispatchValue = useMemo(
    () => ({
      setActions,
      clearActions,
    }),
    [setActions, clearActions]
  );

  return (
    <BottomActionBarDispatchContext.Provider value={dispatchValue}>
      <BottomActionBarStateContext.Provider value={ownerActions.actions}>
        {children}
      </BottomActionBarStateContext.Provider>
    </BottomActionBarDispatchContext.Provider>
  );
};

/**
 * Registers a module's action buttons into the Global Bottom Action Bar.
 * Uses a stable dispatch context, metadata signature deduplication, and a ref-backed
 * callback proxy so actions stay live without ever causing re-render loops.
 */
export function useModuleBottomActions(
  ownerId: string,
  actions: BottomActionItem[],
  deps: React.DependencyList = []
): void {
  const dispatch = useContext(BottomActionBarDispatchContext);
  const latestActionsRef = useRef<BottomActionItem[]>(actions);
  latestActionsRef.current = actions;

  const signature = ownerId ? computeActionsSignature(ownerId, actions) : '';

  useEffect(() => {
    if (!dispatch || !ownerId) return;
    const proxied: BottomActionItem[] = latestActionsRef.current.map((item, idx) => ({
      ...item,
      onClick: () => {
        const fresh =
          latestActionsRef.current.find((a) => a.id === item.id) || latestActionsRef.current[idx];
        fresh?.onClick();
      },
    }));
    dispatch.setActions(ownerId, proxied, signature);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, ownerId, signature, ...deps]);

  useEffect(() => {
    if (!dispatch || !ownerId) return;
    return () => {
      dispatch.clearActions(ownerId);
    };
  }, [dispatch, ownerId]);
}

function getVariantClasses(variant: BottomActionVariant = 'neutral', active?: boolean): string {
  const activeRing = active ? 'ring-2 ring-offset-1 ring-amber-400 dark:ring-offset-slate-900 scale-[1.02]' : '';
  switch (variant) {
    case 'primary':
      return `bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-700 ${activeRing}`;
    case 'success':
      return `bg-green-600 hover:bg-green-500 text-white border-green-700 ${activeRing}`;
    case 'danger':
      return `bg-rose-600 hover:bg-rose-500 text-white border-rose-700 ${activeRing}`;
    case 'warning':
      return `bg-amber-500 hover:bg-amber-400 text-slate-950 border-amber-600 ${activeRing}`;
    case 'info':
      return `bg-blue-600 hover:bg-blue-500 text-white border-blue-700 ${activeRing}`;
    case 'secondary':
      return `bg-indigo-600 hover:bg-indigo-500 text-white border-indigo-700 ${activeRing}`;
    case 'neutral':
    default:
      return `bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border-slate-300 dark:border-slate-700 ${activeRing}`;
  }
}

interface GlobalBottomActionBarProps {
  activeScreen: ActiveScreen;
  lang: 'en' | 'ur';
  onGoBack: () => void;
  onNavigate: (screen: ActiveScreen) => void;
}

/**
 * MODULE 03 — GLOBAL BOTTOM ACTION BAR FOR ALL MODULES
 * Docked cleanly at the bottom of module screens so main screen content scrolls independently.
 */
export const GlobalBottomActionBar: React.FC<GlobalBottomActionBarProps> = ({
  activeScreen,
  lang,
  onGoBack,
  onNavigate,
}) => {
  const registeredActions = useContext(BottomActionBarStateContext);
  const [overflowOpen, setOverflowOpen] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<string>('');
  const directUploadInputRef = useRef<HTMLInputElement | null>(null);

  // Close overflow drawer whenever switching screens
  useEffect(() => {
    setOverflowOpen(false);
  }, [activeScreen]);

  const handleDirectPhoneUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    if (picked.length === 0) return;

    let okCount = 0;
    let lastName = '';
    let firstErr = '';
    for (const file of picked) {
      const res = await importFileFromPhoneStorage(file, {
        category: 'all',
        moduleName: `Screen:${activeScreen}`,
      });
      if (res.ok) {
        okCount++;
        lastName = res.savedFileName;
      } else if (!firstErr && res.errorMessage) {
        firstErr = res.errorMessage;
      }
    }

    if (okCount > 0) {
      setUploadNotice(
        lang === 'ur'
          ? `${okCount} فائل (${lastName}) فون سٹوریج سے کامیابی سے اپلوڈ ہو گئی۔`
          : `Uploaded ${okCount} file(s) from Phone Internal Storage${okCount === 1 ? `: ${lastName}` : ''}.`
      );
    } else if (firstErr) {
      setUploadNotice(firstErr);
    }
    setTimeout(() => setUploadNotice(''), 4200);
  };

  // Default universal actions for screens that haven't pushed custom actions
  // (also ensures Back, Upload From Phone Storage, Export/File Manager, and Refresh are always accessible)
  const effectiveActions: BottomActionItem[] = useMemo(() => {
    if (activeScreen === 'home') {
      // On Home Screen, keep registered actions if any
      return registeredActions;
    }

    const baseList: BottomActionItem[] = [...registeredActions];

    // Guarantee Back button is accessible on every submodule
    if (!baseList.some((a) => a.id === 'back')) {
      baseList.unshift({
        id: 'back',
        label: 'Back',
        labelUr: 'واپس',
        icon: <ArrowLeft size={15} />,
        variant: 'neutral',
        onClick: onGoBack,
        title: 'Go Back to Previous Menu',
      });
    }

    // Guarantee universal "Upload From Phone Internal Storage / File Manager" access on every module
    if (!baseList.some((a) => a.id === 'phone_upload' || a.id === 'upload_phone_storage')) {
      baseList.push({
        id: 'phone_upload',
        label: 'Upload File',
        labelUr: 'فائل اپلوڈ',
        icon: <Upload size={15} />,
        variant: 'info',
        onClick: () => directUploadInputRef.current?.click(),
        title: 'Upload PDF, DOCX, TXT, JPG, PNG, XLSX, CSV, TTF from Phone Internal Storage',
        overflowOnly: baseList.length >= 5,
      });
    }

    if (baseList.length === 1) {
      baseList.push(
        {
          id: 'refresh_module',
          label: 'Refresh',
          labelUr: 'تازہ کریں',
          icon: <RefreshCw size={15} />,
          variant: 'neutral',
          onClick: () => window.dispatchEvent(new CustomEvent('gps-module-refresh')),
        }
      );
    }

    return baseList;
  }, [activeScreen, registeredActions, onGoBack, onNavigate]);

  if (effectiveActions.length === 0) return null;

  // Responsive slot budgeting: show up to 5 equal-height buttons in main bar, overflow the rest cleanly
  const MAX_DIRECT_SLOTS = 5;
  const directCandidates = effectiveActions.filter((a) => !a.overflowOnly);
  const explicitOverflow = effectiveActions.filter((a) => a.overflowOnly);

  let visibleActions: BottomActionItem[];
  let overflowActions: BottomActionItem[];

  if (directCandidates.length <= MAX_DIRECT_SLOTS && explicitOverflow.length === 0) {
    visibleActions = directCandidates;
    overflowActions = [];
  } else {
    const directCount = Math.min(directCandidates.length, MAX_DIRECT_SLOTS - 1);
    visibleActions = directCandidates.slice(0, directCount);
    overflowActions = [...directCandidates.slice(directCount), ...explicitOverflow];
  }

  return (
    <div
      data-testid="global-bottom-action-bar"
      data-module-screen={activeScreen}
      className="relative w-full shrink-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 shadow-[0_-4px_16px_rgba(15,23,42,0.08)] transition-colors duration-200"
    >
      <input
        ref={directUploadInputRef}
        type="file"
        multiple
        accept={getAcceptStringForCategory('all')}
        onChange={handleDirectPhoneUpload}
        className="hidden"
        data-testid="global-direct-phone-upload-input"
      />
      {uploadNotice && (
        <div className="px-3 py-1.5 bg-emerald-700 text-white text-[11px] font-extrabold text-center truncate">
          {uploadNotice}
        </div>
      )}
      {/* Overflow More Drawer */}
      {overflowOpen && overflowActions.length > 0 && (
        <div
          data-testid="bottom-action-bar-overflow-menu"
          className="absolute bottom-full left-2 right-2 mb-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl p-2.5 z-50 animate-fade-in"
        >
          <div className="flex items-center justify-between px-1 pb-2 mb-2 border-b border-slate-100 dark:border-slate-800">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {lang === 'ur' ? 'مزید ماڈیول اختیارات' : 'More Module Actions'}
            </span>
            <button
              type="button"
              onClick={() => setOverflowOpen(false)}
              className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-rose-600 hover:text-white text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
              aria-label="Close more actions"
            >
              <X size={14} />
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-60 overflow-y-auto">
            {overflowActions.map((item) => (
              <button
                key={item.id}
                type="button"
                disabled={item.disabled}
                onClick={() => {
                  setOverflowOpen(false);
                  item.onClick();
                }}
                title={item.title || item.label}
                className={`min-h-[44px] px-2.5 py-2 rounded-xl border text-xs font-extrabold flex items-center gap-2 transition-all active:scale-95 disabled:opacity-50 cursor-pointer ${getVariantClasses(
                  item.variant,
                  item.active
                )}`}
              >
                <span className="shrink-0">{item.icon}</span>
                <span
                  className={`truncate ${
                    lang === 'ur' && item.labelUr ? 'font-urdu text-xs' : 'text-[11px]'
                  }`}
                >
                  {lang === 'ur' && item.labelUr ? item.labelUr : item.label}
                </span>
                {item.badge !== undefined && (
                  <span className="ml-auto px-1.5 py-0.5 rounded-full bg-black/20 text-[9px] font-black shrink-0">
                    {item.badge}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main Docked Action Row */}
      <div className="px-2 py-1.5">
        <div
          className="flex items-stretch gap-1.5 overflow-x-auto no-scrollbar"
          role="toolbar"
          aria-label="Module Bottom Action Bar"
        >
          {visibleActions.map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={item.disabled}
              onClick={item.onClick}
              title={item.title || item.label}
              data-testid={`bottom-action-${item.id}`}
              className={`relative flex-1 min-w-[62px] h-[48px] px-1.5 py-1 rounded-xl border flex flex-col items-center justify-center gap-0.5 transition-all duration-150 active:scale-95 disabled:opacity-50 cursor-pointer select-none ${getVariantClasses(
                item.variant,
                item.active
              )}`}
            >
              <span className="shrink-0 flex items-center justify-center">{item.icon}</span>
              <span
                className={`w-full text-center leading-tight truncate px-0.5 ${
                  lang === 'ur' && item.labelUr
                    ? 'font-urdu text-[10px]'
                    : 'text-[9.5px] sm:text-[10.5px] font-extrabold'
                }`}
              >
                {lang === 'ur' && item.labelUr ? item.labelUr : item.label}
              </span>
              {item.badge !== undefined && Number(item.badge) > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[9px] font-black flex items-center justify-center ring-2 ring-white dark:ring-slate-900">
                  {Number(item.badge) > 99 ? '99+' : item.badge}
                </span>
              )}
            </button>
          ))}

          {overflowActions.length > 0 && (
            <button
              type="button"
              onClick={() => setOverflowOpen((o) => !o)}
              title="More Module Actions"
              data-testid="bottom-action-more"
              className={`relative shrink-0 min-w-[56px] h-[48px] px-2 py-1 rounded-xl border flex flex-col items-center justify-center gap-0.5 transition-all active:scale-95 cursor-pointer ${
                overflowOpen
                  ? 'bg-slate-900 text-white border-slate-900 dark:bg-amber-500 dark:text-slate-950'
                  : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border-slate-300 dark:border-slate-700'
              }`}
            >
              <MoreHorizontal size={16} />
              <span className="text-[9.5px] font-extrabold leading-tight">
                {lang === 'ur' ? 'مزید' : 'More'}
              </span>
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-indigo-600 text-white text-[9px] font-black flex items-center justify-center ring-2 ring-white dark:ring-slate-900">
                {overflowActions.length}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
