import React, { useEffect, useMemo, useState } from 'react';
import { ActiveScreen } from '../../../types';
import {
  DEFAULT_DOCUMENT_QUAD,
  DEFAULT_SCAN_ADJUSTMENTS,
  ScanAdjustments,
  ScanFilterPresetId,
  ScanPoint,
  computeImageFingerprint,
  detectDocumentQuadFromRgba,
  loadImageElement,
  renderEnhancedScanDataUrl,
} from '../../../services/scannerImageEngine';
import {
  ScanCategory,
  ScanDocumentItem,
  ScanLibraryService,
} from '../../../services/scanLibraryService';
import { useOverlayBackHandler } from '../../../services/navigationGuardService';
import { readFileAsDataUrl, saveDualDestinationScanFile } from '../../../services/printAndFileService';
import { StorageService } from '../../../services/storage';
import { MyScanCameraView } from './MyScanCameraView';
import { MyScanImageEditorPanel } from './MyScanImageEditorPanel';
import { MyScanBookAndErasePanel } from './MyScanBookAndErasePanel';
import { MyScanOcrTtsPanel } from './MyScanOcrTtsPanel';
import { MyScanPdfAndExportPanel } from './MyScanPdfAndExportPanel';
import { MyScanLibraryPanel } from './MyScanLibraryPanel';
import { MyScanSettingsView } from './MyScanSettingsView';
import {
  MY_SCAN_MODES,
  MyScanCameraMode,
  MyScanPanelView,
  MyScanSettings,
  MyScanWorkingPage,
  loadMyScanSettings,
  saveMyScanSettings,
} from './myScanTypes';
import { DateFormatter } from '../../../utils/dateFormatter';

interface MyScanModuleProps {
  lang: 'en' | 'ur';
  onBack?: () => void;
  onNavigate?: (screen: ActiveScreen) => void;
  onSwitchCameraMode?: (nextMode: 'photo' | 'video' | 'scan' | 'barcode') => void;
}

