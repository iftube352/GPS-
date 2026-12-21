import React, { useState, useEffect, useRef } from 'react';
import {
  Plus,
  Search,
  Printer,
  Edit3,
  Trash2,
  Upload,
  X,
  Phone,
  Eye,
  Download,
  FileText,
  CreditCard,
  ShieldCheck,
} from 'lucide-react';
import { Staff, StaffCategoryOption, StaffDesignationOption } from '../../types';
import { StorageService, isChowkidarStaff } from '../../services/storage';
import { OFFICIAL_SIX_CLASSES, getClassHexColor, getClassMetaByIdOrName } from '../../utils/classColors';
import {
  printHtmlDocument,
  readFileAsDataUrl,
  exportAndSaveRealPdf,
  exportAndSaveWordDoc,
} from '../../services/printAndFileService';
import { ViewModeToggle, useViewMode } from '../common/ViewModeToggle';
import { useModuleBottomActions } from '../common/GlobalBottomActionBar';
import { UniversalFilePicker } from '../common/UniversalFilePicker';
import { useOverlayBackHandler } from '../../services/navigationGuardService';
import { TeacherIdCardModal } from './OtherModule/TeacherIdCardModal';
import {
  buildTeacherQrPayload,
  getOfflineStaffAvatarDataUrl,
  resolveStaffAvatarSrc,
} from '../../services/teacherIdCardService';
import { FormattedDateInput } from '../common/FormattedDateInput';
import { DateFormatter } from '../../utils/dateFormatter';

interface StaffDirectoryModuleProps {
  lang: 'en' | 'ur';
}

const FOUR_STAFF_CATEGORIES: StaffCategoryOption[] = [
  'Head Teacher',
  'Focal Person',
  'Other',
  'Chowkidar',
];

const DESIGNATION_OPTIONS: StaffDesignationOption[] = [
  'PSHT',
  'SPST',
  'PST',
  'Chowkidar',
];

/**
 * PART 8: DEPARTMENT & STAFF DATA MODULE
 * - Removes "Assigned Subject" field completely
 * - Replaces faculty/category options with: Head Teacher, Focal Person, Other, Chowkidar
 * - Redesigns Staff Cards following Image 005:
 *   Circular staff photo at top, Full Name, Designation immediately below name (PSHT, SPST, PST, Chowkidar),
 *   remaining details below, and bottom solid bar using the assigned class HEX color from Image 004
 *   (or neutral #475569 for unassigned staff).
 */
