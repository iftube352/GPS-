import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Minus,
  Plus,
  RotateCw,
  Stamp,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  PlacedDocSigStamp,
  StickerVaultFile,
  StickerVaultService,
} from '../../services/stickerVaultService';
import { useOverlayBackHandler } from '../../services/navigationGuardService';

interface SignatureStampLongPressZoneProps {
  docKey: string;
  label?: string;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
  onOverlaysChanged?: (items: PlacedDocSigStamp[]) => void;
}

const LONG_PRESS_DURATION_MS = 5000;

export const SignatureStampLongPressZone: React.FC<SignatureStampLongPressZoneProps> = ({
  docKey,
  label = 'Head Teacher Stamp & Signature',
  className = '',
  style,
  children,
  onOverlaysChanged,
}) => {
  const [overlays, setOverlays] = useState<PlacedDocSigStamp[]>(() =>
    StickerVaultService.getPlacedOverlays(docKey)
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showPicker, setShowPicker] = useState(false);
  const [assets, setAssets] = useState<StickerVaultFile[]>(() =>
    StickerVaultService.getSignatureAndStampAssets()
  );

  // 5-second hold progress state (0..1)
  const [holdProgress, setHoldProgress] = useState<number>(0);
  const [isHolding, setIsHolding] = useState(false);
  const holdStartRef = useRef<number>(0);
  const holdStartPtRef = useRef<{ x: number; y: number } | null>(null);
  const holdRafRef = useRef<number>(0);
  const holdPointerIdRef = useRef<number | null>(null);

  // Single-finger drag state
  const dragStateRef = useRef<{
    id: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  // Two-finger pinch resize state
  const pinchStateRef = useRef<{
    id: string;
    startDist: number;
    origWidth: number;
  } | null>(null);

  const uploadInputRef = useRef<HTMLInputElement>(null);

  useOverlayBackHandler(showPicker, () => setShowPicker(false), `sig_picker_${docKey}`);

  const syncFromStore = useCallback(() => {
    const next = StickerVaultService.getPlacedOverlays(docKey);
    setOverlays(next);
    onOverlaysChanged?.(next);
  }, [docKey, onOverlaysChanged]);

  useEffect(() => {
    syncFromStore();
    setAssets(StickerVaultService.getSignatureAndStampAssets());
    const onOverlayEv = (ev: Event) => {
      const detail = (ev as CustomEvent<{ docKey?: string }>).detail;
      if (!detail?.docKey || detail.docKey === docKey) {
        syncFromStore();
      }
    };
    const onVaultEv = () => {
      setAssets(StickerVaultService.getSignatureAndStampAssets());
    };
    window.addEventListener('gps-sig-overlays-updated', onOverlayEv);
    window.addEventListener('gps-sticker-vault-updated', onVaultEv);
    return () => {
      window.removeEventListener('gps-sig-overlays-updated', onOverlayEv);
      window.removeEventListener('gps-sticker-vault-updated', onVaultEv);
    };
  }, [docKey, syncFromStore]);

  const cancelHold = useCallback(() => {
    if (holdRafRef.current) {
      cancelAnimationFrame(holdRafRef.current);
      holdRafRef.current = 0;
    }
    holdPointerIdRef.current = null;
    holdStartPtRef.current = null;
    setIsHolding(false);
    setHoldProgress(0);
  }, []);

  useEffect(() => {
    return () => {
      if (holdRafRef.current) cancelAnimationFrame(holdRafRef.current);
    };
  }, []);

  const openPicker = useCallback(() => {
    setAssets(StickerVaultService.getSignatureAndStampAssets());
    setShowPicker(true);
  }, []);

  const handleZonePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
    // If touching an already-placed overlay item or toolbar, don't start hold unless empty space
    const targetEl = e.target as HTMLElement;
    if (targetEl.closest('[data-sig-overlay-control="true"]')) return;

    cancelHold();
    holdPointerIdRef.current = e.pointerId;
    holdStartRef.current = performance.now();
    holdStartPtRef.current = { x: e.clientX, y: e.clientY };
    setIsHolding(true);
    setHoldProgress(0);

    const tick = () => {
      const elapsed = performance.now() - holdStartRef.current;
      const pct = Math.min(1, elapsed / LONG_PRESS_DURATION_MS);
      setHoldProgress(pct);
      if (pct >= 1) {
        cancelHold();
        openPicker();
        return;
      }
      holdRafRef.current = requestAnimationFrame(tick);
    };
    holdRafRef.current = requestAnimationFrame(tick);
  };

  const handleZonePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    // Handle active single-finger drag
    if (dragStateRef.current) {
      const ds = dragStateRef.current;
      const dx = e.clientX - ds.startClientX;
      const dy = e.clientY - ds.startClientY;
      StickerVaultService.updatePlacedOverlay(docKey, ds.id, {
        xPx: Math.round(ds.origX + dx),
        yPx: Math.round(ds.origY + dy),
      });
      return;
    }

    if (!isHolding || holdPointerIdRef.current !== e.pointerId || !holdStartPtRef.current) {
      return;
    }
    const dist = Math.hypot(
      e.clientX - holdStartPtRef.current.x,
      e.clientY - holdStartPtRef.current.y
    );
    if (dist > 18) {
      cancelHold();
    }
  };

  const handleZonePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStateRef.current) {
      dragStateRef.current = null;
    }
    if (holdPointerIdRef.current === e.pointerId) {
      cancelHold();
    }
  };

  // Two-finger Pinch-to-Resize on touch devices (supports pinching directly on overlay or anywhere in zone while selected)
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      cancelHold();
      dragStateRef.current = null;
      const activeId = selectedId || overlays[overlays.length - 1]?.id;
      if (!activeId) return;
      const item = overlays.find((o) => o.id === activeId);
      if (!item) return;
      setSelectedId(activeId);
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      if (dist > 8) {
        pinchStateRef.current = {
          id: activeId,
          startDist: dist,
          origWidth: item.widthPx,
        };
      }
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchStateRef.current) {
      e.preventDefault();
      e.stopPropagation();
      const ps = pinchStateRef.current;
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const curDist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      if (ps.startDist > 0) {
        const scale = curDist / ps.startDist;
        StickerVaultService.updatePlacedOverlay(docKey, ps.id, {
          widthPx: Math.round(ps.origWidth * scale),
        });
      }
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length < 2) {
      pinchStateRef.current = null;
    }
  };

  const handleSelectAssetFromPicker = (asset: StickerVaultFile) => {
    const added = StickerVaultService.addPlacedOverlay(docKey, asset);
    setSelectedId(added.id);
    setShowPicker(false);
    syncFromStore();
  };

  const handleUploadCustomSigOrStamp = async (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (!dataUrl) return;
      const res = StickerVaultService.addFile({
        folderId: 'folder-signatures',
        name: file.name.replace(/\.[^/.]+$/, ''),
        fileName: file.name,
        dataUrl,
        mimeType: file.type || 'image/png',
        sizeBytes: file.size,
      });
      if (res.file) {
        setAssets(StickerVaultService.getSignatureAndStampAssets());
        handleSelectAssetFromPicker(res.file);
      }
    };
    reader.readAsDataURL(file);
  };

  const selectedOverlay = overlays.find((o) => o.id === selectedId) || null;
  const remainingSec = Math.max(1, Math.ceil((1 - holdProgress) * 5));

  return (
    <div
      className={`relative select-none ${className}`}
      style={{
        position: 'relative',
        overflow: 'visible',
        WebkitTouchCallout: 'none',
        WebkitUserSelect: 'none',
        userSelect: 'none',
        touchAction: selectedId ? 'none' : 'pan-y',
        ...style,
      }}
      onPointerDown={handleZonePointerDown}
      onPointerMove={handleZonePointerMove}
      onPointerUp={handleZonePointerUpOrCancel}
      onPointerCancel={handleZonePointerUpOrCancel}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onContextMenu={(e) => e.preventDefault()}
      title="Press & hold 5 seconds to add Head Teacher Stamp or Signature"
    >
      {children}

      {/* Placed Signatures & Stamps */}
      {overlays.map((item) => {
        const isSel = selectedId === item.id;
        return (
          <div
            key={item.id}
            data-sig-overlay-control="true"
            onPointerDown={(e) => {
              e.stopPropagation();
              setSelectedId(item.id);
              dragStateRef.current = {
                id: item.id,
                startClientX: e.clientX,
                startClientY: e.clientY,
                origX: item.xPx,
                origY: item.yPx,
              };
              try {
                (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              } catch {
                // ignore
              }
            }}
            onPointerMove={(e) => {
              if (!dragStateRef.current || dragStateRef.current.id !== item.id) return;
              e.stopPropagation();
              const dx = e.clientX - dragStateRef.current.startClientX;
              const dy = e.clientY - dragStateRef.current.startClientY;
              StickerVaultService.updatePlacedOverlay(docKey, item.id, {
                xPx: Math.round(dragStateRef.current.origX + dx),
                yPx: Math.round(dragStateRef.current.origY + dy),
              });
            }}
            onPointerUp={(e) => {
              if (dragStateRef.current?.id === item.id) {
                dragStateRef.current = null;
              }
              try {
                (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
              } catch {
                // ignore
              }
            }}
            onClick={(e) => {
              e.stopPropagation();
              setSelectedId(item.id);
            }}
            style={{
              position: 'absolute',
              left: `calc(50% + ${Math.round(item.xPx)}px)`,
              top: `calc(50% + ${Math.round(item.yPx)}px)`,
              transform: `translate(-50%, -50%) rotate(${Math.round(item.rotationDeg)}deg)`,
              width: `${Math.round(item.widthPx)}px`,
              zIndex: isSel ? 30 : 15,
              cursor: 'grab',
              touchAction: 'none',
            }}
            className={`group transition-shadow ${
              isSel
                ? 'ring-2 ring-emerald-500 ring-offset-1 rounded-lg bg-emerald-500/5'
                : 'hover:ring-1 hover:ring-emerald-400/70 rounded-lg'
            }`}
          >
            <img
              src={item.dataUrl}
              alt={item.name}
              draggable={false}
              className="w-full h-auto block pointer-events-none select-none object-contain"
            />
          </div>
        );
      })}

      {/* 5-Second Long-Press Visual Ring Indicator */}
      {isHolding && (
        <div
          data-html2canvas-ignore="true"
          className="print:hidden pointer-events-none absolute left-1/2 -top-14 -translate-x-1/2 z-40 bg-slate-900/95 text-white px-3 py-1.5 rounded-full shadow-xl border border-emerald-400 flex items-center gap-2 whitespace-nowrap"
        >
          <svg width="24" height="24" viewBox="0 0 28 28" className="shrink-0 -rotate-90">
            <circle
              cx="14"
              cy="14"
              r="11"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="3"
              fill="none"
            />
            <circle
              cx="14"
              cy="14"
              r="11"
              stroke="#10B981"
              strokeWidth="3"
              fill="none"
              strokeDasharray={2 * Math.PI * 11}
              strokeDashoffset={2 * Math.PI * 11 * (1 - holdProgress)}
              strokeLinecap="round"
            />
          </svg>
          <span className="text-[11px] font-black tracking-wide">
            Hold {remainingSec}s • Stamp &amp; Sign
          </span>
        </div>
      )}

      {/* Selected Overlay Controls Toolbar (Drag / Pinch / +/- Size / Rotate / Remove) */}
      {selectedOverlay && (
        <div
          data-html2canvas-ignore="true"
          data-sig-overlay-control="true"
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          className="print:hidden absolute left-1/2 -bottom-11 -translate-x-1/2 z-40 bg-slate-900 text-white px-2 py-1 rounded-full shadow-2xl border border-emerald-400/70 flex items-center gap-1 whitespace-nowrap"
        >
          <button
            type="button"
            onClick={() =>
              StickerVaultService.updatePlacedOverlay(docKey, selectedOverlay.id, {
                widthPx: selectedOverlay.widthPx - 12,
              })
            }
            className="w-6 h-6 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center"
            title="Decrease Size"
          >
            <Minus size={12} />
          </button>
          <span className="text-[10px] font-black px-1 text-emerald-300">
            {Math.round(selectedOverlay.widthPx)}px
          </span>
          <button
            type="button"
            onClick={() =>
              StickerVaultService.updatePlacedOverlay(docKey, selectedOverlay.id, {
                widthPx: selectedOverlay.widthPx + 12,
              })
            }
            className="w-6 h-6 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center"
            title="Increase Size"
          >
            <Plus size={12} />
          </button>
          <button
            type="button"
            onClick={() =>
              StickerVaultService.updatePlacedOverlay(docKey, selectedOverlay.id, {
                rotationDeg: (selectedOverlay.rotationDeg + 15) % 360,
              })
            }
            className="w-6 h-6 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center"
            title="Rotate 15°"
          >
            <RotateCw size={11} />
          </button>
          <button
            type="button"
            onClick={() => {
              StickerVaultService.removePlacedOverlay(docKey, selectedOverlay.id);
              setSelectedId(null);
            }}
            className="w-6 h-6 rounded-full bg-rose-600 hover:bg-rose-500 flex items-center justify-center"
            title="Delete"
          >
            <Trash2 size={11} />
          </button>
          <button
            type="button"
            onClick={() => setSelectedId(null)}
            className="w-6 h-6 rounded-full bg-emerald-600 hover:bg-emerald-500 flex items-center justify-center"
            title="Fix / Lock Position"
          >
            <Check size={12} />
          </button>
        </div>
      )}

      {/* 5-Second Long Press Signatures & Stamps Picker Modal */}
      {showPicker && (
        <div
          data-html2canvas-ignore="true"
          data-sig-overlay-control="true"
          onClick={(e) => {
            e.stopPropagation();
            setShowPicker(false);
          }}
          onPointerDown={(e) => e.stopPropagation()}
          className="print:hidden fixed inset-0 z-[150] bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
          >
            <div className="bg-emerald-800 text-white px-4 py-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Stamp size={18} className="text-amber-300 shrink-0" />
                <div className="min-w-0">
                  <h4 className="text-sm font-black truncate">{label}</h4>
                  <p className="text-[10px] text-emerald-100 truncate">
                    Tap Stamp or Signature to add • Drag or Pinch with 2 fingers to resize
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPicker(false)}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center shrink-0"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-3 bg-slate-50">
              <div className="grid grid-cols-2 gap-3">
                {assets.map((asset) => (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => handleSelectAssetFromPicker(asset)}
                    className="rounded-2xl bg-white hover:bg-emerald-50 border-2 border-slate-200 hover:border-emerald-500 p-3 flex flex-col items-center gap-2 transition-all shadow-xs"
                  >
                    <div className="w-full h-24 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center p-2">
                      <img
                        src={asset.dataUrl}
                        alt={asset.name}
                        className="max-w-full max-h-full object-contain"
                      />
                    </div>
                    <div className="text-center w-full">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[9px] font-black uppercase mb-1 ${
                          asset.assetRole === 'stamp'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {asset.assetRole === 'stamp' ? 'Official Stamp' : 'Signature'}
                      </span>
                      <div className="text-xs font-black text-slate-900 truncate">
                        {asset.name}
                      </div>
                    </div>
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => uploadInputRef.current?.click()}
                className="w-full py-2.5 rounded-2xl border-2 border-dashed border-emerald-500 bg-emerald-50/70 hover:bg-emerald-100 text-emerald-900 text-xs font-black flex items-center justify-center gap-2"
              >
                <Upload size={15} />
                <span>Upload Signature / Stamp from Gallery (PNG / JPG)</span>
              </button>
              <input
                ref={uploadInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif,image/*"
                className="hidden"
                onChange={(e) => {
                  handleUploadCustomSigOrStamp(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </div>

            {overlays.length > 0 && (
              <div className="px-4 py-2.5 bg-white border-t border-slate-200 flex items-center justify-between text-xs">
                <span className="font-bold text-slate-600">
                  {overlays.length} placed on this signature spot
                </span>
                <button
                  type="button"
                  onClick={() => {
                    StickerVaultService.clearPlacedOverlays(docKey);
                    setSelectedId(null);
                  }}
                  className="text-rose-600 font-black hover:underline"
                >
                  Clear All
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
