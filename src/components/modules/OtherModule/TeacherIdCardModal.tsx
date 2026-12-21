import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Download,
  Edit3,
  Eye,
  Printer,
  QrCode,
  Save,
  X,
} from 'lucide-react';
import { StaffMember } from '../../../types';
import { StorageService } from '../../../services/storage';
import {
  buildBarcodeSvg,
  buildTeacherIdCardHtmlAsync,
  buildTeacherQrPayload,
  generateColoredTeacherQrDataUrlAsync,
  resolveStaffAvatarSrc,
} from '../../../services/teacherIdCardService';
import {
  buildOfficialPrintHtml,
  executeIframePrint,
  exportVisualHtmlToPdf,
  printHtmlDocument,
} from '../../../services/printAndFileService';
import { useOverlayBackHandler } from '../../../services/navigationGuardService';
import { FormattedDateInput } from '../../common/FormattedDateInput';
import { DateFormatter } from '../../../utils/dateFormatter';

interface TeacherIdCardModalProps {
  isOpen: boolean;
  staff: StaffMember | null;
  onClose: () => void;
  onSaved?: (updated: StaffMember) => void;
  lang?: 'en' | 'ur';
}

export const TeacherIdCardModal: React.FC<TeacherIdCardModalProps> = ({
  isOpen,
  staff,
  onClose,
  onSaved,
  lang = 'en',
}) => {
  const [draft, setDraft] = useState<Partial<StaffMember>>({});
  const [isEditing, setIsEditing] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrPayload, setQrPayload] = useState<string>('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  useOverlayBackHandler(isOpen, onClose, 'teacher_id_card_modal');

  useEffect(() => {
    if (!isOpen || !staff) return;
    setDraft({
      name: staff.name || '',
      fatherName: staff.fatherName || '',
      designation: staff.designation || 'PST',
      bps: staff.bps ?? 14,
      personalNo: staff.personalNo || '',
      cnic: staff.cnic || '',
      dob: staff.dob || '',
      joiningDate: staff.joiningDate || '',
      qualification: staff.qualification || '',
      contactNo: staff.contactNo || staff.phone || '',
      officePhone: staff.officePhone || '0922-000000',
      idMark: staff.idMark || 'Nil',
      bloodGroup: staff.bloodGroup || '',
      address: staff.address || 'Chambai, District Kohat',
    });
    setIsEditing(false);
    setStatusMessage(null);
  }, [isOpen, staff]);

  const mergedStaff: StaffMember | null = useMemo(() => {
    if (!staff) return null;
    const combined: StaffMember = {
      ...staff,
      ...draft,
      bps: Number(draft.bps ?? staff.bps ?? 14),
      contactNo: draft.contactNo ?? staff.contactNo ?? staff.phone ?? '',
      phone: draft.contactNo ?? staff.phone ?? staff.contactNo ?? '',
    };
    combined.qrToken = buildTeacherQrPayload({
      id: combined.id,
      personalNo: combined.personalNo,
    });
    return combined;
  }, [staff, draft]);

  useEffect(() => {
    let active = true;
    if (!isOpen || !mergedStaff) return;
    const token = mergedStaff.qrToken || buildTeacherQrPayload(mergedStaff);
    setQrPayload(token);
    generateColoredTeacherQrDataUrlAsync(token)
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [isOpen, mergedStaff?.id, mergedStaff?.personalNo, mergedStaff?.qrToken]);

  if (!isOpen || !staff || !mergedStaff) return null;

  const avatarSrc = resolveStaffAvatarSrc(mergedStaff, '#05583a');
  const personalNo = (mergedStaff.personalNo || '00000000').trim();
  const frontBarcodeDataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    buildBarcodeSvg(personalNo, 230, 28)
  )}`;
  const backBarcodeDataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    buildBarcodeSvg(`${personalNo}|16454|${mergedStaff.id}`, 340, 32)
  )}`;

  const showNotice = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 3500);
  };

  const handleSaveToStaff = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const updated: StaffMember = {
      ...mergedStaff,
      name: (mergedStaff.name || '').trim() || staff.name,
      fatherName: (mergedStaff.fatherName || '').trim(),
      designation: (mergedStaff.designation || 'PST').trim(),
      bps: Number(mergedStaff.bps) || 14,
      personalNo: (mergedStaff.personalNo || '').trim(),
      cnic: (mergedStaff.cnic || '').trim(),
      dob: (mergedStaff.dob || '').trim(),
      joiningDate: (mergedStaff.joiningDate || '').trim(),
      qualification: (mergedStaff.qualification || '').trim(),
      contactNo: (mergedStaff.contactNo || '').trim(),
      phone: (mergedStaff.contactNo || '').trim(),
      officePhone: (mergedStaff.officePhone || '').trim(),
      idMark: (mergedStaff.idMark || '').trim(),
      bloodGroup: (mergedStaff.bloodGroup || '').trim(),
      address: (mergedStaff.address || '').trim(),
      qrToken: buildTeacherQrPayload({
        id: mergedStaff.id,
        personalNo: mergedStaff.personalNo || '',
      }),
    };
    StorageService.saveStaff(updated);
    onSaved?.(updated);
    setIsEditing(false);
    showNotice(
      lang === 'ur'
        ? 'استاد کارڈ کی معلومات محفوظ ہو گئیں!'
        : 'Staff ID Card details saved to centralized Staff Database!'
    );
  };

  const handlePrintPreview = async () => {
    const { html } = await buildTeacherIdCardHtmlAsync(mergedStaff);
    printHtmlDocument(
      `Teacher Service ID Card — ${mergedStaff.name}`,
      html,
      'portrait',
      false,
      'Staff Data/Staff ID Cards'
    );
  };

  const handleDirectPrint = async () => {
    const { html } = await buildTeacherIdCardHtmlAsync(mergedStaff);
    const fullHtml = buildOfficialPrintHtml(
      `Teacher Service ID Card — ${mergedStaff.name}`,
      html,
      'portrait',
      false
    );
    executeIframePrint(fullHtml, `Teacher ID Card — ${mergedStaff.name}`);
    showNotice('Sent Teacher ID Card to print!');
  };

  const handleSavePdf = async () => {
    setIsExporting(true);
    try {
      const { html } = await buildTeacherIdCardHtmlAsync(mergedStaff);
      const safeName = `${(mergedStaff.name || 'Teacher').replace(/[^a-zA-Z0-9_-]/g, '_')}_Service_ID_Card.pdf`;
      const res = await exportVisualHtmlToPdf(
        `Teacher Service ID Card — ${mergedStaff.name}`,
        html,
        {
          orientation: 'portrait',
          includeHeader: false,
          customFileName: safeName,
          subFolder: 'Staff Data/Staff ID Cards',
          moduleName: 'Staff Data',
        }
      );
      showNotice(`Saved ID Card PDF: ${res.fileName}`);
    } catch {
      showNotice('Could not generate PDF. Try Print Preview instead.');
    } finally {
      setIsExporting(false);
    }
  };

  const detailRows: Array<[string, string]> = [
    ["Father's Name:", mergedStaff.fatherName || '—'],
    ['CNIC No:', mergedStaff.cnic || '—'],
    ['Date of Birth:', DateFormatter.format(mergedStaff.dob)],
    ['Date of Appt:', DateFormatter.format(mergedStaff.joiningDate)],
    ['Qualification:', mergedStaff.qualification || '—'],
    ['Mobile #', mergedStaff.contactNo || mergedStaff.phone || '—'],
    ['Office #', mergedStaff.officePhone || '0922-000000'],
    ['ID Mark :', mergedStaff.idMark || 'Nil'],
    ['B.Group:', mergedStaff.bloodGroup || '—'],
    ['Address:', mergedStaff.address || 'Chambai, District Kohat'],
  ];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4 animate-fade-in">
      <div className="bg-white w-full max-w-4xl max-h-[94vh] rounded-3xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
        {/* Top Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 bg-[#05583a] text-white shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-[#e6df19] text-[#05583a] shrink-0">
              <CreditCard size={18} />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-black truncate">
                KP Service Identity Card — {mergedStaff.name}
              </h3>
              <p className="text-[11px] text-emerald-100 font-semibold truncate">
                Unique Attendance QR • Front &amp; Back Official Layout (GPS Chambai EMIS 16454)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="gps-btn-icon bg-white/15 hover:bg-white/25 text-white border-white/20 shrink-0"
            aria-label="Close ID Card"
          >
            <X size={16} />
          </button>
        </div>

        {/* Action Toolbar */}
        <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsEditing((prev) => !prev)}
              className={`gps-btn gps-btn-sm ${
                isEditing
                  ? 'bg-amber-100 text-amber-900 border-amber-300'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
              }`}
            >
              <Edit3 size={14} />
              <span>{isEditing ? 'Hide Card Editor' : 'Edit Card Fields'}</span>
            </button>

            <span className="inline-flex items-center gap-1 text-[11px] font-mono bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-1 rounded-xl">
              <QrCode size={13} />
              <span>{qrPayload}</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handlePrintPreview}
              className="gps-btn gps-btn-sm bg-slate-900 hover:bg-slate-800 text-white border-slate-900"
            >
              <Eye size={14} />
              <span>Print Preview</span>
            </button>
            <button
              type="button"
              onClick={handleDirectPrint}
              className="gps-btn gps-btn-sm bg-emerald-700 hover:bg-emerald-600 text-white border-emerald-700"
            >
              <Printer size={14} />
              <span>Print</span>
            </button>
            <button
              type="button"
              disabled={isExporting}
              onClick={handleSavePdf}
              className="gps-btn gps-btn-sm bg-blue-700 hover:bg-blue-600 text-white border-blue-700 disabled:opacity-60"
            >
              <Download size={14} />
              <span>{isExporting ? 'Saving...' : 'Save PDF'}</span>
            </button>
          </div>
        </div>

        {statusMessage && (
          <div className="mx-4 mt-3 bg-emerald-50 border border-emerald-200 text-emerald-900 px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 shrink-0">
            <CheckCircle2 size={15} className="text-emerald-700 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          <div
            className={
              isEditing
                ? 'grid grid-cols-1 lg:grid-cols-12 gap-5 items-start'
                : 'flex justify-center'
            }
          >
            {/* Optional Inline Field Editor */}
            {isEditing && (
              <form
                onSubmit={handleSaveToStaff}
                className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2.5 text-xs"
              >
                <div className="font-black text-slate-900 text-sm pb-1 border-b border-slate-200">
                  Edit ID Card Fields
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-black text-slate-600 mb-0.5">
                      Full Name
                    </label>
                    <input
                      type="text"
                      value={draft.name || ''}
                      onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-600 mb-0.5">
                      Father&apos;s Name
                    </label>
                    <input
                      type="text"
                      value={draft.fatherName || ''}
                      onChange={(e) => setDraft((p) => ({ ...p, fatherName: e.target.value }))}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-600 mb-0.5">
                      Designation
                    </label>
                    <input
                      type="text"
                      value={draft.designation || ''}
                      onChange={(e) => setDraft((p) => ({ ...p, designation: e.target.value }))}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-600 mb-0.5">
                      BPS Scale
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={22}
                      value={draft.bps ?? 14}
                      onChange={(e) => setDraft((p) => ({ ...p, bps: Number(e.target.value) }))}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-600 mb-0.5">
                      Personal No
                    </label>
                    <input
                      type="text"
                      value={draft.personalNo || ''}
                      onChange={(e) => setDraft((p) => ({ ...p, personalNo: e.target.value }))}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-600 mb-0.5">
                      CNIC No
                    </label>
                    <input
                      type="text"
                      value={draft.cnic || ''}
                      onChange={(e) => setDraft((p) => ({ ...p, cnic: e.target.value }))}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-600 mb-0.5">
                      Date of Birth
                    </label>
                    <FormattedDateInput
                      placeholder="dd-MMM-yyyy"
                      value={draft.dob || ''}
                      onChange={(iso) => setDraft((p) => ({ ...p, dob: iso }))}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-600 mb-0.5">
                      Date of Appt
                    </label>
                    <FormattedDateInput
                      placeholder="dd-MMM-yyyy"
                      value={draft.joiningDate || ''}
                      onChange={(iso) => setDraft((p) => ({ ...p, joiningDate: iso }))}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-600 mb-0.5">
                      Qualification
                    </label>
                    <input
                      type="text"
                      value={draft.qualification || ''}
                      onChange={(e) => setDraft((p) => ({ ...p, qualification: e.target.value }))}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-600 mb-0.5">
                      Mobile #
                    </label>
                    <input
                      type="text"
                      value={draft.contactNo || ''}
                      onChange={(e) => setDraft((p) => ({ ...p, contactNo: e.target.value }))}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-600 mb-0.5">
                      Office #
                    </label>
                    <input
                      type="text"
                      value={draft.officePhone || ''}
                      onChange={(e) => setDraft((p) => ({ ...p, officePhone: e.target.value }))}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-600 mb-0.5">
                      ID Mark
                    </label>
                    <input
                      type="text"
                      value={draft.idMark || ''}
                      onChange={(e) => setDraft((p) => ({ ...p, idMark: e.target.value }))}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-600 mb-0.5">
                      Blood Group
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. A+"
                      value={draft.bloodGroup || ''}
                      onChange={(e) => setDraft((p) => ({ ...p, bloodGroup: e.target.value }))}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold bg-white"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-[10px] font-black text-slate-600 mb-0.5">
                      Address
                    </label>
                    <input
                      type="text"
                      value={draft.address || ''}
                      onChange={(e) => setDraft((p) => ({ ...p, address: e.target.value }))}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold bg-white"
                    />
                  </div>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    className="gps-btn gps-btn-sm bg-[#05583a] hover:bg-emerald-800 text-white border-[#05583a] shadow-sm"
                  >
                    <Save size={14} />
                    <span>Save Changes to Staff</span>
                  </button>
                </div>
              </form>
            )}

            {/* Live Front + Back Visual Card Preview matching Teacher_ID_efbaf586.jpg */}
            <div className={isEditing ? 'lg:col-span-7 flex justify-center' : 'w-full flex justify-center'}>
              <div className="w-full max-w-[440px] space-y-4">
                {/* FRONT CARD */}
                <div className="border-2 border-[#05583a] rounded-2xl overflow-hidden bg-white shadow-lg">
                  <div className="bg-[#05583a] px-3 py-2 flex items-center gap-2.5 text-white">
                    <div className="bg-white rounded-md p-1 w-13 h-15 flex flex-col items-center justify-center shrink-0">
                      <img
                        src="/assets/aistudio/20260903_200547_79893d25.png"
                        alt="KPESED"
                        className="w-10 h-10 object-contain"
                      />
                      <span className="text-[7px] font-black text-[#05583a] leading-none mt-0.5">
                        KPESED
                      </span>
                    </div>
                    <div className="text-center flex-1 leading-tight">
                      <div className="text-[11px] sm:text-xs font-black tracking-wide">
                        GOVERNMENT OF KHYBER PAKHTUNKHWA
                      </div>
                      <div className="text-[10px] sm:text-[11px] font-extrabold">
                        ELEMENTARY &amp; SECONDARY EDUCATION
                      </div>
                      <div className="text-[10px] sm:text-[11px] font-extrabold">
                        DEPARTMENT
                      </div>
                    </div>
                  </div>

                  {/* Yellow Stripe */}
                  <div className="h-2 bg-[#e6df19] w-full" />

                  {/* Front Body */}
                  <div className="relative px-3.5 pt-2.5 pb-2 bg-white min-h-[158px]">
                    <img
                      src="/assets/aistudio/Logo_2_ac795569.png"
                      alt=""
                      className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-32 object-contain opacity-10"
                    />
                    <div className="relative z-10 flex justify-between items-start gap-2.5">
                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div className="flex justify-end mb-0.5">
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-[#01411c] text-white text-[9px] font-black">
                            PAK
                          </span>
                        </div>
                        <div className="text-center px-1 pb-1.5">
                          <div className="text-base sm:text-lg font-black text-black leading-tight uppercase break-words">
                            {mergedStaff.name}
                          </div>
                          <div className="text-xs font-extrabold text-slate-900 mt-0.5">
                            {(mergedStaff.designation || 'PST').toUpperCase()} (BPS-
                            {String(mergedStaff.bps ?? 14).padStart(2, '0')})
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 mt-1">
                          <div className="flex flex-col items-center gap-1.5 shrink-0">
                            <div className="w-10 h-7 rounded bg-yellow-500 border border-yellow-700" />
                            <div className="w-6 h-6 rounded-full border border-slate-300 bg-white" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-bold text-slate-900 mb-0.5">
                              Personal # <strong className="tracking-wide">{personalNo}</strong>
                            </div>
                            <img
                              src={frontBarcodeDataUri}
                              alt="Personal Barcode"
                              className="w-full max-w-[205px] h-7 object-fill"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="w-24 shrink-0 text-center">
                        <div className="w-22 h-26 border border-slate-400 bg-slate-50 mx-auto overflow-hidden rounded">
                          <img
                            src={avatarSrc}
                            alt={mergedStaff.name}
                            className="w-full h-full object-cover block"
                          />
                        </div>
                        <div className="text-[8.5px] font-black text-indigo-950 mt-1 leading-tight">
                          District Education Officer
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Bottom Green Band */}
                  <div className="bg-[#05583a] text-white px-3.5 py-1.5 flex items-center justify-between">
                    <span className="text-xs sm:text-sm font-black tracking-wide ml-[18%]">
                      SERVICE IDENTITY CARD
                    </span>
                    <span className="text-[9px] font-bold opacity-95">Issuing Authority</span>
                  </div>
                </div>

                {/* BACK CARD */}
                <div className="border-2 border-[#05583a] rounded-2xl overflow-hidden bg-white shadow-lg">
                  <div className="h-4 bg-[#e6df19] w-full" />

                  <div className="relative px-3.5 pt-2.5 pb-1.5 bg-white">
                    <img
                      src="/assets/aistudio/Logo_2_ac795569.png"
                      alt=""
                      className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-32 object-contain opacity-10"
                    />
                    <div className="relative z-10 flex gap-2.5 items-start">
                      <div className="flex-1 min-w-0 text-[10.5px] leading-snug">
                        {detailRows.map(([lbl, val]) => (
                          <div
                            key={lbl}
                            className="flex items-baseline border-b border-slate-200 py-0.5 gap-1"
                          >
                            <span className="w-20 font-extrabold text-slate-900 shrink-0">
                              {lbl}
                            </span>
                            <span className="font-bold text-slate-800 break-words">{val}</span>
                          </div>
                        ))}
                      </div>

                      <div className="w-25 shrink-0 text-center pt-2">
                        {qrDataUrl ? (
                          <img
                            src={qrDataUrl}
                            alt="Teacher QR"
                            className="w-24 h-24 mx-auto border border-slate-200 rounded-md p-0.5 bg-white block"
                          />
                        ) : (
                          <div className="w-24 h-24 mx-auto border border-slate-200 rounded-md flex items-center justify-center text-[10px] text-slate-400">
                            QR Loading
                          </div>
                        )}
                        <div className="text-[7.5px] font-black text-[#05583a] mt-1">
                          SCAN FOR ATTENDANCE
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="px-3.5 pb-2.5 pt-1 text-center bg-white">
                    <div className="text-[9px] font-extrabold text-slate-900 mb-1">
                      Note: For Information / Verification , Please Contact Distt. Edu. Office ,
                    </div>
                    <img
                      src={backBarcodeDataUri}
                      alt="Verification Barcode"
                      className="w-full h-8 object-fill"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