export const StaffDirectoryModule: React.FC<StaffDirectoryModuleProps> = ({ lang }) => {
  const [staffList, setStaffList] = useState<Staff[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [viewMode, setViewMode] = useViewMode('staff_directory', 'grid');

  // Add / Edit Form State (No Assigned Subject field)
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingStaff, setEditingStaff] = useState<Staff | null>(null);
  const [personalNo, setPersonalNo] = useState('');
  const [name, setName] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [designation, setDesignation] = useState<string>('PST');
  const [bps, setBps] = useState<number>(14);
  const [staffCategory, setStaffCategory] = useState<StaffCategoryOption>('Other');
  const [qualification, setQualification] = useState('M.A / B.Ed');
  const [cnic, setCnic] = useState('14301-0000000-1');
  const [contactNo, setContactNo] = useState('0333-0000000');
  const [joiningDate, setJoiningDate] = useState('2018-09-01');
  const [classTeacherOf, setClassTeacherOf] = useState<string>('');
  const [dob, setDob] = useState('');
  const [officePhone, setOfficePhone] = useState('0922-000000');
  const [idMark, setIdMark] = useState('Nil');
  const [bloodGroup, setBloodGroup] = useState('');
  const [address, setAddress] = useState('Chambai, District Kohat');
  const [photoUrl, setPhotoUrl] = useState('');
  const photoInputRef = useRef<HTMLInputElement>(null);

  const [viewingStaff, setViewingStaff] = useState<Staff | null>(null);
  const [deletingStaff, setDeletingStaff] = useState<Staff | null>(null);
  const [idCardStaff, setIdCardStaff] = useState<Staff | null>(null);

  useOverlayBackHandler(showFormModal, () => setShowFormModal(false), 'staff_form_modal');
  useOverlayBackHandler(Boolean(viewingStaff), () => setViewingStaff(null), 'staff_view_modal');
  useOverlayBackHandler(Boolean(deletingStaff), () => setDeletingStaff(null), 'staff_delete_modal');

  const refresh = () => {
    setStaffList(StorageService.getStaff());
  };

  useEffect(() => {
    refresh();
    window.addEventListener('gps-staff-updated', refresh);
    return () => window.removeEventListener('gps-staff-updated', refresh);
  }, []);

  const isFormChowkidar = isChowkidarStaff({ designation, staffCategory });

  const filteredStaff = staffList.filter((s) => {
    const matchesSearch =
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.designation.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.personalNo.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.staffCategory || '').toLowerCase().includes(searchQuery.toLowerCase());

    const matchesCat =
      categoryFilter === 'ALL' || (s.staffCategory || 'Other') === categoryFilter;

    return matchesSearch && matchesCat;
  });

  const openAddModal = () => {
    setEditingStaff(null);
    setPersonalNo(`1049${Math.floor(1000 + Math.random() * 8999)}`);
    setName('');
    setFatherName('');
    setDesignation('PST');
    setBps(14);
    setStaffCategory('Other');
    setQualification('M.A / B.Ed');
    setCnic('14301-');
    setContactNo('0333-');
    setJoiningDate(DateFormatter.todayIso());
    setClassTeacherOf('c-1');
    setDob('');
    setOfficePhone('0922-000000');
    setIdMark('Nil');
    setBloodGroup('');
    setAddress('Chambai, District Kohat');
    setPhotoUrl('');
    setShowFormModal(true);
  };

  const openEditModal = (st: Staff) => {
    setEditingStaff(st);
    setPersonalNo(st.personalNo);
    setName(st.name);
    setFatherName(st.fatherName || '');
    setDesignation(st.designation);
    setBps(st.bps || 14);
    setStaffCategory(st.staffCategory || 'Other');
    setQualification(st.qualification);
    setCnic(st.cnic);
    setContactNo(st.contactNo || st.phone || '');
    setJoiningDate(st.joiningDate);
    setClassTeacherOf(st.classTeacherOf || '');
    setDob(st.dob || '');
    setOfficePhone(st.officePhone || '0922-000000');
    setIdMark(st.idMark || 'Nil');
    setBloodGroup(st.bloodGroup || '');
    setAddress(st.address || 'Chambai, District Kohat');
    setPhotoUrl(st.photoUrl && !st.photoUrl.includes('unsplash.com') ? st.photoUrl : '');
    setShowFormModal(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await readFileAsDataUrl(file, 'Staff Data/Staff Photos', 'Staff Data');
      setPhotoUrl(res.dataUrl);
    } catch {
      // ignore
    }
  };

  const handleSaveStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const chowkidar = isChowkidarStaff({ designation, staffCategory });
    const staffId = editingStaff ? editingStaff.id : `sf-${Date.now()}`;
    const record: Staff = {
      ...(editingStaff || {}),
      id: staffId,
      personalNo: personalNo.trim(),
      name: name.trim(),
      fatherName: fatherName.trim(),
      designation: designation.trim(),
      bps: Number(bps) || (chowkidar ? 3 : 14),
      staffCategory: chowkidar ? 'Chowkidar' : staffCategory,
      qualification: qualification.trim(),
      cnic: cnic.trim(),
      contactNo: contactNo.trim(),
      phone: contactNo.trim(),
      joiningDate,
      dob: dob.trim(),
      officePhone: officePhone.trim(),
      idMark: idMark.trim(),
      bloodGroup: bloodGroup.trim(),
      address: address.trim(),
      qrToken: buildTeacherQrPayload({ id: staffId, personalNo: personalNo.trim() }),
      // MODULE 03 Special Chowkidar Rule: Chowkidar is never assigned a class
      classTeacherOf: chowkidar ? undefined : (classTeacherOf || undefined),
      assignedClasses: chowkidar ? [] : (classTeacherOf ? [classTeacherOf] : []),
      photoUrl,
      status: editingStaff?.status || 'Active',
    };

    if (editingStaff) {
      StorageService.updateStaff(record);
    } else {
      StorageService.addStaff(record);
    }
    refresh();
    setShowFormModal(false);
  };

  const handleOpenTeacherIdCard = (member: Staff) => {
    setIdCardStaff(member);
  };

  const handleConfirmDelete = () => {
    if (!deletingStaff) return;
    StorageService.deleteStaff(deletingStaff.id);
    setDeletingStaff(null);
    refresh();
  };

  const buildStaffRegisterTableHtml = () => {
    const rows = filteredStaff
      .map((s, idx) => {
        const clsName = s.classTeacherOf
          ? getClassMetaByIdOrName(s.classTeacherOf).displayName
          : 'Unassigned';
        return `
          <tr>
            <td>${idx + 1}</td>
            <td>${s.personalNo}</td>
            <td><strong>${s.name}</strong></td>
            <td>${s.fatherName}</td>
            <td><strong>${s.designation}</strong> (BPS-${s.bps})</td>
            <td>${s.staffCategory}</td>
            <td>${s.qualification}</td>
            <td><strong>${clsName}</strong></td>
            <td>${s.contactNo}</td>
          </tr>
        `;
      })
      .join('');

    return `
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Personal No</th>
            <th>Full Name</th>
            <th>Father Name</th>
            <th>Designation</th>
            <th>Role / Category</th>
            <th>Qualification</th>
            <th>Assigned Class</th>
            <th>Contact</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    `;
  };

  const handlePrintStaffRegister = () => {
    printHtmlDocument(
      'Official Department & Staff Directory Register — GPS Chambai Kohat',
      buildStaffRegisterTableHtml(),
      true,
      true,
      'Staff Data/PDF Records'
    );
  };

  useModuleBottomActions(
    'staff',
    [
      {
        id: 'add_staff',
        label: 'Add Staff',
        labelUr: 'نیا اسٹاف',
        icon: <Plus size={15} />,
        variant: 'primary',
        onClick: openAddModal,
      },
      {
        id: 'print_staff',
        label: 'Print',
        labelUr: 'پرنٹ',
        icon: <Printer size={15} />,
        variant: 'warning',
        onClick: handlePrintStaffRegister,
      },
      {
        id: 'pdf_staff',
        label: 'PDF',
        labelUr: 'پی ڈی ایف',
        icon: <Download size={15} />,
        variant: 'info',
        onClick: () =>
          exportAndSaveRealPdf(
            'Official Department & Staff Directory — GPS Chambai Kohat',
            buildStaffRegisterTableHtml(),
            'landscape',
            'Staff Data/PDF Records',
            'Staff Data'
          ),
      },
      {
        id: 'word_staff',
        label: 'Word',
        labelUr: 'ورڈ',
        icon: <FileText size={15} />,
        variant: 'secondary',
        onClick: () =>
          exportAndSaveWordDoc(
            'Official Department & Staff Directory — GPS Chambai Kohat',
            buildStaffRegisterTableHtml(),
            'landscape',
            'Staff Data/Staff Documents',
            'Staff Data'
          ),
      },
    ],
    [filteredStaff.length, viewMode]
  );

  return (
    <div className="p-3.5 space-y-4 pb-8 animate-fade-in">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-blue-700 to-indigo-800 rounded-3xl p-4 text-white shadow-lg gps-module-header">
        <div className="min-w-0">
          <span className="text-[10px] font-black uppercase tracking-widest bg-black/20 px-2.5 py-0.5 rounded-full">
            KP E&SED HRIS • {staffList.length} Staff Members
          </span>
          <h2 className="text-lg font-black tracking-tight mt-1 break-words">
            {lang === 'ur' ? 'اسٹاف ڈیٹا اور اساتذہ' : 'Department & Staff Data'}
          </h2>
          <p className="text-[11px] text-white/90 font-semibold">
            Head Teacher • Focal Person • Other • Chowkidar
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ViewModeToggle mode={viewMode} onChange={setViewMode} lang={lang} dark />
          <UniversalFilePicker
            category="all"
            targetFolder="Staff Data/Staff Documents"
            moduleName="Staff Data"
            compact
            lang={lang}
          />
        </div>
      </div>

      {/* Search & Category Filter */}
      <div className="space-y-2">
        <div className="relative">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search staff by name, designation (PSHT/SPST/PST/Chowkidar), or P.No..."
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-2xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="gps-btn-grid-compact">
          <button
            type="button"
            onClick={() => setCategoryFilter('ALL')}
            className={`gps-btn gps-btn-sm ${
              categoryFilter === 'ALL'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            All Staff ({staffList.length})
          </button>
          {FOUR_STAFF_CATEGORIES.map((cat) => (
            <button
              type="button"
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`gps-btn gps-btn-sm ${
                categoryFilter === cat
                  ? 'bg-blue-700 text-white shadow-xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* PART 8.2 & 8.3: STAFF CARDS (Grid View vs Compact Horizontal List View) */}
      <div
        className={
          viewMode === 'grid'
            ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-12 pt-8'
            : 'space-y-2.5'
        }
      >
        {filteredStaff.map((member) => {
          const chowkidar = isChowkidarStaff(member);
          const hasAssignedClass = !chowkidar && Boolean(member.classTeacherOf);
          const bottomBarHex = hasAssignedClass
            ? getClassHexColor(member.classTeacherOf)
            : '#475569';
          const assignedClassLabel = chowkidar
            ? 'Security / Support Staff (No Class)'
            : hasAssignedClass
            ? getClassMetaByIdOrName(member.classTeacherOf).displayName
            : 'Unassigned / General Duty';

          if (viewMode === 'list') {
            return (
              <div
                key={member.id}
                className="bg-white rounded-2xl p-3 shadow-sm border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                style={{ borderLeftWidth: '5px', borderLeftColor: bottomBarHex }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={resolveStaffAvatarSrc(member, bottomBarHex)}
                    alt={member.name}
                    className="w-12 h-12 rounded-full object-cover border-2 shrink-0"
                    style={{ borderColor: bottomBarHex }}
                  />
                  <div className="min-w-0">
                    <h3 className="text-sm font-black text-slate-950 uppercase truncate">
                      {member.name}
                    </h3>
                    <p
                      className="text-[11px] font-extrabold uppercase truncate"
                      style={{ color: bottomBarHex }}
                    >
                      {member.designation} (BPS-{member.bps}) • {member.staffCategory}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-600 font-semibold mt-0.5">
                      <span>P.No: {member.personalNo}</span>
                      <span>• {assignedClassLabel}</span>
                      <span>• {member.contactNo}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                  <button
                    onClick={() => handleOpenTeacherIdCard(member)}
                    className="gps-btn gps-btn-sm bg-emerald-600 hover:bg-emerald-500 text-white"
                    title="KP Service ID Card & QR"
                  >
                    <CreditCard size={13} />
                    <span>ID Card</span>
                  </button>
                  <button
                    onClick={() => setViewingStaff(member)}
                    className="gps-btn-icon bg-slate-100 hover:bg-slate-200 text-slate-700"
                    title="View Details"
                  >
                    <Eye size={14} />
                  </button>
                  <button
                    onClick={() => openEditModal(member)}
                    className="gps-btn-icon bg-slate-100 hover:bg-slate-200 text-slate-700"
                    title="Edit Staff"
                  >
                    <Edit3 size={14} />
                  </button>
                  <button
                    onClick={() => setDeletingStaff(member)}
                    className="gps-btn-icon bg-rose-50 hover:bg-rose-100 text-rose-600"
                    title="Delete Staff"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          }

          return (
            <div
              key={member.id}
              className="relative bg-white rounded-[24px] pt-14 pb-0 shadow-lg border border-slate-200/90 flex flex-col justify-between text-center transition-transform hover:-translate-y-0.5"
            >
              {/* Protruding Circular Staff Photo at Top (Image 005) */}
              <div className="absolute -top-9 left-1/2 -translate-x-1/2 w-24 h-24 rounded-full bg-white p-1.5 shadow-xl border border-slate-200">
                <img
                  src={resolveStaffAvatarSrc(member, bottomBarHex)}
                  alt={member.name}
                  className="w-full h-full rounded-full object-cover"
                />
              </div>

              {/* Card Body (Image 005) */}
              <div className="px-5 pb-4 pt-3 space-y-2.5">
                <div>
                  <h3 className="text-base font-black text-slate-950 uppercase tracking-tight">
                    {member.name}
                  </h3>
                  <p
                    className="text-xs font-extrabold uppercase tracking-wider mt-0.5"
                    style={{ color: bottomBarHex }}
                  >
                    {member.designation} (BPS-{member.bps}) • {member.staffCategory}
                  </p>
                </div>

                {/* Standardized Icon-Only Action Row (40x40px, centered, zero overlap with avatar) */}
                <div className="gps-icon-bar justify-center pt-0.5">
                  <button
                    type="button"
                    onClick={() => handleOpenTeacherIdCard(member)}
                    className="gps-btn-icon bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200/80"
                    aria-label="Open Teacher ID Card & QR"
                    title="Teacher ID Card & QR"
                  >
                    <CreditCard size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewingStaff(member)}
                    className="gps-btn-icon bg-slate-100 hover:bg-slate-200 text-slate-600 border-slate-200/80"
                    aria-label="View Details"
                    title="View Details"
                  >
                    <Eye size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(member)}
                    className="gps-btn-icon bg-slate-100 hover:bg-slate-200 text-slate-600 border-slate-200/80"
                    aria-label="Edit Staff"
                    title="Edit Staff"
                  >
                    <Edit3 size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingStaff(member)}
                    className="gps-btn-icon bg-rose-50 hover:bg-rose-100 text-rose-600 border-rose-200/80"
                    aria-label="Delete Staff"
                    title="Delete Staff"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>

                <div className="text-[11px] text-slate-600 font-semibold leading-relaxed text-left bg-slate-50 rounded-xl p-3 border border-slate-100 space-y-1">
                  <div>
                    <strong className="text-slate-800">Personal No:</strong> {member.personalNo}
                  </div>
                  <div>
                    <strong className="text-slate-800">Qualification:</strong>{' '}
                    {member.qualification}
                  </div>
                  {!chowkidar ? (
                    <div>
                      <strong className="text-slate-800">Assigned Class:</strong>{' '}
                      <span className="font-black" style={{ color: bottomBarHex }}>
                        {assignedClassLabel}
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1 text-slate-700 font-bold">
                      <ShieldCheck size={12} className="text-slate-600 shrink-0" />
                      <span>Security / Non-Teaching Duty (No Class)</span>
                    </div>
                  )}
                  <div className="flex items-center gap-1">
                    <Phone size={11} className="text-slate-400" />
                    <span>{member.contactNo}</span>
                  </div>
                </div>
              </div>

              {/* Bottom Solid Color Bar matching Assigned Class HEX Color */}
              <div
                className="h-9 w-full rounded-b-[23px] flex items-center justify-between px-4 text-[10px] font-black uppercase tracking-wider"
                style={{
                  backgroundColor: bottomBarHex,
                  color: bottomBarHex === '#FFC000' ? '#0F172A' : '#FFFFFF',
                }}
              >
                <span className="truncate">{assignedClassLabel}</span>
                <span>{chowkidar ? 'SECURITY' : bottomBarHex}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add / Edit Staff Modal (No Assigned Subject field) */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveStaff}
            className="bg-white w-full max-w-lg rounded-3xl p-5 shadow-2xl border border-slate-200 space-y-3 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-black text-slate-900">
                {editingStaff ? 'Edit Staff Member' : 'Add Staff Member'}
              </h3>
              <button
                type="button"
                onClick={() => setShowFormModal(false)}
                aria-label="Close modal"
                title="Close"
                className="gps-btn-icon bg-slate-100 hover:bg-slate-200 text-slate-600"
              >
                <X size={16} />
              </button>
            </div>

            {/* Staff Photo Upload */}
            <div className="flex items-center gap-3.5 p-3 rounded-2xl bg-slate-50 border border-slate-200">
              <img
                src={photoUrl?.trim() ? photoUrl : getOfflineStaffAvatarDataUrl(name || 'Staff')}
                alt="Staff"
                className="w-14 h-14 rounded-full object-cover border-2 border-blue-600 shrink-0"
              />
              <div>
                <input
                  ref={photoInputRef}
                  type="file"
                  accept=".jpg,.jpeg,.png"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  className="gps-btn gps-btn-sm bg-blue-700 hover:bg-blue-600 text-white"
                >
                  <Upload size={14} />
                  <span>Upload Staff Photo</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  Father Name
                </label>
                <input
                  type="text"
                  required
                  value={fatherName}
                  onChange={(e) => setFatherName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  Designation
                </label>
                <select
                  value={designation}
                  onChange={(e) => {
                    const nextDes = e.target.value;
                    setDesignation(nextDes);
                    if (nextDes === 'Chowkidar') {
                      setStaffCategory('Chowkidar');
                      setClassTeacherOf('');
                      setBps(3);
                    } else if (staffCategory === 'Chowkidar') {
                      setStaffCategory('Other');
                    }
                  }}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                >
                  {DESIGNATION_OPTIONS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  Category (Part 8.1)
                </label>
                <select
                  value={staffCategory}
                  onChange={(e) => {
                    const nextCat = e.target.value as StaffCategoryOption;
                    setStaffCategory(nextCat);
                    if (nextCat === 'Chowkidar') {
                      setDesignation('Chowkidar');
                      setClassTeacherOf('');
                      setBps(3);
                    }
                  }}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                >
                  {FOUR_STAFF_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  BPS Scale
                </label>
                <input
                  type="number"
                  value={bps}
                  onChange={(e) => setBps(Number(e.target.value))}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {/* MODULE 03 Special Chowkidar Rule: Hide/Disable Class Assignment when Chowkidar */}
              {isFormChowkidar ? (
                <div className="p-2.5 rounded-xl bg-slate-100 border border-slate-300 flex flex-col justify-center">
                  <span className="text-[10px] font-black uppercase text-slate-600 flex items-center gap-1">
                    <ShieldCheck size={12} className="text-slate-700" />
                    Class Assignment Disabled
                  </span>
                  <span className="text-[11px] font-bold text-slate-700 mt-0.5">
                    Chowkidar is non-teaching staff — no class required.
                  </span>
                </div>
              ) : (
                <div>
                  <label className="block text-[11px] font-black text-slate-700 mb-1">
                    Assigned Class (Controls Bottom Color Bar)
                  </label>
                  <select
                    value={classTeacherOf}
                    onChange={(e) => setClassTeacherOf(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                  >
                    <option value="">Unassigned</option>
                    {OFFICIAL_SIX_CLASSES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.displayName} ({c.urduName})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  Personal Number
                </label>
                <input
                  type="text"
                  value={personalNo}
                  onChange={(e) => setPersonalNo(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[10px] font-black text-slate-700 mb-1">
                  Qualification
                </label>
                <input
                  type="text"
                  value={qualification}
                  onChange={(e) => setQualification(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[10px] font-black text-slate-700 mb-1">
                  CNIC Number
                </label>
                <input
                  type="text"
                  value={cnic}
                  onChange={(e) => setCnic(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[10px] font-black text-slate-700 mb-1">
                  Contact No
                </label>
                <input
                  type="text"
                  value={contactNo}
                  onChange={(e) => setContactNo(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[10px] font-black text-slate-700 mb-1">
                  Date of Birth
                </label>
                <FormattedDateInput
                  placeholder="dd-MMM-yyyy"
                  value={dob}
                  onChange={setDob}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[10px] font-black text-slate-700 mb-1">
                  ID Mark
                </label>
                <input
                  type="text"
                  value={idMark}
                  onChange={(e) => setIdMark(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[10px] font-black text-slate-700 mb-1">
                  Blood Group
                </label>
                <input
                  type="text"
                  placeholder="A+"
                  value={bloodGroup}
                  onChange={(e) => setBloodGroup(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-black text-slate-700 mb-1">
                  Office Phone
                </label>
                <input
                  type="text"
                  value={officePhone}
                  onChange={(e) => setOfficePhone(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[10px] font-black text-slate-700 mb-1">
                  Address
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                />
              </div>
            </div>

            <div className="gps-btn-row pt-2">
              <button
                type="button"
                onClick={() => setShowFormModal(false)}
                className="gps-btn bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300/80"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="gps-btn bg-blue-700 hover:bg-blue-600 text-white shadow-md"
              >
                Save Staff Member
              </button>
            </div>
          </form>
        </div>
      )}

      {/* View Staff Details Modal */}
      {viewingStaff && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl overflow-hidden shadow-2xl border border-slate-200">
            <div
              className="p-5 text-white flex items-center justify-between gap-2"
              style={{
                backgroundColor: viewingStaff.classTeacherOf
                  ? getClassHexColor(viewingStaff.classTeacherOf)
                  : '#475569',
              }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={resolveStaffAvatarSrc(viewingStaff)}
                  alt={viewingStaff.name}
                  className="w-16 h-16 rounded-full object-cover border-2 border-white bg-white shrink-0"
                />
                <div className="min-w-0">
                  <h3 className="text-lg font-black truncate">{viewingStaff.name}</h3>
                  <p className="text-xs font-bold opacity-95 truncate">
                    {viewingStaff.designation} (BPS-{viewingStaff.bps}) •{' '}
                    {viewingStaff.staffCategory}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewingStaff(null)}
                aria-label="Close Staff Details"
                title="Close"
                className="gps-btn-icon bg-black/20 hover:bg-black/30 text-white"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-4 space-y-2 text-xs">
              <div>
                <strong>Father Name:</strong> {viewingStaff.fatherName}
              </div>
              <div>
                <strong>Personal Number:</strong> {viewingStaff.personalNo}
              </div>
              <div>
                <strong>Qualification:</strong> {viewingStaff.qualification}
              </div>
              <div>
                <strong>CNIC:</strong> {viewingStaff.cnic}
              </div>
              <div>
                <strong>Contact:</strong> {viewingStaff.contactNo}
              </div>
              <div>
                <strong>Joining Date:</strong> {DateFormatter.format(viewingStaff.joiningDate)}
              </div>
              <div>
                <strong>Assigned Class:</strong>{' '}
                {viewingStaff.classTeacherOf
                  ? getClassMetaByIdOrName(viewingStaff.classTeacherOf).displayName
                  : 'Unassigned'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingStaff && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-3xl p-5 shadow-2xl border border-slate-200 space-y-4">
            <h4 className="text-base font-black text-slate-900">Confirm Staff Deletion</h4>
            <p className="text-xs text-slate-600 font-semibold">
              Are you sure you want to delete <strong>{deletingStaff.name}</strong> (
              {deletingStaff.designation})?
            </p>
            <div className="gps-btn-row">
              <button
                type="button"
                onClick={() => setDeletingStaff(null)}
                className="gps-btn bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300/80"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="gps-btn bg-rose-600 hover:bg-rose-500 text-white"
              >
                Delete Staff
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Official KP Service Identity Card & QR Modal */}
      <TeacherIdCardModal
        isOpen={Boolean(idCardStaff)}
        staff={idCardStaff}
        onClose={() => setIdCardStaff(null)}
        onSaved={() => refresh()}
        lang={lang}
      />
    </div>
  );
};
