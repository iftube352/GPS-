import React, { useState } from 'react';
import { 
  Plus, 
  Search, 
  ArrowLeft, 
  Play, 
  ExternalLink, 
  Edit2, 
  Trash2, 
  Video, 
  AlertCircle,
  X
} from 'lucide-react';
import { VideoItem, Language, SchoolClass } from '../../types';
import { translations } from '../../i18n/translations';
import { StorageService } from '../../services/storage';
import { Modal } from '../common/Modal';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { useViewMode } from '../common/ViewModeToggle';
import { useModuleBottomActions } from '../common/GlobalBottomActionBar';
import { UniversalFilePicker } from '../common/UniversalFilePicker';
import { extractVideoThumbnailDataUrl } from '../../utils/videoThumbnail';
import { useOverlayBackHandler } from '../../services/navigationGuardService';
import { DateFormatter } from '../../utils/dateFormatter';

interface VideosModuleProps {
  onBack?: () => void;
  currentLang?: Language;
  lang?: Language;
}

// YouTube video ID extraction helper
export function extractYouTubeId(url: string): string | null {
  if (!url) return null;
  // Match youtube.com/watch?v=ID, youtu.be/ID, youtube.com/embed/ID, youtube.com/shorts/ID
  const regExp = /(?:https?:\/\/)?(?:www\.)?(?:youtube\.com\/(?:watch\?v=|embed\/|v\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/;
  const match = url.match(regExp);
  return match ? match[1] : null;
}

export const VideosModule: React.FC<VideosModuleProps> = ({ onBack, currentLang, lang }) => {
  const resolvedLang: Language = lang || currentLang || 'en';
  const t = translations[resolvedLang];
  const [classes] = useState<SchoolClass[]>(StorageService.getClasses());
  const [videos, setVideos] = useState<VideoItem[]>(StorageService.getVideos());
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClassFilter, setSelectedClassFilter] = useState<string>('all');
  const [viewMode] = useViewMode('videos_module', 'grid');

  // Modals & Playback states
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingVideo, setEditingVideo] = useState<VideoItem | null>(null);
  const [videoToDelete, setVideoToDelete] = useState<VideoItem | null>(null);
  const [activePlaybackVideo, setActivePlaybackVideo] = useState<VideoItem | null>(null);

  useOverlayBackHandler(
    Boolean(activePlaybackVideo),
    () => setActivePlaybackVideo(null),
    'video_player'
  );

  // Form
  const [formData, setFormData] = useState({
    title: '',
    youtubeUrl: '',
    classId: classes[0]?.id || 'c-5',
    subject: 'General Science',
    description: ''
  });
  const [urlError, setUrlError] = useState('');

  const refreshList = () => {
    setVideos(StorageService.getVideos());
  };

  const handleOpenAdd = () => {
    setEditingVideo(null);
    setFormData({
      title: '',
      youtubeUrl: '',
      classId: classes[0]?.id || 'c-5',
      subject: 'General Science',
      description: ''
    });
    setUrlError('');
    setIsAddModalOpen(true);
  };

  const handleOpenEdit = (vid: VideoItem) => {
    setEditingVideo(vid);
    setFormData({
      title: vid.title,
      youtubeUrl: vid.youtubeUrl || vid.videoUrl || '',
      classId: vid.classId || 'c-5',
      subject: vid.subject,
      description: vid.description || ''
    });
    setUrlError('');
    setIsAddModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const videoId = extractYouTubeId(formData.youtubeUrl);
    if (!videoId) {
      setUrlError(t.invalidYoutubeUrl);
      return;
    }

    const videoItem: VideoItem = {
      id: editingVideo ? editingVideo.id : `video-${Date.now()}`,
      title: formData.title.trim() || `Lesson: ${formData.subject}`,
      youtubeUrl: formData.youtubeUrl.trim(),
      youtubeId: videoId,
      thumbnailUrl: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
      classId: formData.classId,
      subject: formData.subject.trim(),
      description: formData.description.trim(),
      dateAdded: editingVideo ? editingVideo.dateAdded : DateFormatter.todayIso()
    };

    StorageService.saveVideo(videoItem);
    setIsAddModalOpen(false);
    refreshList();
  };

  const handleDelete = () => {
    if (!videoToDelete) return;
    StorageService.deleteVideo(videoToDelete.id);
    setVideoToDelete(null);
    refreshList();
  };

  const filteredVideos = videos.filter(v => {
    const matchesSearch =
      v.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (v.description && v.description.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesClass = selectedClassFilter === 'all' || v.classId === selectedClassFilter;
    return matchesSearch && matchesClass;
  });

  useModuleBottomActions(
    'videos',
    [
      ...(onBack
        ? [
            {
              id: 'back',
              label: 'Back',
              labelUr: 'واپس',
              icon: <ArrowLeft size={15} />,
              variant: 'neutral' as const,
              onClick: onBack,
            },
          ]
        : []),
      {
        id: 'add_video_link',
        label: t.addVideo,
        labelUr: 'نئی ویڈیو',
        icon: <Plus size={15} />,
        variant: 'danger',
        onClick: handleOpenAdd,
      },
    ],
    [videos.length, resolvedLang]
  );

  return (
    <div className="space-y-5 pb-20">
      {/* Header */}
      <div className="gps-module-header bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-3 min-w-0">
          <div className="min-w-0">
            <h2 className="text-xl font-bold text-slate-900 leading-tight truncate">
              {t.moduleVideos}
            </h2>
            <p className="text-xs text-slate-500 truncate">
              {t.moduleVideosDesc} ({videos.length} {t.moduleVideos})
            </p>
          </div>
        </div>

        <UniversalFilePicker
          category="video"
          targetFolder="Videos"
          moduleName="Videos"
          compact
          lang={resolvedLang}
          onImported={async (results) => {
            const ok = results.filter((r) => r.ok && r.dataUrl);
            for (let idx = 0; idx < ok.length; idx++) {
              const r = ok[idx];
              const thumb = await extractVideoThumbnailDataUrl(r.dataUrl!);
              StorageService.saveVideo({
                id: `video-${Date.now()}-${idx}`,
                title: r.savedFileName.replace(/\.[^/.]+$/, ''),
                videoUrl: r.dataUrl!,
                videoDataUrl: r.dataUrl!,
                youtubeId: '',
                thumbnailUrl: thumb,
                classId: selectedClassFilter !== 'all' ? selectedClassFilter : classes[0]?.id || 'c-5',
                subject: 'Uploaded Video',
                description: `Uploaded from Phone Storage (${r.savedFileName})`,
                dateAdded: DateFormatter.todayIso(),
              });
            }
            if (ok.length > 0) refreshList();
          }}
        />
      </div>

      {/* Filter and Search Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 bg-white p-3 rounded-2xl border border-slate-200 shadow-sm">
        <div className="sm:col-span-8 relative">
          <Search className="w-4 h-4 absolute left-3.5 rtl:right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.searchVideos}
            className="w-full pl-10 pr-4 rtl:pr-10 rtl:pl-4 py-2 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
          />
        </div>

        <div className="sm:col-span-4">
          <select
            value={selectedClassFilter}
            onChange={(e) => setSelectedClassFilter(e.target.value)}
            className="w-full py-2 px-3 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-rose-500 bg-white"
          >
            <option value="all">{t.allClasses}</option>
            {classes.map(c => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Video Grid */}
      {filteredVideos.length === 0 ? (
        <div className="bg-white rounded-2xl p-10 text-center border border-slate-200 shadow-sm space-y-3">
          <div className="w-16 h-16 mx-auto rounded-full bg-rose-50 flex items-center justify-center text-rose-500">
            <Video className="w-8 h-8" />
          </div>
          <h3 className="text-base font-bold text-slate-800">{t.emptyStateTitle}</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">{t.emptyStateSubtitle}</p>
          <button
            type="button"
            onClick={handleOpenAdd}
            className="gps-btn bg-rose-600 hover:bg-rose-500 text-white shadow-sm"
          >
            {t.addVideo}
          </button>
        </div>
      ) : (
        <div
          className={
            viewMode === 'grid'
              ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5'
              : 'flex flex-col gap-3'
          }
        >
          {filteredVideos.map((vid) => {
            const classObj = classes.find(c => c.id === vid.classId);

            return (
              <div
                key={vid.id}
                className={`bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-lg transition-all overflow-hidden group ${
                  viewMode === 'list'
                    ? 'flex flex-col sm:flex-row sm:items-center justify-between'
                    : 'flex flex-col justify-between'
                }`}
              >
                <div>
                  {/* Thumbnail & Play Overlay */}
                  <div 
                    onClick={() => setActivePlaybackVideo(vid)}
                    className="relative aspect-video w-full bg-slate-900 cursor-pointer overflow-hidden"
                  >
                    {vid.thumbnailUrl?.trim() ? (
                      <img
                        src={vid.thumbnailUrl}
                        alt={vid.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        onError={(e) => {
                          (e.target as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    ) : vid.videoUrl || vid.videoDataUrl ? (
                      <video
                        src={vid.videoUrl || vid.videoDataUrl}
                        muted
                        playsInline
                        preload="metadata"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-slate-800 text-slate-400">
                        <Video className="w-10 h-10" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-slate-950/30 group-hover:bg-slate-950/20 flex items-center justify-center transition-colors">
                      <div className="w-12 h-12 rounded-full bg-rose-600/90 text-white flex items-center justify-center shadow-xl group-hover:scale-115 transition-transform">
                        <Play className="w-5 h-5 fill-white ml-0.5" />
                      </div>
                    </div>

                    <span className="absolute bottom-2 right-2 rtl:left-2 rtl:right-auto px-2 py-0.5 rounded bg-black/75 text-[10px] text-white font-medium">
                      {classObj ? classObj.name : 'GPS'}
                    </span>
                  </div>

                  {/* Body Content */}
                  <div className="p-4 space-y-1.5">
                    <span className="text-[11px] font-semibold text-rose-600 block">
                      {vid.subject}
                    </span>
                    <h3 
                      onClick={() => setActivePlaybackVideo(vid)}
                      className="text-sm font-bold text-slate-900 line-clamp-2 leading-snug cursor-pointer hover:text-rose-600 transition-colors"
                    >
                      {vid.title}
                    </h3>
                    {vid.description && (
                      <p className="text-xs text-slate-500 line-clamp-2 mt-1">
                        {vid.description}
                      </p>
                    )}
                  </div>
                </div>

                {/* Footer Actions */}
                <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setActivePlaybackVideo(vid)}
                    className="gps-btn gps-btn-sm bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200/80"
                  >
                    <Play size={14} className="fill-rose-600" />
                    <span>{t.playVideo}</span>
                  </button>

                  <div className="gps-icon-bar">
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(vid)}
                      className="gps-btn-icon bg-slate-100 hover:bg-slate-200 text-slate-600 border-slate-200/80"
                      aria-label={t.edit}
                      title={t.edit}
                    >
                      <Edit2 size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setVideoToDelete(vid)}
                      className="gps-btn-icon bg-rose-50 hover:bg-rose-100 text-rose-600 border-rose-200/80"
                      aria-label={t.delete}
                      title={t.delete}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Dedicated Playback Modal with Official YouTube Embedded Player */}
      {activePlaybackVideo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/85 backdrop-blur-sm animate-in fade-in">
          <div className="relative w-full max-w-3xl bg-slate-900 rounded-2xl shadow-2xl overflow-hidden border border-slate-700 flex flex-col">
            {/* Playback Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-slate-800 border-b border-slate-700 text-white">
              <div className="min-w-0 flex-1 pr-2">
                <h4 className="text-sm font-bold text-white truncate">
                  {activePlaybackVideo.title}
                </h4>
                <p className="text-xs text-slate-400 truncate">
                  {activePlaybackVideo.subject}
                  {activePlaybackVideo.youtubeId ? ` · ID: ${activePlaybackVideo.youtubeId}` : ''}
                </p>
              </div>

              <div className="gps-btn-toolbar">
                {activePlaybackVideo.youtubeUrl && (
                  <a
                    href={activePlaybackVideo.youtubeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="gps-btn gps-btn-sm bg-rose-600 hover:bg-rose-500 text-white"
                  >
                    <ExternalLink size={14} />
                    <span>{t.openInYoutube}</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setActivePlaybackVideo(null)}
                  aria-label="Close Video Player"
                  title="Close"
                  className="gps-btn-icon bg-slate-700 hover:bg-rose-600 text-white"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Embedded Video / YouTube Player */}
            <div className="relative aspect-video w-full bg-black">
              {!activePlaybackVideo.youtubeId &&
              (activePlaybackVideo.videoUrl || activePlaybackVideo.videoDataUrl) ? (
                <video
                  src={activePlaybackVideo.videoUrl || activePlaybackVideo.videoDataUrl}
                  controls
                  autoPlay
                  playsInline
                  className="w-full h-full bg-black"
                />
              ) : (
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${activePlaybackVideo.youtubeId}?autoplay=1&rel=0&modestbranding=1`}
                  title={activePlaybackVideo.title}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              )}
            </div>

            {/* Details Footer */}
            <div className="p-4 bg-slate-800 text-xs text-slate-300 space-y-1">
              <p className="font-semibold text-white">
                {activePlaybackVideo.title}
              </p>
              <p className="text-slate-400">
                {activePlaybackVideo.description || 'Educational video resource for students of Govt Primary School Chambai Kohat.'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Video Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title={editingVideo ? t.editVideo : t.addVideo}
        maxWidth="md"
      >
        <form onSubmit={handleSave} className="space-y-4 text-xs sm:text-sm">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              {t.youtubeUrl} *
            </label>
            <input
              type="text"
              required
              value={formData.youtubeUrl}
              onChange={(e) => {
                setFormData({ ...formData, youtubeUrl: e.target.value });
                setUrlError('');
              }}
              placeholder="https://www.youtube.com/watch?v=..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:outline-none"
            />
            <p className="text-[11px] text-slate-500 mt-1">{t.youtubeUrlHint}</p>
            {urlError && (
              <p className="text-[11px] text-rose-600 font-semibold mt-1 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{urlError}</span>
              </p>
            )}
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              {t.videoTitle}
            </label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              placeholder="e.g. Class 5 Fractions Explained"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-rose-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                {t.selectClass} *
              </label>
              <select
                value={formData.classId}
                onChange={(e) => setFormData({ ...formData, classId: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-rose-500 bg-white"
              >
                {classes.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                {t.subject} *
              </label>
              <input
                type="text"
                required
                value={formData.subject}
                onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                placeholder="Math, Science, Urdu..."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-rose-500"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              {t.description}
            </label>
            <textarea
              rows={2}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Brief summary of topic..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-rose-500"
            />
          </div>

          <div className="gps-btn-row pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsAddModalOpen(false)}
              className="gps-btn bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300/80"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              className="gps-btn bg-rose-600 hover:bg-rose-500 active:bg-rose-700 text-white shadow-sm"
            >
              {t.save}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!videoToDelete}
        onClose={() => setVideoToDelete(null)}
        onConfirm={handleDelete}
        title={t.delete}
        message={t.deleteVideoConfirm}
        currentLang={resolvedLang}
      />
    </div>
  );
};
