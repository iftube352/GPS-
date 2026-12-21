import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  Edit3,
  Eye,
  FileType,
  FolderOpen,
  Languages,
  Loader2,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { Language } from '../../types';
import {
  DEFAULT_LOCAL_ENGLISH_STACK,
  DEFAULT_LOCAL_PASHTO_STACK,
  DEFAULT_LOCAL_URDU_STACK,
  FontLoader,
  FontManager,
  FontRegistry,
  RegisteredFont,
} from '../../services/fontManager';
import { CustomFontService } from '../../services/customFontService';

interface ImportLogItem {
  id: string;
  fileName: string;
  ok: boolean;
  message: string;
  time: string;
}

export interface MyFontsLibraryProps {
  fonts: RegisteredFont[];
  selectedFontId: string | null;
  lang: Language;
  onSelectFont: (font: RegisteredFont) => void;
  onQuickApplyGlobal: (slot: 'defaultApp' | 'urdu' | 'pashto' | 'arabic' | 'english', font: RegisteredFont) => void;
  onApplyEverywhere?: (font: RegisteredFont) => void;
  onRestoreDefaults?: () => void;
  onFontsMutated: () => void;
  onToast: (msg: string) => void;
}

export const MyFontsLibrary: React.FC<MyFontsLibraryProps> = ({
  fonts,
  selectedFontId,
  lang,
  onSelectFont,
  onQuickApplyGlobal,
  onApplyEverywhere,
  onRestoreDefaults,
  onFontsMutated,
  onToast,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<
    'all' | 'urdu' | 'pashto' | 'arabic' | 'english' | 'ttf' | 'otf' | 'woff' | 'my_fonts' | 'imported'
  >('all');
  const [sortBy, setSortBy] = useState<'alpha_asc' | 'alpha_desc' | 'urdu_first' | 'size_desc'>(
    'alpha_asc'
  );
  const [importing, setImporting] = useState(false);
  const [rescanning, setRescanning] = useState(false);
  const [importLogs, setImportLogs] = useState<ImportLogItem[]>([]);
  const [loadedMap, setLoadedMap] = useState<Record<string, 'loading' | 'loaded' | 'ready'>>({});
  const [deleteTarget, setDeleteTarget] = useState<{
    font: RegisteredFont;
    usedIn: string[];
  } | null>(null);
  const [renameTarget, setRenameTarget] = useState<RegisteredFont | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync loaded status from FontRegistry
  useEffect(() => {
    const next: Record<string, 'loading' | 'loaded' | 'ready'> = {};
    for (const f of fonts) {
      if (f.source === 'my_fonts_folder') {
        next[f.id] = FontRegistry.isFontLoaded(f.id) ? 'loaded' : 'ready';
      } else {
        next[f.id] = 'loaded';
      }
    }
    setLoadedMap(next);
  }, [fonts]);

  const filteredFonts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = fonts.filter((f) => {
      if (typeFilter === 'urdu' && !f.supportsUrdu) return false;
      if (typeFilter === 'pashto' && !f.supportsPashto && !f.supportsUrdu) return false;
      if (typeFilter === 'arabic' && !f.supportsArabic && !f.supportsUrdu) return false;
      if (typeFilter === 'english' && f.supportsUrdu) return false;
      if (typeFilter === 'ttf' && f.format !== 'ttf') return false;
      if (typeFilter === 'otf' && f.format !== 'otf') return false;
      if (typeFilter === 'woff' && f.format !== 'woff' && f.format !== 'woff2') return false;
      if (typeFilter === 'my_fonts' && f.source !== 'my_fonts_folder') return false;
      if (typeFilter === 'imported' && f.source !== 'user_uploaded') return false;
      if (q) {
        const hay = `${f.displayName} ${f.originalFileName} ${f.format} ${f.relativePath}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === 'alpha_desc') return b.displayName.localeCompare(a.displayName);
      if (sortBy === 'urdu_first') {
        if (a.supportsUrdu !== b.supportsUrdu) return a.supportsUrdu ? -1 : 1;
        return a.displayName.localeCompare(b.displayName);
      }
      if (sortBy === 'size_desc') return b.sizeBytes - a.sizeBytes;
      return a.displayName.localeCompare(b.displayName);
    });
    return sorted;
  }, [fonts, searchQuery, typeFilter, sortBy]);

  const handleLoadFontPreview = async (font: RegisteredFont) => {
    if (font.source === 'my_fonts_folder' && !FontRegistry.isFontLoaded(font.id)) {
      setLoadedMap((prev) => ({ ...prev, [font.id]: 'loading' }));
      const ok = await FontLoader.ensureProjectFontLoaded(font);
      setLoadedMap((prev) => ({ ...prev, [font.id]: ok ? 'loaded' : 'ready' }));
    }
    onSelectFont(font);
  };

  const handleRescanMyFonts = async () => {
    setRescanning(true);
    try {
      await FontRegistry.refreshFromServerIfAvailable(true);
      onFontsMutated();
      onToast(`My Fonts folder refreshed (${FontRegistry.getProjectFonts().length} valid fonts).`);
    } finally {
      setRescanning(false);
    }
  };

  const handlePickNativeOrWebFont = async () => {
    if (CustomFontService.hasNativeAndroidFontPicker()) {
      setImporting(true);
      try {
        const res = await CustomFontService.pickFontFromNativeAndroid();
        if (res.status !== 'cancelled') {
          setImportLogs((prev) => [
            {
              id: `${Date.now()}`,
              fileName: res.font?.originalFileName || 'Android Font File',
              ok: res.ok,
              message: lang === 'ur' ? res.messageUr : res.messageEn,
              time: new Date().toLocaleTimeString(),
            },
            ...prev.slice(0, 14),
          ]);
          onToast(lang === 'ur' ? res.messageUr : res.messageEn);
          if (res.ok) onFontsMutated();
        }
      } finally {
        setImporting(false);
      }
      return;
    }
    fileInputRef.current?.click();
  };

  const handleWebFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    setImporting(true);
    let okCount = 0;
    let failCount = 0;
    const newLogs: ImportLogItem[] = [];

    // Check against existing project + imported filenames to prevent duplicates
    const existingNames = new Set(fonts.map((f) => f.originalFileName.toLowerCase()));

    for (const file of files) {
      if (existingNames.has(file.name.toLowerCase())) {
        failCount++;
        newLogs.push({
          id: `${Date.now()}_${file.name}`,
          fileName: file.name,
          ok: false,
          message: `Duplicate font skipped: "${file.name}" is already in My Fonts.`,
          time: new Date().toLocaleTimeString(),
        });
        continue;
      }

      const res = await CustomFontService.importFontFile(file);
      if (res.ok) {
        okCount++;
        existingNames.add(file.name.toLowerCase());
      } else {
        failCount++;
      }
      newLogs.push({
        id: `${Date.now()}_${file.name}`,
        fileName: file.name,
        ok: res.ok,
        message: lang === 'ur' ? res.messageUr : res.messageEn,
        time: new Date().toLocaleTimeString(),
      });
    }

    setImportLogs((prev) => [...newLogs, ...prev].slice(0, 20));
    setImporting(false);
    if (okCount > 0) {
      onFontsMutated();
    }
    onToast(
      `Font import complete: ${okCount} installed${failCount > 0 ? `, ${failCount} failed/skipped` : ''}.`
    );
  };

  const requestDeleteImportedFont = (font: RegisteredFont) => {
    const usedIn = FontManager.getFontUsageLocations(font.id);
    setDeleteTarget({ font, usedIn });
  };

  const confirmDeleteImportedFont = async () => {
    if (!deleteTarget) return;
    const ok = await CustomFontService.removeImportedFont(deleteTarget.font.id);
    const name = deleteTarget.font.displayName;
    setDeleteTarget(null);
    if (ok) {
      onFontsMutated();
      onToast(`Removed imported font "${name}" safely.`);
    }
  };

  const openRenameModal = (font: RegisteredFont) => {
    setRenameTarget(font);
    setRenameValue(font.displayName);
  };

  const confirmRenameFont = () => {
    if (!renameTarget) return;
    const trimmed = renameValue.trim();
    if (!trimmed) return;
    const ok = CustomFontService.renameFont(renameTarget.id, trimmed);
    setRenameTarget(null);
    if (ok) {
      onFontsMutated();
      onToast(`Renamed font to "${trimmed}".`);
    }
  };

  const myFontsCount = fonts.filter((f) => f.source === 'my_fonts_folder').length;
  const urduCount = fonts.filter((f) => f.supportsUrdu).length;
  const pashtoCount = fonts.filter((f) => f.supportsPashto || f.supportsUrdu).length;
  const arabicCount = fonts.filter((f) => f.supportsArabic || f.supportsUrdu).length;
  const englishCount = fonts.length - urduCount;
  const importedCount = fonts.filter((f) => f.source === 'user_uploaded').length;
  const skippedFiles = FontRegistry.getSkippedFiles();

  return (
    <div className="space-y-4">
      {/* Hidden Multi-File Font Input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2"
        onChange={handleWebFilesSelected}
        className="hidden"
      />

      {/* Font Installation & Upload Panel */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-3.5 space-y-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
              <Upload size={16} className="text-emerald-600" />
              <span>Font Installation &amp; My Fonts Sync</span>
            </h3>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Import additional TTF, OTF, WOFF, or WOFF2 font files with binary validation and duplicate protection.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePickNativeOrWebFont}
              disabled={importing}
              data-testid="font-manager-install-btn"
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-black flex items-center gap-1.5 shadow-xs"
            >
              {importing ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
              <span>{importing ? 'Importing...' : 'Add / Upload Font'}</span>
            </button>
            <button
              type="button"
              onClick={handleRescanMyFonts}
              disabled={rescanning}
              className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-black flex items-center gap-1.5"
            >
              <RefreshCw size={13} className={rescanning ? 'animate-spin' : ''} />
              <span>Rescan My Fonts</span>
            </button>
            {onRestoreDefaults && (
              <button
                type="button"
                onClick={onRestoreDefaults}
                data-testid="font-library-restore-defaults-btn"
                className="px-3 py-2 rounded-xl bg-amber-100 dark:bg-amber-950/50 hover:bg-amber-200 text-amber-900 dark:text-amber-200 text-xs font-black flex items-center gap-1.5"
              >
                <RotateCcw size={13} />
                <span>Restore Default Fonts</span>
              </button>
            )}
          </div>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-2.5">
            <div className="text-[10px] font-bold uppercase text-slate-500">My Fonts Folder</div>
            <div className="text-base font-black text-slate-900 dark:text-white">{myFontsCount}</div>
          </div>
          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 p-2.5">
            <div className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
              Urdu / RTL Fonts
            </div>
            <div className="text-base font-black text-emerald-800 dark:text-emerald-200">
              {urduCount}
            </div>
          </div>
          <div className="rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/50 p-2.5">
            <div className="text-[10px] font-bold uppercase text-sky-700 dark:text-sky-300">
              English / Display
            </div>
            <div className="text-base font-black text-sky-800 dark:text-sky-200">
              {englishCount}
            </div>
          </div>
          <div className="rounded-xl bg-violet-50 dark:bg-violet-950/30 border border-violet-200 dark:border-violet-800/50 p-2.5">
            <div className="text-[10px] font-bold uppercase text-violet-700 dark:text-violet-300">
              User Imported
            </div>
            <div className="text-base font-black text-violet-800 dark:text-violet-200">
              {importedCount}
            </div>
          </div>
        </div>

        {/* Import Activity Log */}
        {importLogs.length > 0 && (
          <div className="space-y-1.5 pt-1">
            <div className="text-[10px] font-black uppercase tracking-wider text-slate-500">
              Recent Import Results
            </div>
            <div className="max-h-32 overflow-y-auto space-y-1">
              {importLogs.map((log) => (
                <div
                  key={log.id}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center justify-between gap-2 ${
                    log.ok
                      ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                      : 'bg-rose-50 text-rose-900 border border-rose-200'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    {log.ok ? (
                      <CheckCircle2 size={13} className="text-emerald-600 shrink-0" />
                    ) : (
                      <XCircle size={13} className="text-rose-600 shrink-0" />
                    )}
                    <span className="truncate">
                      <strong>{log.fileName}:</strong> {log.message}
                    </span>
                  </div>
                  <span className="text-[10px] opacity-70 shrink-0">{log.time}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {skippedFiles.length > 0 && (
          <div className="text-[10px] font-semibold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 rounded-xl px-2.5 py-1.5">
            Ignored non-font file(s) in My Fonts:{' '}
            {skippedFiles.map((s) => `${s.relativePath} (${s.reason})`).join(', ')}
          </div>
        )}
      </div>

      {/* Search, Filter & Sort Controls */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-3 space-y-2.5 shadow-xs">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search fonts by name or filename..."
              data-testid="font-library-search-input"
              className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-white"
            />
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <ArrowUpDown size={13} className="text-slate-500" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-black text-slate-800 dark:text-slate-100"
            >
              <option value="alpha_asc">Sort: A → Z</option>
              <option value="alpha_desc">Sort: Z → A</option>
              <option value="urdu_first">Sort: Urdu First</option>
              <option value="size_desc">Sort: Largest File</option>
            </select>
          </div>
        </div>

        {/* Filter Chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: `All (${fonts.length})` },
              { id: 'urdu', label: `Urdu / RTL (${urduCount})` },
              { id: 'pashto', label: `Pashto / RTL (${pashtoCount})` },
              { id: 'arabic', label: `Arabic / RTL (${arabicCount})` },
              { id: 'english', label: `English / Latin (${englishCount})` },
              { id: 'ttf', label: 'TTF' },
              { id: 'otf', label: 'OTF' },
              { id: 'woff', label: 'WOFF / WOFF2' },
              { id: 'my_fonts', label: `My Fonts (${myFontsCount})` },
              { id: 'imported', label: `Imported (${importedCount})` },
            ] as const
          ).map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setTypeFilter(chip.id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition-all ${
                typeFilter === chip.id
                  ? 'bg-slate-900 dark:bg-emerald-600 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      {/* Font Library Grid */}
      {filteredFonts.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs font-bold text-slate-500">
          No matching fonts found. Try clearing your search or filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3" data-testid="my-fonts-library-grid">
          {filteredFonts.map((font) => {
            const isSelected = selectedFontId === font.id;
            const loadStatus = loadedMap[font.id] || 'ready';
            const sizeLabel =
              font.sizeBytes >= 1024 * 1024
                ? `${(font.sizeBytes / (1024 * 1024)).toFixed(2)} MB`
                : `${Math.max(1, Math.round(font.sizeBytes / 1024))} KB`;

            const usedInLocations = FontManager.getFontUsageLocations(font.id);
            const isAppliedAnywhere = usedInLocations.length > 0;

            return (
              <div
                key={font.id}
                onClick={() => void handleLoadFontPreview(font)}
                className={`rounded-2xl border p-3.5 transition-all cursor-pointer space-y-2.5 ${
                  isSelected
                    ? 'border-emerald-600 bg-emerald-50/40 dark:bg-emerald-950/20 ring-2 ring-emerald-500/30 shadow-sm'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-emerald-400 shadow-xs'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <FileType size={14} className="text-emerald-600 shrink-0" />
                      <h4 className="text-xs font-black text-slate-900 dark:text-white truncate">
                        {font.displayName}
                      </h4>
                      {isAppliedAnywhere && (
                        <span
                          className="text-[9px] font-black px-1.5 py-0.5 rounded bg-emerald-600 text-white"
                          title={`Applied in: ${usedInLocations.join(', ')}`}
                        >
                          Applied ({usedInLocations.length})
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      File: {font.originalFileName} • Family: {font.cssFamily} • {sizeLabel}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0 flex-wrap justify-end">
                    <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      .{font.format}
                    </span>
                    <span
                      className={`text-[9px] font-black px-1.5 py-0.5 rounded ${
                        font.supportsUrdu
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-sky-100 text-sky-800'
                      }`}
                    >
                      {font.supportsUrdu ? 'Urdu + Pashto RTL' : 'English'}
                    </span>
                    <span
                      className={`text-[9px] font-black px-1.5 py-0.5 rounded ${
                        font.source === 'my_fonts_folder'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-violet-100 text-violet-800'
                      }`}
                    >
                      {font.source === 'my_fonts_folder' ? 'My Fonts' : 'Imported'}
                    </span>
                  </div>
                </div>

                {/* Live Rendered Sample (English / Urdu / Pashto) */}
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-100 dark:border-slate-700/70 px-3 py-2 space-y-1">
                  {font.supportsUrdu ? (
                    <>
                      <div
                        dir="rtl"
                        lang="ur"
                        style={{
                          fontFamily: `"${font.cssFamily}", ${DEFAULT_LOCAL_URDU_STACK}`,
                          lineHeight: font.isNastaleeq ? 2.15 : 1.85,
                          letterSpacing: '0px',
                        }}
                        className="text-sm font-bold text-slate-900 dark:text-white truncate"
                      >
                        گورنمنٹ پرائمری سکول چمبئی کوہاٹ — 1234
                      </div>
                      <div
                        dir="rtl"
                        lang="ps"
                        style={{
                          fontFamily: `"${font.cssFamily}", ${DEFAULT_LOCAL_PASHTO_STACK}`,
                          lineHeight: 1.9,
                          letterSpacing: '0px',
                        }}
                        className="text-xs font-bold text-purple-800 dark:text-purple-300 truncate"
                      >
                        د چمبۍ دولتي لومړنی ښوونځی کوهاټ
                      </div>
                    </>
                  ) : (
                    <div
                      dir="ltr"
                      style={{
                        fontFamily: `"${font.cssFamily}", ${DEFAULT_LOCAL_ENGLISH_STACK}`,
                      }}
                      className="text-sm font-bold text-slate-900 dark:text-white truncate"
                    >
                      Government Primary School Chambai Kohat — 0123456789
                    </div>
                  )}
                </div>

                {/* Applied locations pill list if currently applied */}
                {isAppliedAnywhere && (
                  <div className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/50 rounded-lg px-2 py-1 truncate">
                    Active in: {usedInLocations.slice(0, 3).join(' • ')}
                    {usedInLocations.length > 3 ? ` +${usedInLocations.length - 3} more` : ''}
                  </div>
                )}

                {/* Status & Action Row */}
                <div
                  className="flex items-center justify-between gap-2 pt-0.5"
                  onClick={(e) => e.stopPropagation()}
                >
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-500">
                    {loadStatus === 'loading' ? (
                      <>
                        <Loader2 size={11} className="animate-spin text-amber-600" />
                        <span>Loading...</span>
                      </>
                    ) : loadStatus === 'loaded' ? (
                      <>
                        <CheckCircle2 size={11} className="text-emerald-600" />
                        <span className="text-emerald-700 dark:text-emerald-400">Loaded</span>
                      </>
                    ) : (
                      <>
                        <FolderOpen size={11} className="text-slate-400" />
                        <span>Registered</span>
                      </>
                    )}
                  </span>

                  <div className="flex items-center gap-1 flex-wrap justify-end">
                    <button
                      type="button"
                      onClick={() => void handleLoadFontPreview(font)}
                      className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-[10px] font-black flex items-center gap-1"
                      title="Preview Font"
                    >
                      <Eye size={11} />
                      <span>Preview</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openRenameModal(font)}
                      className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10px] font-black flex items-center gap-0.5"
                      title="Rename Font"
                    >
                      <Edit3 size={10} />
                      <span>Rename</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onQuickApplyGlobal('defaultApp', font)}
                      className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[10px] font-black"
                      title="Set as Default Application Font"
                    >
                      Default
                    </button>
                    <button
                      type="button"
                      onClick={() => onQuickApplyGlobal('english', font)}
                      className="px-2 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[10px] font-black"
                      title="Apply as Global English Font"
                    >
                      English
                    </button>
                    <button
                      type="button"
                      onClick={() => onQuickApplyGlobal('urdu', font)}
                      className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black flex items-center gap-0.5"
                      title="Apply as Global Urdu Font"
                    >
                      <Languages size={10} />
                      <span>Urdu</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onQuickApplyGlobal('pashto', font)}
                      className="px-2 py-1 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-[10px] font-black"
                      title="Apply as Global Pashto Font"
                    >
                      Pashto
                    </button>
                    <button
                      type="button"
                      onClick={() => onQuickApplyGlobal('arabic', font)}
                      className="px-2 py-1 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-[10px] font-black"
                      title="Apply as Global Arabic Font"
                    >
                      Arabic
                    </button>
                    {onApplyEverywhere && (
                      <button
                        type="button"
                        onClick={() => onApplyEverywhere(font)}
                        className="px-2 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10px] font-black"
                        title="Apply this single font to ALL font locations across the entire app"
                      >
                        All Locations
                      </button>
                    )}
                    {font.source === 'user_uploaded' && (
                      <button
                        type="button"
                        onClick={() => requestDeleteImportedFont(font)}
                        className="p-1 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-700"
                        title="Remove imported font"
                      >
                        <Trash2 size={12} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Rename Font Modal */}
      {renameTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-5 border-2 border-emerald-500 shadow-2xl space-y-3.5">
            <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
              <Edit3 size={18} className="shrink-0" />
              <h4 className="text-sm font-black">Rename Font Display Name</h4>
            </div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Original File: <strong>{renameTarget.originalFileName}</strong>
            </p>
            <input
              type="text"
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              placeholder="Enter custom font name..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-black text-slate-900 dark:text-white"
              autoFocus
            />
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-black"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmRenameFont}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black"
              >
                Save Name
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Safe Delete Confirmation Modal for Imported Fonts */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-5 border-2 border-rose-500 shadow-2xl space-y-3.5">
            <div className="flex items-center gap-2.5 text-rose-700 dark:text-rose-400">
              <AlertTriangle size={22} className="shrink-0" />
              <h4 className="text-sm font-black">
                Remove Imported Font &ldquo;{deleteTarget.font.displayName}&rdquo;?
              </h4>
            </div>
            {deleteTarget.usedIn.length > 0 ? (
              <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 rounded-xl p-3 space-y-1">
                <div className="text-xs font-black text-amber-900 dark:text-amber-200">
                  This font is currently active in:
                </div>
                <ul className="text-[11px] font-bold text-amber-800 dark:text-amber-300 list-disc pl-4 space-y-0.5">
                  {deleteTarget.usedIn.map((loc) => (
                    <li key={loc}>{loc}</li>
                  ))}
                </ul>
                <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-300 pt-1">
                  Removing it will automatically revert those slots to default fonts.
                </p>
              </div>
            ) : (
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                This will remove the imported font file from app storage. Your built-in My Fonts folder files will not be affected.
              </p>
            )}
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-black"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmDeleteImportedFont()}
                className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black"
              >
                {deleteTarget.usedIn.length > 0 ? 'Confirm & Remove' : 'Remove Font'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
