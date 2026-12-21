import React, { useEffect, useState } from 'react';
import {
  Phone,
  Mail,
  MapPin,
  Edit3,
  Save,
  X,
  CheckCircle2,
  AlertCircle,
  Building2,
  ShieldAlert,
  ArrowLeft,
} from 'lucide-react';
import { SchoolAboutData } from '../../types';
import { StorageService } from '../../services/storage';
import { SchoolSocialLinksCard } from '../common/SchoolSocialLinksCard';

interface ContactModuleProps {
  lang: 'en' | 'ur';
  onBack?: () => void;
}

export const ContactModule: React.FC<ContactModuleProps> = ({ lang, onBack }) => {
  const [aboutData, setAboutData] = useState<SchoolAboutData>(() =>
    StorageService.getSchoolAbout()
  );
  const [profile, setProfile] = useState(() => StorageService.getResolvedSchoolProfile());
  const [isEditing, setIsEditing] = useState(false);
  const [draftPhone, setDraftPhone] = useState(aboutData.phoneNo || '');
  const [draftSos, setDraftSos] = useState(aboutData.sosNo || '');
  const [draftEmail, setDraftEmail] = useState(aboutData.email || '');
  const [draftAddress, setDraftAddress] = useState(
    aboutData.schoolAddress || aboutData.mohallaName || ''
  );
  const [draftContactNote, setDraftContactNote] = useState(
    aboutData.contactInformation || ''
  );
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const syncFromStorage = () => {
    const latest = StorageService.getSchoolAbout();
    setAboutData(latest);
    setProfile(StorageService.getResolvedSchoolProfile());
    if (!isEditing) {
      setDraftPhone(latest.phoneNo || '');
      setDraftSos(latest.sosNo || '');
      setDraftEmail(latest.email || '');
      setDraftAddress(latest.schoolAddress || latest.mohallaName || '');
      setDraftContactNote(latest.contactInformation || '');
    }
  };

  useEffect(() => {
    const onUpdate = () => syncFromStorage();
    window.addEventListener('gps-school-about-updated', onUpdate);
    window.addEventListener('gps-customization-updated', onUpdate);
    return () => {
      window.removeEventListener('gps-school-about-updated', onUpdate);
      window.removeEventListener('gps-customization-updated', onUpdate);
    };
  }, [isEditing]);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3600);
  };

  const handleSaveContact = () => {
    const cleanPhone = draftPhone.trim();
    const cleanSos = draftSos.trim();
    const cleanEmail = draftEmail.trim();
    const cleanAddress = draftAddress.trim();

    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      showToast('Please enter a valid email address.', 'error');
      return;
    }

    const updated: SchoolAboutData = {
      ...aboutData,
      phoneNo: cleanPhone || aboutData.phoneNo,
      sosNo: cleanSos || aboutData.sosNo,
      email: cleanEmail || aboutData.email,
      schoolAddress: cleanAddress || aboutData.schoolAddress,
      mohallaName: cleanAddress || aboutData.mohallaName,
      contactInformation: draftContactNote.trim() || aboutData.contactInformation,
    };

    StorageService.saveSchoolAbout(updated);
    setAboutData(updated);
    setProfile(StorageService.getResolvedSchoolProfile());
    setIsEditing(false);
    showToast(
      lang === 'ur'
        ? 'رابطہ کی تفصیلات کامیابی سے محفوظ ہو گئیں!'
        : 'Contact information updated and synced across app!'
    );
  };

  const sanitizedTel = (num: string) => num.replace(/[^\d+]/g, '');

  return (
    <div
      data-testid="contact-module-screen"
      dir={lang === 'ur' ? 'rtl' : 'ltr'}
      className="p-3.5 space-y-4 pb-8 animate-fade-in"
    >
      {/* Synchronized School Header */}
      <div className="bg-gradient-to-r from-emerald-950 via-teal-900 to-slate-900 rounded-3xl p-4 text-white shadow-lg border border-emerald-700/40 gps-module-header">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={profile.logoUrl}
              alt={profile.schoolName}
              className="w-14 h-14 rounded-2xl object-contain bg-white/95 p-1 border-2 border-amber-300 shadow-md shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[10px] font-black uppercase tracking-widest bg-emerald-500/25 text-emerald-200 border border-emerald-400/30 px-2 py-0.5 rounded-full">
                  EMIS: {profile.emisCode}
                </span>
                <span className="text-[10px] font-bold text-amber-300">
                  DDO: {aboutData.ddoCode}
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-black tracking-tight truncate mt-1">
                {lang === 'ur' ? 'رابطہ اور سوشل لنکس' : 'School Contact & Social Links'}
              </h2>
              <p className="text-xs text-emerald-100/90 font-semibold truncate">
                {profile.schoolFullTitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="w-8 h-8 rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
                aria-label="Back"
              >
                <ArrowLeft size={15} />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (isEditing) {
                  setIsEditing(false);
                } else {
                  setDraftPhone(aboutData.phoneNo || '');
                  setDraftSos(aboutData.sosNo || '');
                  setDraftEmail(aboutData.email || '');
                  setDraftAddress(aboutData.schoolAddress || aboutData.mohallaName || '');
                  setDraftContactNote(aboutData.contactInformation || '');
                  setIsEditing(true);
                }
              }}
              className="px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              {isEditing ? <X size={14} /> : <Edit3 size={14} />}
              <span>{isEditing ? (lang === 'ur' ? 'منسوخ' : 'Cancel') : lang === 'ur' ? 'ترمیم' : 'Edit'}</span>
            </button>
          </div>
        </div>
      </div>

      {toast && (
        <div
          className={`px-4 py-2.5 rounded-2xl flex items-center gap-2 text-xs font-black border ${
            toast.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-300 dark:border-rose-700 text-rose-800 dark:text-rose-200'
              : 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle size={16} className="shrink-0" />
          ) : (
            <CheckCircle2 size={16} className="shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Primary Contact Card */}
      <div className="bg-white/95 dark:bg-slate-900/90 rounded-3xl p-4 border border-slate-200 dark:border-slate-700 shadow-sm space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
          <Building2 size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
          <div className="min-w-0">
            <h3 className="text-sm font-black text-slate-900 dark:text-white">
              {lang === 'ur' ? 'سرکاری رابطہ کی تفصیلات' : 'Official School Contact Details'}
            </h3>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {aboutData.department}
            </p>
          </div>
        </div>

        {isEditing ? (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-black text-slate-700 dark:text-slate-200 mb-1">
                  {lang === 'ur' ? 'فون نمبر' : 'Primary Phone Number'}
                </label>
                <input
                  type="tel"
                  value={draftPhone}
                  onChange={(e) => setDraftPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-black text-slate-700 dark:text-slate-200 mb-1">
                  {lang === 'ur' ? 'ایمرجنسی / متبادل نمبر' : 'Emergency / SOS Phone'}
                </label>
                <input
                  type="tel"
                  value={draftSos}
                  onChange={(e) => setDraftSos(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-black text-slate-700 dark:text-slate-200 mb-1">
                  {lang === 'ur' ? 'ای میل ایڈریس' : 'Official Email'}
                </label>
                <input
                  type="email"
                  value={draftEmail}
                  onChange={(e) => setDraftEmail(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-black text-slate-700 dark:text-slate-200 mb-1">
                  {lang === 'ur' ? 'اسکول کا پتہ' : 'School Address'}
                </label>
                <input
                  type="text"
                  value={draftAddress}
                  onChange={(e) => setDraftAddress(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-bold"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-black text-slate-700 dark:text-slate-200 mb-1">
                {lang === 'ur' ? 'رابطہ نوٹ' : 'Contact Note / Office Hours'}
              </label>
              <textarea
                rows={2}
                value={draftContactNote}
                onChange={(e) => setDraftContactNote(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-semibold"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-black cursor-pointer"
              >
                {lang === 'ur' ? 'منسوخ' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleSaveContact}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
              >
                <Save size={14} />
                <span>{lang === 'ur' ? 'محفوظ کریں' : 'Save Contact'}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-xs text-slate-600 dark:text-slate-300 font-semibold leading-relaxed">
              {aboutData.contactInformation}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <a
                href={`tel:${sanitizedTel(profile.phoneNo)}`}
                className="flex items-center gap-3 p-3 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors"
              >
                <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <Phone size={18} />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                    {lang === 'ur' ? 'اسکول فون' : 'Primary Phone (Tap to Call)'}
                  </div>
                  <div className="text-sm font-black text-slate-900 dark:text-white truncate">
                    {profile.phoneNo}
                  </div>
                </div>
              </a>

              <a
                href={`tel:${sanitizedTel(profile.sosNo)}`}
                className="flex items-center gap-3 p-3 rounded-2xl bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 hover:bg-amber-100 dark:hover:bg-amber-900/50 transition-colors"
              >
                <div className="w-10 h-10 rounded-xl bg-amber-600 text-white flex items-center justify-center shrink-0">
                  <ShieldAlert size={18} />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-300">
                    {lang === 'ur' ? 'ایمرجنسی رابطہ' : 'SOS / Secondary Phone'}
                  </div>
                  <div className="text-sm font-black text-slate-900 dark:text-white truncate">
                    {profile.sosNo}
                  </div>
                </div>
              </a>

              <a
                href={`mailto:${profile.email}`}
                className="flex items-center gap-3 p-3 rounded-2xl bg-sky-50/80 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 hover:bg-sky-100 dark:hover:bg-sky-900/50 transition-colors"
              >
                <div className="w-10 h-10 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0">
                  <Mail size={18} />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-black uppercase tracking-wider text-sky-700 dark:text-sky-300">
                    {lang === 'ur' ? 'آفیشل ای میل' : 'Official Email'}
                  </div>
                  <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-white truncate">
                    {profile.email}
                  </div>
                </div>
              </a>

              <div className="flex items-center gap-3 p-3 rounded-2xl bg-rose-50/70 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800">
                <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0">
                  <MapPin size={18} />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-black uppercase tracking-wider text-rose-700 dark:text-rose-300">
                    {lang === 'ur' ? 'اسکول کا پتہ' : 'School Location / Address'}
                  </div>
                  <div className="text-xs font-black text-slate-900 dark:text-white">
                    {profile.schoolAddress}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Shared 4 Official Social Links Card */}
        <SchoolSocialLinksCard lang={lang} onShowToast={showToast} />
      </div>
    </div>
  );
};