export const MyScanModule: React.FC<MyScanModuleProps> = ({
  lang,
  onBack,
  onNavigate,
  onSwitchCameraMode,
}) => {
  // Always opens live Camera immediately inside Office Data -> My Scan (NO separate dashboard)
  const [activePanel, setActivePanel] = useState<MyScanPanelView>('camera');
  const [mode, setMode] = useState<MyScanCameraMode>('document');
  const [settings, setSettings] = useState<MyScanSettings>(() => loadMyScanSettings());
  const [pages, setPages] = useState<MyScanWorkingPage[]>([]);
  const [activePageIndex, setActivePageIndex] = useState<number>(0);

  const [docTitle, setDocTitle] = useState<string>(
    `Scan_${DateFormatter.todayFormatted()}`
  );
  const [docFolder, setDocFolder] = useState<string>('Default Folder');
  const [existingDocId, setExistingDocId] = useState<string | undefined>(undefined);
  const [idCardFrontCaptured, setIdCardFrontCaptured] = useState(false);

  const [bookEraseTab, setBookEraseTab] = useState<'book' | 'erase'>('book');
  const [ocrTtsTab, setOcrTtsTab] = useState<'ocr' | 'tts'>('ocr');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [unfinishedPrompt, setUnfinishedPrompt] = useState(() =>
    ScanLibraryService.loadUnfinishedSession()
  );

  // Hardware/Android Back Button closes internal My Scan panels cleanly
  useOverlayBackHandler(
    activePanel !== 'camera',
    () => {
      if (activePanel === 'two_page_order') {
        setActivePanel('settings');
      } else {
        setActivePanel('camera');
      }
    },
    'my_scan_sub_panel'
  );

  const updateSettings = (patch: Partial<MyScanSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveMyScanSettings(next);
      return next;
    });
  };

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 2600);
  };

  // Persist unfinished session safely whenever draft pages change
  useEffect(() => {
    if (pages.length === 0) return;
    ScanLibraryService.saveUnfinishedSession({
      title: docTitle,
      mode,
      folderName: docFolder,
      pages: pages.map((p) => ({
        id: p.id,
        originalDataUrl: p.originalDataUrl,
        processedDataUrl: p.processedDataUrl,
        filterId: p.filterId,
        ocrText: p.ocrText,
        annotationText: p.annotationText,
        fingerprint: p.fingerprint,
        pageNumber: p.pageNumber,
      })),
      savedAt: new Date().toISOString(),
    });
  }, [docFolder, docTitle, mode, pages]);

  const activeCategory: ScanCategory = useMemo(() => {
    const meta = MY_SCAN_MODES.find((m) => m.id === mode);
    return meta?.category || 'document';
  }, [mode]);

  const defaultFilterForMode: ScanFilterPresetId = useMemo(() => {
    if (!settings.enhanceColors) return 'original';
    const meta = MY_SCAN_MODES.find((m) => m.id === mode);
    return meta?.defaultFilter || 'magic_color';
  }, [mode, settings.enhanceColors]);

  const handleExitModule = () => {
    if (onBack) {
      onBack();
    } else if (onNavigate) {
      onNavigate('gallery');
    }
  };

  const handleRestoreUnfinished = () => {
    if (!unfinishedPrompt) return;
    const restored: MyScanWorkingPage[] = unfinishedPrompt.pages.map((p, idx) => ({
      id: p.id || `restored_${idx}_${Date.now()}`,
      originalDataUrl: p.originalDataUrl,
      processedDataUrl: p.processedDataUrl,
      corners: [
        { x: 0.02, y: 0.02 },
        { x: 0.98, y: 0.02 },
        { x: 0.98, y: 0.98 },
        { x: 0.02, y: 0.98 },
      ],
      filterId: (p.filterId as ScanFilterPresetId) || 'magic_color',
      adjustments: DEFAULT_SCAN_ADJUSTMENTS,
      ocrText: p.ocrText,
      annotationText: p.annotationText,
      fingerprint: p.fingerprint || computeImageFingerprint(p.processedDataUrl),
      selected: true,
      pageNumber: p.pageNumber ?? idx + 1,
    }));
    setPages(restored);
    setDocTitle(unfinishedPrompt.title || docTitle);
    setDocFolder(unfinishedPrompt.folderName || 'Default Folder');
    setActivePageIndex(Math.max(0, restored.length - 1));
    setUnfinishedPrompt(null);
    showToast(`Restored ${restored.length} page(s) from unfinished session.`);
  };

  const handleDiscardUnfinished = () => {
    ScanLibraryService.clearUnfinishedSession();
    setUnfinishedPrompt(null);
  };

  const handleOpenPanel = (target: MyScanPanelView) => {
    if ((target === 'editor' || target === 'book_erase') && pages.length === 0) {
      showToast('Capture or import a page first.');
      return;
    }
    setActivePanel(target);
  };

  const handleCaptureFrame = async (
    rawDataUrl: string,
    detectedCorners: ScanPoint[],
    captureMode: MyScanCameraMode,
    isAutoCapture = false,
    uncertainCorners = false
  ) => {
    const fp = computeImageFingerprint(rawDataUrl);
    if (pages.some((p) => p.fingerprint === fp)) {
      if (!isAutoCapture) {
        showToast('Duplicate page skipped to keep batch clean.');
      }
      return;
    }

    const modeMeta = MY_SCAN_MODES.find((m) => m.id === captureMode);
    const preset: ScanFilterPresetId = settings.enhanceColors
      ? modeMeta?.defaultFilter || 'magic_color'
      : 'original';
    const adj: ScanAdjustments = {
      ...DEFAULT_SCAN_ADJUSTMENTS,
      dewarpBookCurve: captureMode === 'book' || captureMode === 'two_page',
      cleanFingerBorders:
        settings.removeFingers || captureMode === 'book' || captureMode === 'two_page',
    };

    const targetAspectRatio =
      captureMode === 'id_card'
        ? { width: 1280, height: 807 }
        : captureMode === 'passport'
        ? { width: 1420, height: 1000 }
        : undefined;

    const processedUrl = await renderEnhancedScanDataUrl(
      rawDataUrl,
      detectedCorners || DEFAULT_DOCUMENT_QUAD,
      preset,
      adj,
      targetAspectRatio
    );

    const newPage: MyScanWorkingPage = {
      id: `pg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      originalDataUrl: rawDataUrl,
      processedDataUrl: processedUrl,
      corners: detectedCorners || DEFAULT_DOCUMENT_QUAD,
      filterId: preset,
      adjustments: adj,
      fingerprint: fp,
      selected: true,
      pageNumber: pages.length + 1,
      targetAspectRatio,
      uncertainCorners,
      sideLabel:
        captureMode === 'id_card'
          ? !idCardFrontCaptured
            ? 'Front'
            : 'Back'
          : captureMode === 'passport'
          ? 'Passport'
          : undefined,
    };

    const nextPages = [...pages, newPage];
    setPages(nextPages);
    setActivePageIndex(nextPages.length - 1);

    // Save captured page to BOTH School Gallery (GalleryModule) and Phone/Office Files when Save to Gallery is ON or Auto-Capturing
    if (settings.saveScansToGallery || isAutoCapture) {
      try {
        StorageService.addGalleryItem({
          id: `scan_gal_${Date.now()}_${nextPages.length}`,
          title: `${docTitle} - Page ${nextPages.length}`,
          category: 'General',
          date: DateFormatter.todayIso(),
          imageUrl: processedUrl,
          mediaType: 'photo',
          description: `Scanned via My Scan (${docFolder})`,
          photographerOrSource: 'My Scan',
          tags: ['my-scan', docFolder],
        });
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('gps-gallery-updated'));
        }
      } catch {
        // ignore storage quota overflow on huge batches
      }

      void saveDualDestinationScanFile({
        fileName: `${docTitle}_Page_${nextPages.length}.jpg`,
        content: processedUrl,
        mimeType: 'image/jpeg',
        subFolder: 'My Scan/Images',
        scanDocId: existingDocId,
        documentType: captureMode,
        pageCount: 1,
        description: `My Scan page ${nextPages.length} (${docFolder})`,
      }).catch(() => {});
    }

    // Keep Camera Scan Library synced automatically during continuous Auto-Capture
    if (isAutoCapture) {
      try {
        const saved = ScanLibraryService.saveItem({
          id: existingDocId,
          title: docTitle,
          category: activeCategory,
          folderName: docFolder,
          tags: ['auto-scan', captureMode],
          pages: nextPages.map((pg) => ({
            id: pg.id,
            dataUrl: pg.processedDataUrl,
            originalDataUrl: pg.originalDataUrl,
            filterId: pg.filterId,
            ocrText: pg.ocrText,
            rotationDeg: pg.adjustments.rotationDeg,
          })),
          thumbnailUrl: nextPages[0].processedDataUrl,
          sizeBytes: nextPages.reduce((sum, pg) => sum + pg.processedDataUrl.length, 0),
          favorite: false,
        });
        if (!existingDocId) {
          setExistingDocId(saved.id);
        }
      } catch {
        // ignore quota errors
      }
      showToast(`Auto-captured Page ${nextPages.length} · Saved to Gallery`);
      return;
    }

    if (captureMode === 'id_card') {
      if (!idCardFrontCaptured) {
        setIdCardFrontCaptured(true);
        showToast('ID Card Front captured! Now capture Back side (or tap preview to crop).');
      } else {
        setIdCardFrontCaptured(false);
        setActivePanel('editor');
      }
    } else if (captureMode === 'book' || captureMode === 'two_page') {
      setBookEraseTab('book');
      setActivePanel('book_erase');
    } else if (captureMode === 'batch') {
      showToast(`Captured Page ${nextPages.length} added to batch.`);
    } else {
      setActivePanel('editor');
    }
  };

  const handleImportFiles = async (fileList: FileList) => {
    const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0) return;

    const added: MyScanWorkingPage[] = [];
    for (const file of files) {
      try {
        const readRes = await readFileAsDataUrl(file);
        const rawUrl = readRes.dataUrl;
        const fp = computeImageFingerprint(rawUrl);
        if (pages.some((p) => p.fingerprint === fp) || added.some((p) => p.fingerprint === fp)) {
          continue;
        }
        let corners = DEFAULT_DOCUMENT_QUAD;
        try {
          const img = await loadImageElement(rawUrl);
          const c = document.createElement('canvas');
          c.width = 160;
          c.height = Math.max(
            90,
            Math.round((160 * (img.naturalHeight || 120)) / (img.naturalWidth || 160))
          );
          const ctx = c.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, c.width, c.height);
            const res = detectDocumentQuadFromRgba(
              ctx.getImageData(0, 0, c.width, c.height).data,
              c.width,
              c.height
            );
            corners = res.corners;
          }
        } catch {
          // keep default quad
        }

        const adj: ScanAdjustments = {
          ...DEFAULT_SCAN_ADJUSTMENTS,
          cleanFingerBorders: settings.removeFingers,
        };

        const processedUrl = await renderEnhancedScanDataUrl(
          rawUrl,
          corners,
          defaultFilterForMode,
          adj
        );

        added.push({
          id: `imp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          originalDataUrl: rawUrl,
          processedDataUrl: processedUrl,
          corners,
          filterId: defaultFilterForMode,
          adjustments: adj,
          fingerprint: fp,
          selected: true,
          pageNumber: pages.length + added.length + 1,
        });
      } catch {
        // skip unreadable file
      }
    }

    if (added.length > 0) {
      const next = [...pages, ...added];
      setPages(next);
      setActivePageIndex(next.length - 1);
      if (added.length === 1 && mode !== 'batch') {
        setActivePanel('editor');
      } else {
        setActivePanel('pdf_export');
      }
    }
  };

  const currentPage = pages[activePageIndex] || pages[0];

  if (activePanel === 'settings' || activePanel === 'two_page_order') {
    return (
      <MyScanSettingsView
        mode={activePanel}
        settings={settings}
        onUpdateSettings={updateSettings}
        onNavigateView={handleOpenPanel}
        onBack={() => setActivePanel('camera')}
      />
    );
  }

  if (activePanel === 'editor' && currentPage) {
    return (
      <MyScanImageEditorPanel
        page={currentPage}
        totalPages={pages.length}
        currentPageIndex={activePageIndex}
        onSelectPageIndex={setActivePageIndex}
        onApplyToCurrent={(updatedUrl, corners, filterId, adjustments) => {
          setPages((prev) =>
            prev.map((p) =>
              p.id === currentPage.id
                ? { ...p, processedDataUrl: updatedUrl, corners, filterId, adjustments }
                : p
            )
          );
          setActivePanel('pdf_export');
        }}
        onApplyFilterToAllPages={async (filterId, adjustments) => {
          const updatedAll = await Promise.all(
            pages.map(async (pg) => {
              const url = await renderEnhancedScanDataUrl(
                pg.originalDataUrl,
                pg.corners,
                filterId,
                adjustments,
                pg.targetAspectRatio
              );
              return { ...pg, processedDataUrl: url, filterId, adjustments };
            })
          );
          setPages(updatedAll);
          showToast(`Applied ${filterId} filter to all ${updatedAll.length} pages.`);
        }}
        onCancelToCamera={() => setActivePanel('camera')}
      />
    );
  }

  if (activePanel === 'book_erase' && currentPage) {
    return (
      <MyScanBookAndErasePanel
        initialTab={bookEraseTab}
        initialOrderDirection={settings.twoPageOrder === 'right_first' ? 'rtl' : 'ltr'}
        page={currentPage}
        onReplaceWithSplitPages={(pageId, splitPages) => {
          setPages((prev) => {
            const idx = prev.findIndex((p) => p.id === pageId);
            if (idx < 0) return [...prev, ...splitPages];
            return [...prev.slice(0, idx), ...splitPages, ...prev.slice(idx + 1)];
          });
          setActivePanel('pdf_export');
        }}
        onApplyCleanedImage={(pageId, newDataUrl, asSeparateCopy) => {
          if (asSeparateCopy) {
            const copyPage: MyScanWorkingPage = {
              ...currentPage,
              id: `clean_copy_${Date.now()}`,
              processedDataUrl: newDataUrl,
              fingerprint: computeImageFingerprint(newDataUrl),
              sideLabel: 'Cleaned Copy',
              selected: true,
            };
            setPages((prev) => [...prev, copyPage]);
          } else {
            setPages((prev) =>
              prev.map((p) =>
                p.id === pageId ? { ...p, processedDataUrl: newDataUrl } : p
              )
            );
          }
          setActivePanel('pdf_export');
        }}
        onBackToCamera={() => setActivePanel('camera')}
      />
    );
  }

  if (activePanel === 'ocr_tts') {
    return (
      <MyScanOcrTtsPanel
        initialTab={ocrTtsTab}
        pages={pages}
        activePageIndex={activePageIndex}
        onSelectPageIndex={setActivePageIndex}
        onUpdatePageOcrText={(pageId, ocrText) => {
          setPages((prev) =>
            prev.map((p) => (p.id === pageId ? { ...p, ocrText } : p))
          );
        }}
        onBackToCamera={() => setActivePanel('camera')}
      />
    );
  }

  if (activePanel === 'pdf_export') {
    return (
      <MyScanPdfAndExportPanel
        pages={pages}
        defaultTitle={docTitle}
        defaultFolder={docFolder}
        defaultCategory={activeCategory}
        existingDocId={existingDocId}
        onUpdatePages={setPages}
        onOpenPageInEditor={(idx) => {
          setActivePageIndex(idx);
          setActivePanel('editor');
        }}
        onSaveComplete={(savedId) => {
          setExistingDocId(savedId);
        }}
        onOpenOfficeFiles={onNavigate ? () => onNavigate('other_files') : undefined}
        onBackToCamera={() => setActivePanel('camera')}
      />
    );
  }

  if (activePanel === 'library') {
    return (
      <MyScanLibraryPanel
        onOpenDocumentInStudio={(doc: ScanDocumentItem, targetPanel) => {
          const loadedPages: MyScanWorkingPage[] = doc.pages.map((p, idx) => ({
            id: p.id,
            originalDataUrl: p.originalDataUrl || p.dataUrl,
            processedDataUrl: p.dataUrl,
            corners: [
              { x: 0.02, y: 0.02 },
              { x: 0.98, y: 0.02 },
              { x: 0.98, y: 0.98 },
              { x: 0.02, y: 0.98 },
            ],
            filterId: (p.filterId as ScanFilterPresetId) || 'magic_color',
            adjustments: {
              ...DEFAULT_SCAN_ADJUSTMENTS,
              rotationDeg: p.rotationDeg || 0,
            },
            ocrText: p.ocrText || doc.ocrText,
            fingerprint: computeImageFingerprint(p.dataUrl),
            selected: true,
            pageNumber: idx + 1,
          }));
          setPages(loadedPages);
          setActivePageIndex(0);
          setDocTitle(doc.title);
          setDocFolder(doc.folderName);
          setExistingDocId(doc.id);
          setActivePanel(targetPanel);
        }}
        onBackToCamera={() => setActivePanel('camera')}
      />
    );
  }

  return (
    <div className="relative w-full h-full flex-1 flex flex-col">
      {toastMsg && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-black/85 text-white text-xs font-semibold shadow-2xl pointer-events-none">
          {toastMsg}
        </div>
      )}
      <MyScanCameraView
        lang={lang}
        mode={mode}
        idCardSide={idCardFrontCaptured ? 'back' : 'front'}
        onChangeMode={setMode}
        settings={settings}
        onUpdateSettings={updateSettings}
        activeFolder={docFolder}
        onChangeFolder={setDocFolder}
        pageCount={pages.length}
        lastThumbnailUrl={pages[pages.length - 1]?.processedDataUrl}
        hasUnfinishedSession={Boolean(unfinishedPrompt && pages.length === 0)}
        unfinishedPageCount={unfinishedPrompt?.pages.length || 0}
        onRestoreUnfinished={handleRestoreUnfinished}
        onDiscardUnfinished={handleDiscardUnfinished}
        onCaptureFrame={(raw, corners, m, isAuto, uncertain) =>
          void handleCaptureFrame(raw, corners, m, isAuto, uncertain)
        }
        onImportFiles={(fl) => void handleImportFiles(fl)}
        onOpenPanel={handleOpenPanel}
        onOpenOcrTtsDirect={(tab) => {
          setOcrTtsTab(tab);
          setActivePanel('ocr_tts');
        }}
        onExitModule={handleExitModule}
        onSwitchCameraMode={onSwitchCameraMode}
      />
    </div>
  );
};
