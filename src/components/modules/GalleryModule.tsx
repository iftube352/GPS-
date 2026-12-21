import React, { useState, useEffect, useRef } from 'react';
import {
  Image as ImageIcon,
  Video,
  Trash2,
  X,
  Play,
  CheckSquare,
  Square,
  Upload,
  FileText,
} from 'lucide-react';
import { GalleryItem, VideoItem } from '../../types';
import { StorageService } from '../../services/storage';
import { readFileAsDataUrl, saveDualDestinationScanFile } from '../../services/printAndFileService';
import { createMultiPagePdfBytes } from '../../services/pdfStudioService';
import { useViewMode } from '../common/ViewModeToggle';
import { useModuleBottomActions } from '../common/GlobalBottomActionBar';
import { UniversalFilePicker } from '../common/UniversalFilePicker';
import { extractVideoThumbnailFromSource } from '../../utils/videoThumbnail';
import { useOverlayBackHandler } from '../../services/navigationGuardService';
import { DateFormatter } from '../../utils/dateFormatter';

interface GalleryModuleProps {
  lang: 'en' | 'ur';
}

type MediaFilterTab = 'ALL' | 'PHOTOS' | 'VIDEOS';

export const GalleryModule: React.FC<GalleryModuleProps> = ({ lang }) => {
  const [photos, setPhotos] = useState<GalleryItem[]>([]);
  const [videos, setVideos] = useState<VideoItem[]>([]);

  const [viewMode] = useViewMode('gallery_module');
  const [activeMediaFilter, setActiveMediaFilter] = useState<MediaFilterTab>('ALL');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Batch Delete / PDF Export Selection Mode
  const [deleteSelectionMode, setDeleteSelectionMode] = useState(false);
  const [pdfSelectionMode, setPdfSelectionMode] = useState(false);
  const [creatingPdf, setCreatingPdf] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showConfirmDeleteModal, setShowConfirmDeleteModal] = useState(false);

  // Add Photo Modal
  const [showAddPhotoModal, setShowAddPhotoModal] = useState(false);
  const [photoTitle, setPhotoTitle] = useState('');
  const [photoCategory, setPhotoCategory] = useState<GalleryItem['category']>('Events');
  const [photoDescription, setPhotoDescription] = useState('');
  const [uploadedPhotoUrls, setUploadedPhotoUrls] = useState<string[]>([]);
  const photoFileInputRef = useRef<HTMLInputElement>(null);

  // Add Video Modal
  const [showAddVideoModal, setShowAddVideoModal] = useState(false);
  const [videoTitle, setVideoTitle] = useState('');
  const [videoSubject, setVideoSubject] = useState('School Event');
  const [videoClassName, setVideoClassName] = useState('All Classes');
  const [videoDuration, setVideoDuration] = useState('05:30');
  const [videoYoutubeId, setVideoYoutubeId] = useState('');
  const [uploadedVideoDataUrl, setUploadedVideoDataUrl] = useState('');
  const [uploadedVideoThumbUrl, setUploadedVideoThumbUrl] = useState('');
  const videoFileInputRef = useRef<HTMLInputElement>(null);

  // Lightbox / Video Player Modals
  const [viewingPhoto, setViewingPhoto] = useState<GalleryItem | null>(null);
  const [playingVideo, setPlayingVideo] = useState<VideoItem | null>(null);

  useOverlayBackHandler(showAddPhotoModal, () => setShowAddPhotoModal(false), 'gallery_add_photo');
  useOverlayBackHandler(showAddVideoModal, () => setShowAddVideoModal(false), 'gallery_add_video');
  useOverlayBackHandler(Boolean(viewingPhoto), () => setViewingPhoto(null), 'gallery_photo_view');
  useOverlayBackHandler(Boolean(playingVideo), () => setPlayingVideo(null), 'gallery_video_view');
  useOverlayBackHandler(showConfirmDeleteModal, () => setShowConfirmDeleteModal(false), 'gallery_delete');

  const refresh = () => {
    setPhotos(StorageService.getGallery());
    setVideos(StorageService.getVideos());
  };

  useEffect(() => {
    refresh();
    const onUpdated = () => refresh();
    window.addEventListener('gps-gallery-updated', onUpdated);
    return () => window.removeEventListener('gps-gallery-updated', onUpdated);
  }, []);

  const notify = (msg: string) => {
    setStatusNotice(msg);
    window.setTimeout(() => {
      setStatusNotice((cur) => (cur === msg ? null : cur));
    }, 3500);
  };

  const handleMultiplePhotosSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const urls: string[] = [];
    for (let i = 0; i < files.length; i++) {
      try {
        const res = await readFileAsDataUrl(files[i], 'Gallery/Photos/KG', 'Gallery');
        urls.push(res.dataUrl);
      } catch {
        // ignore
      }
    }
    setUploadedPhotoUrls((prev) => [...prev, ...urls]);
  };

  const handleSavePhotos = (e: React.FormEvent) => {
    e.preventDefault();
    if (uploadedPhotoUrls.length === 0) return;

    uploadedPhotoUrls.forEach((url, index) => {
      const item: GalleryItem = {
        id: `g-${Date.now()}-${index}`,
        title:
          uploadedPhotoUrls.length > 1
            ? `${photoTitle || 'School Photo'} (${index + 1})`
            : photoTitle || 'School Activity Photo',
        category: photoCategory,
        date: DateFormatter.todayIso(),
        imageUrl: url,
        mediaType: 'photo',
        description: photoDescription || 'GPS Chambai Kohat school activity record.',
      };
      StorageService.addGalleryItem(item);
    });

    setUploadedPhotoUrls([]);
    setPhotoTitle('');
    setPhotoDescription('');
    setShowAddPhotoModal(false);
    refresh();
    notify('Photo(s) added to School Gallery');
  };

  const handleVideoFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await readFileAsDataUrl(file, 'Videos/KG', 'Gallery');
      setUploadedVideoDataUrl(res.dataUrl);
      const info = await extractVideoThumbnailFromSource(res.dataUrl);
      setUploadedVideoThumbUrl(info.thumbnailDataUrl);
      if (info.durationLabel) setVideoDuration(info.durationLabel);
      if (!videoTitle) {
        setVideoTitle(file.name.replace(/\.[^/.]+$/, ''));
      }
    } catch {
      // ignore
    }
  };

  const handleSaveVideo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!videoTitle.trim()) return;

    const cleanYtId = videoYoutubeId.trim();
    const resolvedYtId = uploadedVideoDataUrl ? cleanYtId : cleanYtId || 'M7lc1UVf-VE';
    const resolvedThumb =
      uploadedVideoThumbUrl ||
      (resolvedYtId ? `https://img.youtube.com/vi/${resolvedYtId}/hqdefault.jpg` : '');

    const newVid: VideoItem = {
      id: `v-${Date.now()}`,
      title: videoTitle.trim(),
      className: videoClassName,
      subject: videoSubject,
      duration: videoDuration || '05:00',
      youtubeId: resolvedYtId,
      videoUrl: uploadedVideoDataUrl || undefined,
      videoDataUrl: uploadedVideoDataUrl || undefined,
      thumbnailUrl: resolvedThumb,
      description: 'Uploaded via GPS Chambai School Gallery',
    };
    StorageService.addVideo(newVid);
    setVideoTitle('');
    setVideoYoutubeId('');
    setUploadedVideoDataUrl('');
    setUploadedVideoThumbUrl('');
    setShowAddVideoModal(false);
    refresh();
    notify('Video added to School Gallery');
  };

  const toggleSelectItem = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleDeleteTopButtonClick = () => {
    if (!deleteSelectionMode) {
      setDeleteSelectionMode(true);
      setSelectedIds([]);
      return;
    }
    if (selectedIds.length === 0) {
      setDeleteSelectionMode(false);
      return;
    }
    setShowConfirmDeleteModal(true);
  };

  const executeConfirmedDelete = () => {
    selectedIds.forEach((id) => {
      if (id.startsWith('v-') || id.startsWith('cam-vid-')) {
        StorageService.deleteVideo(id);
      } else {
        StorageService.deleteGalleryItem(id);
      }
    });
    setSelectedIds([]);
    setDeleteSelectionMode(false);
    setShowConfirmDeleteModal(false);
    refresh();
  };

  const handleCreatePdfFromGallery = async () => {
    if (!pdfSelectionMode) {
      setDeleteSelectionMode(false);
      setPdfSelectionMode(true);
      setActiveMediaFilter('PHOTOS');
      const scanPhotoIds = photos
        .filter((p) => p.photographerOrSource === 'My Scan' || p.tags?.includes('my-scan'))
        .map((p) => p.id);
      setSelectedIds(scanPhotoIds);
      notify(
        scanPhotoIds.length > 0
          ? `${scanPhotoIds.length} scanned page(s) pre-selected — tap "Create PDF" again to save PDF.`
          : 'Tap photos you want to include, then tap "Create PDF".'
      );
      return;
    }

    const chosen = photos.filter((p) => selectedIds.includes(p.id) && p.imageUrl?.trim());
    if (chosen.length === 0) {
      setPdfSelectionMode(false);
      setSelectedIds([]);
      return;
    }

    setCreatingPdf(true);
    try {
      const pdfTitle = `Gallery_Scan_${DateFormatter.todayFormatted()}`;
      const pdfBytes = await createMultiPagePdfBytes(
        chosen.map((p) => ({
          id: p.id,
          imageDataUrl: p.imageUrl,
          rotationDeg: 0,
        })),
        {
          title: pdfTitle,
          pageSize: 'a4',
          orientation: 'auto',
          quality: 'high',
          addPageNumbers: true,
        }
      );
      const copy = new Uint8Array(pdfBytes.byteLength);
      copy.set(pdfBytes);
      const pdfBlob = new Blob([copy.buffer], { type: 'application/pdf' });
      const fileName = `${pdfTitle}_${Date.now()}.pdf`;

      await saveDualDestinationScanFile({
        fileName,
        content: pdfBlob,
        mimeType: 'application/pdf',
        subFolder: 'My Scan/PDFs',
        documentType: 'gallery_pdf',
        pageCount: chosen.length,
        description: `PDF created from ${chosen.length} Gallery photo(s)`,
      });

      setPdfSelectionMode(false);
      setSelectedIds([]);
      notify(`PDF saved (${chosen.length} pages): ${fileName} in Office Files & Phone Storage!`);
    } catch (err) {
      notify(`PDF error: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setCreatingPdf(false);
    }
  };

  useModuleBottomActions(
    'gallery',
    [
      {
        id: 'add_photo',
        label: 'Add Photo',
        labelUr: 'نئی تصویر',
        icon: <ImageIcon size={15} />,
        variant: 'primary',
        onClick: () => {
          setUploadedPhotoUrls([]);
          setPhotoTitle('');
          setShowAddPhotoModal(true);
        },
      },
      {
        id: 'make_pdf',
        label: creatingPdf
          ? 'Creating...'
          : pdfSelectionMode
          ? selectedIds.length > 0
            ? `Create PDF (${selectedIds.length})`
            : 'Cancel PDF'
          : 'Make PDF',
        labelUr: pdfSelectionMode ? 'پی ڈی ایف بنائیں' : 'پی ڈی ایف',
        icon: <FileText size={15} />,
        variant: 'secondary',
        active: pdfSelectionMode,
        badge: pdfSelectionMode && selectedIds.length > 0 ? selectedIds.length : undefined,
        onClick: () => {
          void handleCreatePdfFromGallery();
        },
      },
      {
        id: 'add_video',
        label: 'Add Video',
        labelUr: 'نئی ویڈیو',
        icon: <Video size={15} />,
        variant: 'secondary',
        onClick: () => {
          setVideoTitle('');
          setUploadedVideoDataUrl('');
          setShowAddVideoModal(true);
        },
      },
      {
        id: 'delete_media',
        label: deleteSelectionMode
          ? selectedIds.length > 0
            ? `Delete (${selectedIds.length})`
            : 'Cancel'
          : 'Delete',
        labelUr: deleteSelectionMode ? 'حذف' : 'حذف کریں',
        icon: <Trash2 size={15} />,
        variant: 'danger',
        active: deleteSelectionMode,
        badge: deleteSelectionMode && selectedIds.length > 0 ? selectedIds.length : undefined,
        onClick: () => {
          setPdfSelectionMode(false);
          handleDeleteTopButtonClick();
        },
      },
    ],
    [deleteSelectionMode, pdfSelectionMode, creatingPdf, selectedIds.length, photos.length, videos.length]
  );

  const showPhotosSection = activeMediaFilter === 'ALL' || activeMediaFilter === 'PHOTOS';
  const showVideosSection = activeMediaFilter === 'ALL' || activeMediaFilter === 'VIDEOS';

  const filterTabs: Array<{ id: MediaFilterTab; label: string; count: number }> = [
    { id: 'ALL', label: 'All Media', count: photos.length + videos.length },
    { id: 'PHOTOS', label: 'Photos', count: photos.length },
    { id: 'VIDEOS', label: 'Videos', count: videos.length },
  ];

  return (
    <div className="p-3.5 space-y-4 pb-8 animate-fade-in">
      {/* Header Banner + Direct Phone Storage Media Upload */}
      <div className="bg-slate-900 rounded-3xl p-4 text-white shadow-lg space-y-2.5 border border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-black tracking-tight">
              {lang === 'ur' ? 'سکول گیلری — تصاویر اور ویڈیوز' : 'School Photos & Videos Gallery'}
            </h2>
            <p className="text-[11px] font-semibold text-slate-300 tabular-nums">
              {photos.length} Photos · {videos.length} Videos
            </p>
          </div>
          <UniversalFilePicker
            category="media"
            targetFolder="Gallery"
            moduleName="Gallery"
            compact
            lang={lang}
            onImported={async (results) => {
              const ok = results.filter((r) => r.ok && r.dataUrl);
              for (let idx = 0; idx < ok.length; idx++) {
                const r = ok[idx];
                const ext = r.savedFileName.split('.').pop()?.toLowerCase() || '';
                if (['jpg', 'jpeg', 'png', 'webp'].includes(ext)) {
                  StorageService.addGalleryItem({
                    id: `g-${Date.now()}-${idx}`,
                    title: r.savedFileName.replace(/\.[^/.]+$/, ''),
                    category: 'Events',
                    date: DateFormatter.todayIso(),
                    imageUrl: r.dataUrl!,
                    mediaType: 'photo',
                    description: 'Imported from Phone Storage into GPS CHAMBAI/Gallery.',
                  });
                } else if (['mp4', 'webm', 'mov', 'm4v', 'mkv'].includes(ext)) {
                  const info = await extractVideoThumbnailFromSource(r.dataUrl!);
                  StorageService.addVideo({
                    id: `v-${Date.now()}-${idx}`,
                    title: r.savedFileName.replace(/\.[^/.]+$/, ''),
                    className: 'All Classes',
                    subject: 'School Media',
                    duration: info.durationLabel || ext.toUpperCase(),
                    youtubeId: '',
                    videoUrl: r.dataUrl!,
                    videoDataUrl: r.dataUrl!,
                    thumbnailUrl: info.thumbnailDataUrl,
                    description: 'Imported from Phone Storage into GPS CHAMBAI/Videos.',
                  });
                }
              }
              if (ok.length > 0) refresh();
            }}
          />
        </div>
      </div>

      {statusNotice && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-3.5 py-2.5 rounded-2xl text-xs font-bold">
          {statusNotice}
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1.5 rounded-2xl border border-slate-200">
        {filterTabs.map((tab) => (
          <button
            type="button"
            key={tab.id}
            onClick={() => setActiveMediaFilter(tab.id)}
            className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors tabular-nums ${
              activeMediaFilter === tab.id
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-white text-slate-700 hover:bg-slate-200/70'
            }`}
          >
            {tab.label} ({tab.count})
          </button>
        ))}
      </div>

      {/* Photos Grid / List */}
      {showPhotosSection && (
        <div
          className={
            viewMode === 'grid'
              ? 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3'
              : 'space-y-2.5'
          }
        >
          {photos.map((item) => {
            const isSelected = selectedIds.includes(item.id);
            return (
              <div
                key={item.id}
                onClick={() =>
                  deleteSelectionMode || pdfSelectionMode
                    ? toggleSelectItem(item.id)
                    : setViewingPhoto(item)
                }
                className={`group relative bg-white rounded-2xl overflow-hidden border shadow-xs cursor-pointer transition-all ${
                  isSelected
                    ? pdfSelectionMode
                      ? 'border-emerald-600 ring-2 ring-emerald-500'
                      : 'border-rose-600 ring-2 ring-rose-500'
                    : 'border-slate-200 hover:-translate-y-0.5'
                }`}
              >
                <div className="relative h-36 w-full bg-slate-100">
                  {item.imageUrl?.trim() ? (
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs font-bold text-slate-400">
                      No Image
                    </div>
                  )}

                  {deleteSelectionMode || pdfSelectionMode ? (
                    <div className="absolute top-2 right-2 bg-white rounded-lg p-1 shadow-md">
                      {isSelected ? (
                        <CheckSquare
                          size={16}
                          className={pdfSelectionMode ? 'text-emerald-600' : 'text-rose-600'}
                        />
                      ) : (
                        <Square size={16} className="text-slate-400" />
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedIds([item.id]);
                        setShowConfirmDeleteModal(true);
                      }}
                      className="absolute top-2 right-2 gps-btn-icon bg-black/55 hover:bg-rose-600 text-white"
                      aria-label="Delete Photo"
                      title="Delete Photo"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
                <div className="p-2.5">
                  <h4 className="text-xs font-black text-slate-900 truncate">{item.title}</h4>
                  <p className="text-[10px] text-slate-500 font-semibold">
                    {item.category} · {DateFormatter.format(item.date)}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Videos Grid */}
      {showVideosSection && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {videos.map((vid) => {
            const isSelected = selectedIds.includes(vid.id);
            return (
              <div
                key={vid.id}
                onClick={() =>
                  deleteSelectionMode ? toggleSelectItem(vid.id) : setPlayingVideo(vid)
                }
                className={`relative bg-white rounded-2xl overflow-hidden border shadow-xs cursor-pointer ${
                  isSelected ? 'border-rose-600 ring-2 ring-rose-500' : 'border-slate-200'
                }`}
              >
                <div className="relative h-36 bg-slate-900">
                  {vid.thumbnailUrl?.trim() ? (
                    <img
                      src={vid.thumbnailUrl}
                      alt={vid.title}
                      className="w-full h-full object-cover opacity-85"
                    />
                  ) : vid.videoUrl || vid.videoDataUrl ? (
                    <video
                      src={vid.videoUrl || vid.videoDataUrl}
                      muted
                      playsInline
                      preload="metadata"
                      className="w-full h-full object-cover opacity-85"
                    />
                  ) : (
                    <div className="w-full h-full bg-slate-800" />
                  )}
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-12 h-12 rounded-full bg-white/90 text-slate-900 flex items-center justify-center shadow-lg">
                      <Play size={20} fill="currentColor" />
                    </div>
                  </div>
                  <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-black/75 text-white text-[10px] font-mono tabular-nums">
                    {vid.duration}
                  </span>

                  {!deleteSelectionMode && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedIds([vid.id]);
                        setShowConfirmDeleteModal(true);
                      }}
                      className="absolute top-2 right-2 gps-btn-icon bg-black/55 hover:bg-rose-600 text-white"
                      aria-label="Delete Video"
                      title="Delete Video"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
                <div className="p-3">
                  <h4 className="text-xs font-black text-slate-900 truncate">{vid.title}</h4>
                  <p className="text-[10px] text-slate-500 font-semibold">
                    {vid.className} · {vid.subject}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Photo Modal (Supports Multiple Photos) */}
      {showAddPhotoModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSavePhotos}
            className="bg-white w-full max-w-md rounded-3xl p-5 shadow-2xl border border-slate-200 space-y-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-black text-slate-900">
                Add Photos to School Gallery
              </h3>
              <button
                type="button"
                onClick={() => setShowAddPhotoModal(false)}
                aria-label="Close modal"
                title="Close"
                className="gps-btn-icon bg-slate-100 hover:bg-slate-200 text-slate-600"
              >
                <X size={16} />
              </button>
            </div>

            <input
              ref={photoFileInputRef}
              type="file"
              accept=".jpg,.jpeg,.png"
              multiple
              onChange={handleMultiplePhotosSelect}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => photoFileInputRef.current?.click()}
              className="w-full py-4 px-3 rounded-2xl border-2 border-dashed border-orange-300 bg-orange-50/50 text-orange-800 text-xs font-black flex flex-col items-center justify-center gap-1"
            >
              <Upload size={20} />
              <span>Select Single or Multiple Photos (JPG, JPEG, PNG)</span>
              {uploadedPhotoUrls.length > 0 && (
                <span className="text-[11px] text-emerald-700 font-bold">
                  {uploadedPhotoUrls.length} photo(s) ready to save
                </span>
              )}
            </button>

            <div>
              <label className="block text-[11px] font-black text-slate-700 mb-1">
                Photo Event Title
              </label>
              <input
                type="text"
                required
                value={photoTitle}
                onChange={(e) => setPhotoTitle(e.target.value)}
                placeholder="e.g., Morning Assembly / Annual Sports"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
              />
            </div>

            <div>
              <label className="block text-[11px] font-black text-slate-700 mb-1">
                Category
              </label>
              <select
                value={photoCategory}
                onChange={(e) =>
                  setPhotoCategory(e.target.value as GalleryItem['category'])
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
              >
                <option value="Events">Events</option>
                <option value="Classroom">Classroom</option>
                <option value="Sports">Sports</option>
                <option value="Plantation">Plantation</option>
              </select>
            </div>

            <div className="gps-btn-row pt-2">
              <button
                type="button"
                onClick={() => setShowAddPhotoModal(false)}
                className="gps-btn bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300/80"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={uploadedPhotoUrls.length === 0}
                className="gps-btn bg-orange-600 hover:bg-orange-500 text-white"
              >
                Save Photo(s)
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Video Modal */}
      {showAddVideoModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveVideo}
            className="bg-white w-full max-w-md rounded-3xl p-5 shadow-2xl border border-slate-200 space-y-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-black text-slate-900">Add Video to Gallery</h3>
              <button
                type="button"
                onClick={() => setShowAddVideoModal(false)}
                aria-label="Close modal"
                title="Close"
                className="gps-btn-icon bg-slate-100 hover:bg-slate-200 text-slate-600"
              >
                <X size={16} />
              </button>
            </div>

            <input
              ref={videoFileInputRef}
              type="file"
              accept="video/*"
              onChange={handleVideoFileUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => videoFileInputRef.current?.click()}
              className="w-full py-3.5 px-3 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 text-slate-700 text-xs font-black flex flex-col items-center justify-center gap-1"
            >
              <Upload size={18} />
              <span>
                {uploadedVideoDataUrl
                  ? 'Local Video File Selected'
                  : 'Upload Video File from Device'}
              </span>
            </button>

            <div>
              <label className="block text-[11px] font-black text-slate-700 mb-1">
                Video Title
              </label>
              <input
                type="text"
                required
                value={videoTitle}
                onChange={(e) => setVideoTitle(e.target.value)}
                placeholder="e.g., Kachi Phonics Lesson / Speech Competition"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  Class / Event
                </label>
                <input
                  type="text"
                  value={videoClassName}
                  onChange={(e) => setVideoClassName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  Duration
                </label>
                <input
                  type="text"
                  value={videoDuration}
                  onChange={(e) => setVideoDuration(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                />
              </div>
            </div>

            <div className="gps-btn-row pt-2">
              <button
                type="button"
                onClick={() => setShowAddVideoModal(false)}
                className="gps-btn bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300/80"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="gps-btn bg-slate-900 hover:bg-slate-800 text-white"
              >
                Save Video
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Photo Lightbox */}
      {viewingPhoto && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 flex flex-col items-center justify-center p-4">
          <div className="max-w-lg w-full bg-white rounded-3xl overflow-hidden shadow-2xl">
            {viewingPhoto.imageUrl?.trim() && (
              <img
                src={viewingPhoto.imageUrl}
                alt={viewingPhoto.title}
                className="w-full max-h-[65vh] object-contain bg-black"
              />
            )}
            <div className="p-4 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h4 className="text-sm font-black text-slate-900 truncate">{viewingPhoto.title}</h4>
                <p className="text-xs text-slate-500 font-semibold">
                  {viewingPhoto.category} · {DateFormatter.format(viewingPhoto.date)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingPhoto(null)}
                className="gps-btn bg-slate-900 hover:bg-slate-800 text-white"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Video Player Modal */}
      {playingVideo && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 flex flex-col items-center justify-center p-4">
          <div className="max-w-lg w-full bg-slate-900 text-white rounded-3xl overflow-hidden shadow-2xl border border-slate-700">
            <div className="aspect-video w-full bg-black">
              {playingVideo.videoUrl || playingVideo.videoDataUrl ? (
                <video
                  src={playingVideo.videoUrl || playingVideo.videoDataUrl}
                  controls
                  autoPlay
                  playsInline
                  className="w-full h-full"
                />
              ) : (
                <iframe
                  title={playingVideo.title}
                  src={`https://www.youtube.com/embed/${playingVideo.youtubeId}?autoplay=1`}
                  className="w-full h-full border-0"
                  allow="autoplay; encrypted-media; picture-in-picture"
                  allowFullScreen
                />
              )}
            </div>
            <div className="p-4 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h4 className="text-sm font-black truncate">{playingVideo.title}</h4>
                <p className="text-xs text-slate-400 font-semibold truncate">
                  {playingVideo.className} · {playingVideo.subject}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPlayingVideo(null)}
                className="gps-btn bg-white hover:bg-slate-100 text-slate-900"
              >
                Close Player
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showConfirmDeleteModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-3xl p-5 shadow-2xl border border-slate-200 space-y-4">
            <h4 className="text-base font-black text-slate-900">Confirm Deletion</h4>
            <p className="text-xs text-slate-600 font-semibold">
              Are you sure you want to remove {selectedIds.length} selected item(s)?
            </p>
            <div className="gps-btn-row">
              <button
                type="button"
                onClick={() => setShowConfirmDeleteModal(false)}
                className="gps-btn bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300/80"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={executeConfirmedDelete}
                className="gps-btn bg-rose-600 hover:bg-rose-500 text-white"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
