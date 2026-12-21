import React, { useState, useRef } from 'react';
import {
  Plus,
  Trash2,
  Printer,
  Upload,
  FileText,
  Search,
  Edit3,
  Check,
  X,
  FolderInput,
  ExternalLink,
} from 'lucide-react';
import {
  ActiveScreen,
  AppCustomizationSettings,
  CustomModuleDefinition,
  CustomModuleRecordItem,
} from '../../types';
import { StorageService } from '../../services/storage';
import { printHtmlDocument } from '../../services/printAndFileService';
import { RenderModuleIcon } from '../common/MonochromeIcons';
import {
  resolveIconByKey,
  SubModulesHostBanner,
  ModuleManagerModal,
  saveModuleDeletion,
} from '../common/ModuleManagerModal';
import { DateFormatter } from '../../utils/dateFormatter';
import { FormattedDateInput } from '../common/FormattedDateInput';

interface CustomUserModuleScreenProps {
  moduleId: ActiveScreen;
  lang: 'en' | 'ur';
  onNavigate: (screen: ActiveScreen) => void;
  onBack: () => void;
}

export const CustomUserModuleScreen: React.FC<CustomUserModuleScreenProps> = ({
  moduleId,
  lang,
  onNavigate,
  onBack,
}) => {
  const [customization, setCustomization] = useState<AppCustomizationSettings>(() =>
    StorageService.getCustomization()
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [isAddingRecord, setIsAddingRecord] = useState(false);
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);

  // Record Form State
  const [recTitle, setRecTitle] = useState('');
  const [recCategory, setRecCategory] = useState('General Record');
  const [recDate, setRecDate] = useState(() => DateFormatter.todayIso());
  const [recRefNo, setRecRefNo] = useState('');
  const [recDesc, setRecDesc] = useState('');
  const [recAttachmentName, setRecAttachmentName] = useState('');
  const [recAttachmentUrl, setRecAttachmentUrl] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Module Manager Modal State
  const [managerOpen, setManagerOpen] = useState(false);
  const [managerTab, setManagerTab] = useState<'create' | 'move' | 'delete'>('move');

  React.useEffect(() => {
    const refresh = () => setCustomization(StorageService.getCustomization());
    window.addEventListener('gps-customization-updated', refresh);
    return () => window.removeEventListener('gps-customization-updated', refresh);
  }, []);

  const customMod: CustomModuleDefinition | undefined = (
    customization.customModules || []
  ).find((m) => m.id === moduleId);

  if (!customMod) {
    return (
      <div className="p-6 text-center space-y-3">
        <p className="text-sm font-black text-slate-700">Module not found or was deleted.</p>
        <button
          type="button"
          onClick={onBack}
          className="gps-btn bg-emerald-600 hover:bg-emerald-500 text-white mx-auto"
        >
          Back to Previous Screen
        </button>
      </div>
    );
  }

  const records = customMod.records || [];
  const filteredRecords = records.filter((r) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      r.title.toLowerCase().includes(q) ||
      r.category.toLowerCase().includes(q) ||
      r.description.toLowerCase().includes(q) ||
      (r.referenceNo || '').toLowerCase().includes(q)
    );
  });

  const resetForm = () => {
    setRecTitle('');
    setRecCategory('General Record');
    setRecDate(DateFormatter.todayIso());
    setRecRefNo('');
    setRecDesc('');
    setRecAttachmentName('');
    setRecAttachmentUrl('');
    setEditingRecordId(null);
    setIsAddingRecord(false);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRecAttachmentName(file.name);
        setRecAttachmentUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveRecord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recTitle.trim()) return;

    const newItem: CustomModuleRecordItem = {
      id: editingRecordId || `rec_${Date.now()}`,
      title: recTitle.trim(),
      category: recCategory.trim() || 'General Record',
      date: recDate,
      referenceNo: recRefNo.trim() || undefined,
      description: recDesc.trim(),
      attachmentName: recAttachmentName || undefined,
      attachmentDataUrl: recAttachmentUrl || undefined,
      createdAt: new Date().toISOString(),
    };

    const nextRecords = editingRecordId
      ? records.map((r) => (r.id === editingRecordId ? newItem : r))
      : [newItem, ...records];

    const nextCustomMods = (customization.customModules || []).map((m) =>
      m.id === moduleId ? { ...m, records: nextRecords } : m
    );

    const updated: AppCustomizationSettings = {
      ...customization,
      customModules: nextCustomMods,
    };

    StorageService.saveCustomization(updated);
    setCustomization(updated);
    resetForm();
  };

  const handleEditRecord = (item: CustomModuleRecordItem) => {
    setEditingRecordId(item.id);
    setRecTitle(item.title);
    setRecCategory(item.category);
    setRecDate(item.date);
    setRecRefNo(item.referenceNo || '');
    setRecDesc(item.description);
    setRecAttachmentName(item.attachmentName || '');
    setRecAttachmentUrl(item.attachmentDataUrl || '');
    setIsAddingRecord(true);
  };

  const handleDeleteRecord = (recId: string) => {
    const nextRecords = records.filter((r) => r.id !== recId);
    const nextCustomMods = (customization.customModules || []).map((m) =>
      m.id === moduleId ? { ...m, records: nextRecords } : m
    );
    const updated: AppCustomizationSettings = {
      ...customization,
      customModules: nextCustomMods,
    };
    StorageService.saveCustomization(updated);
    setCustomization(updated);
  };

  const handlePrintModuleRecords = () => {
    const rowsHtml = filteredRecords
      .map(
        (r, i) => `
        <tr>
          <td style="padding:8px;border:1px solid #cbd5e1;text-align:center;font-weight:700;">${
            i + 1
          }</td>
          <td style="padding:8px;border:1px solid #cbd5e1;font-weight:700;">${r.title}</td>
          <td style="padding:8px;border:1px solid #cbd5e1;">${r.category}</td>
          <td style="padding:8px;border:1px solid #cbd5e1;">${r.referenceNo || '—'}</td>
          <td style="padding:8px;border:1px solid #cbd5e1;">${DateFormatter.format(r.date)}</td>
          <td style="padding:8px;border:1px solid #cbd5e1;">${r.description || '—'}</td>
        </tr>
      `
      )
      .join('');

    const html = `
      <div style="font-family:sans-serif;padding:16px;">
        <h2 style="margin:0 0 4px 0;color:#065f46;">Govt. Primary School Chambai Kohat (EMIS: 16454)</h2>
        <h3 style="margin:0 0 12px 0;color:#0f172a;">Module Register: ${customMod.en} (${
      customMod.ur
    })</h3>
        <table style="width:100%;border-collapse:collapse;font-size:12px;">
          <thead>
            <tr style="background:#0f172a;color:#ffffff;">
              <th style="padding:8px;border:1px solid #cbd5e1;">S.No</th>
              <th style="padding:8px;border:1px solid #cbd5e1;text-align:left;">Title</th>
              <th style="padding:8px;border:1px solid #cbd5e1;text-align:left;">Category</th>
              <th style="padding:8px;border:1px solid #cbd5e1;text-align:left;">Ref No</th>
              <th style="padding:8px;border:1px solid #cbd5e1;text-align:left;">Date</th>
              <th style="padding:8px;border:1px solid #cbd5e1;text-align:left;">Details</th>
            </tr>
          </thead>
          <tbody>
            ${
              rowsHtml ||
              '<tr><td colspan="6" style="padding:14px;text-align:center;">No records entered yet.</td></tr>'
            }
          </tbody>
        </table>
      </div>
    `;

    printHtmlDocument(`${customMod.en} - Register`, html);
  };

  const handleDeleteCurrentModule = () => {
    const updated = saveModuleDeletion(customization, moduleId, false);
    setCustomization(updated);
    onBack();
  };

  const DefaultIcon = resolveIconByKey(customMod.iconKey);

  return (
    <div className="space-y-3.5 pb-10">
      {/* Sub-Modules Moved Inside This Custom Module */}
      <SubModulesHostBanner
        parentModuleId={moduleId}
        parentTitle={customMod.en}
        lang={lang}
        onNavigate={onNavigate}
      />

      <div className="px-3.5 space-y-3.5">
        {/* Custom Module Hero Header */}
        <div
          style={{
            background: `linear-gradient(135deg, ${customMod.gradientFrom} 0%, ${customMod.gradientTo} 100%)`,
          }}
          className="rounded-3xl p-4 text-white shadow-lg space-y-3"
        >
          <div className="gps-module-header">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-12 h-12 rounded-2xl bg-white text-black flex items-center justify-center shadow-md shrink-0">
                <RenderModuleIcon
                  moduleKey={customMod.customKey}
                  DefaultIcon={DefaultIcon}
                  size={26}
                  className="text-black"
                />
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-[10px] font-black uppercase tracking-wider bg-black/25 px-2 py-0.5 rounded-md">
                  Custom School Module
                </span>
                <h2 className="text-lg font-black tracking-tight truncate mt-0.5">
                  {lang === 'ur' ? customMod.ur : customMod.en}
                </h2>
                <p className="text-xs font-semibold opacity-90 truncate">
                  {customMod.desc}
                </p>
              </div>
            </div>

            <div className="gps-btn-toolbar">
              <button
                type="button"
                onClick={() => {
                  setManagerTab('move');
                  setManagerOpen(true);
                }}
                className="gps-btn gps-btn-sm bg-black/30 hover:bg-black/45 text-white"
                title="Move this module into another module"
              >
                <FolderInput size={16} />
                <span>Move</span>
              </button>

              <button
                type="button"
                onClick={handleDeleteCurrentModule}
                className="gps-btn gps-btn-sm bg-rose-600 hover:bg-rose-700 text-white"
                title="Delete this module"
              >
                <Trash2 size={16} />
                <span>Delete</span>
              </button>
            </div>
          </div>

          {/* Action Toolbar */}
          <div className="gps-btn-grid pt-1">
            <button
              type="button"
              onClick={() => {
                setEditingRecordId(null);
                setIsAddingRecord((prev) => !prev);
              }}
              className="gps-btn bg-white text-slate-900 hover:bg-slate-100 shadow-sm"
            >
              <Plus size={16} />
              <span>{lang === 'ur' ? '+ نیا ریکارڈ شامل کریں' : '+ Add New Record'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrintModuleRecords}
              className="gps-btn bg-black/30 hover:bg-black/45 text-white"
            >
              <Printer size={16} />
              <span>{lang === 'ur' ? 'پرنٹ / پی ڈی ایف' : 'Print / PDF'}</span>
            </button>
          </div>
        </div>

        {/* Add / Edit Record Form */}
        {isAddingRecord && (
          <form
            onSubmit={handleSaveRecord}
            className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-black text-slate-900">
                {editingRecordId ? 'Edit Module Record' : 'Add New Record to Module'}
              </h3>
              <button
                type="button"
                onClick={resetForm}
                className="gps-btn-icon bg-slate-100 hover:bg-slate-200 text-slate-600"
                aria-label="Close form"
              >
                <X size={16} />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Record Title / Subject *
                </label>
                <input
                  type="text"
                  required
                  value={recTitle}
                  onChange={(e) => setRecTitle(e.target.value)}
                  placeholder="Enter title or student/staff name"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Category / Type
                </label>
                <input
                  type="text"
                  value={recCategory}
                  onChange={(e) => setRecCategory(e.target.value)}
                  placeholder="e.g. Official, Register, Event"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Reference / Serial No
                </label>
                <input
                  type="text"
                  value={recRefNo}
                  onChange={(e) => setRecRefNo(e.target.value)}
                  placeholder="Optional reference number"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Date
                </label>
                <FormattedDateInput
                  value={recDate}
                  onChange={setRecDate}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Description / Remarks
              </label>
              <textarea
                rows={2}
                value={recDesc}
                onChange={(e) => setRecDesc(e.target.value)}
                placeholder="Write complete record details..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
              />
            </div>

            {/* File / Image / PDF Attachment */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
              <input
                ref={fileInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.webp,.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.ttf"
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="gps-btn gps-btn-sm bg-slate-900 hover:bg-slate-800 text-white"
              >
                <Upload size={16} />
                <span>Upload File / Photo / PDF</span>
              </button>
              {recAttachmentName && (
                <span className="text-[11px] font-bold text-emerald-700 truncate max-w-[200px]">
                  Attached: {recAttachmentName}
                </span>
              )}
            </div>

            <div className="gps-btn-row">
              <button
                type="button"
                onClick={resetForm}
                className="gps-btn bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="gps-btn bg-emerald-600 hover:bg-emerald-500 text-white"
              >
                <Check size={16} />
                <span>Save Record</span>
              </button>
            </div>
          </form>
        )}

        {/* Search Bar */}
        <div className="relative">
          <Search
            size={15}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              lang === 'ur'
                ? 'ریکارڈ تلاش کریں...'
                : `Search records in ${customMod.en}...`
            }
            className="w-full pl-9 pr-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs font-semibold text-slate-800 shadow-2xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        {/* Records List */}
        {filteredRecords.length === 0 ? (
          <div className="bg-white rounded-2xl p-6 text-center border border-slate-200/80 space-y-2">
            <FileText size={28} className="mx-auto text-slate-400" />
            <p className="text-xs font-black text-slate-700">
              No records added to {customMod.en} yet.
            </p>
            <p className="text-[11px] text-slate-500">
              Click "+ Add New Record" above to add entries, documents, or photos, or manage sub-modules from Other → Create Module / Move Module.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredRecords.map((rec) => (
              <div
                key={rec.id}
                className="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-2xs space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs text-slate-500 font-semibold">
                      <span>{rec.category}</span>
                      <span> · </span>
                      <span>{DateFormatter.format(rec.date)}</span>
                      {rec.referenceNo && (
                        <>
                          <span> · </span>
                          <span>Ref: {rec.referenceNo}</span>
                        </>
                      )}
                    </div>
                    <h4 className="text-sm font-black text-slate-900 mt-0.5">
                      {rec.title}
                    </h4>
                  </div>

                  <div className="gps-icon-bar shrink-0">
                    <button
                      type="button"
                      onClick={() => handleEditRecord(rec)}
                      className="gps-btn-icon bg-slate-100 hover:bg-slate-200 text-slate-700"
                      title="Edit Record"
                      aria-label="Edit Record"
                    >
                      <Edit3 size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteRecord(rec.id)}
                      className="gps-btn-icon bg-rose-50 hover:bg-rose-100 text-rose-600 border-rose-200"
                      title="Delete Record"
                      aria-label="Delete Record"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>

                {rec.description && (
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {rec.description}
                  </p>
                )}

                {rec.attachmentDataUrl && (
                  <div className="pt-1">
                    {rec.attachmentDataUrl.startsWith('data:image/') ? (
                      <img
                        src={rec.attachmentDataUrl}
                        alt={rec.attachmentName || rec.title}
                        className="w-full max-h-48 object-cover rounded-xl border border-slate-200"
                      />
                    ) : (
                      <a
                        href={rec.attachmentDataUrl}
                        download={rec.attachmentName || 'attachment'}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-black"
                      >
                        <ExternalLink size={13} />
                        <span>Open Attachment: {rec.attachmentName}</span>
                      </a>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <ModuleManagerModal
        isOpen={managerOpen}
        onClose={() => setManagerOpen(false)}
        initialTab={managerTab}
        defaultTargetLocation={moduleId}
        preselectedModuleId={moduleId}
        lang={lang}
        customization={customization}
        onUpdated={(next) => setCustomization(next)}
      />
    </div>
  );
};
