import React, { useState, useEffect, useMemo, useRef, useId } from 'react';
import { Search, X, ChevronRight, UserRound, IdCard } from 'lucide-react';
import { ActiveScreen, Student } from '../../types';
import { StorageService } from '../../services/storage';
import { getClassHexColor } from '../../utils/classColors';
import { getAdmissionClassDisplayName } from '../../utils/studentAgeAndFormat';

export const OPEN_STUDENT_DETAIL_ID_KEY = 'gps_open_student_detail_id';
export const OPEN_STUDENT_DETAIL_TAB_KEY = 'gps_open_student_detail_tab';
export const OPEN_STUDENT_DETAIL_EVENT = 'gps-open-student-detail';

interface HomeStudentFloatingSearchProps {
  lang: 'en' | 'ur';
  isDarkTheme: boolean;
  onNavigate: (screen: ActiveScreen) => void;
}

const MAX_DROPDOWN_RESULTS = 8;
const MAX_QUICK_RESULTS = 5;

function getStudentInitials(name: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
}

function renderHighlightedText(text: string, query: string): React.ReactNode {
  const cleanQuery = query.trim();
  if (!cleanQuery || !text) return text;
  const lowerText = text.toLowerCase();
  const lowerQuery = cleanQuery.toLowerCase();
  const matchIndex = lowerText.indexOf(lowerQuery);
  if (matchIndex === -1) return text;

  const before = text.slice(0, matchIndex);
  const match = text.slice(matchIndex, matchIndex + cleanQuery.length);
  const after = text.slice(matchIndex + cleanQuery.length);

  return (
    <>
      {before}
      <mark className="bg-emerald-100 dark:bg-emerald-900/60 text-emerald-900 dark:text-emerald-200 rounded px-0.5 font-bold">
        {match}
      </mark>
      {after}
    </>
  );
}

export const HomeStudentFloatingSearch: React.FC<HomeStudentFloatingSearchProps> = ({
  lang,
  isDarkTheme,
  onNavigate,
}) => {
  const [students, setStudents] = useState<Student[]>(() => StorageService.getStudents());
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  useEffect(() => {
    const syncStudents = () => {
      setStudents(StorageService.getStudents());
    };
    syncStudents();
    window.addEventListener('gps-students-updated', syncStudents);
    window.addEventListener('storage', syncStudents);
    return () => {
      window.removeEventListener('gps-students-updated', syncStudents);
      window.removeEventListener('storage', syncStudents);
    };
  }, []);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const searchResult = useMemo(() => {
    const trimmed = query.trim().toLowerCase();

    if (!trimmed) {
      const quickList = [...students]
        .sort((a, b) => {
          const aArch = a.isArchived ? 1 : 0;
          const bArch = b.isArchived ? 1 : 0;
          if (aArch !== bArch) return aArch - bArch;
          return (a.name || '').localeCompare(b.name || '');
        })
        .slice(0, MAX_QUICK_RESULTS);

      return {
        items: quickList,
        totalMatches: students.length,
        isQuickList: true,
      };
    }

    const scored: Array<{ student: Student; score: number }> = [];

    for (const st of students) {
      const idLower = (st.id || '').toLowerCase();
      const admLower = (st.admissionNo || '').toLowerCase();
      const rollLower = (st.rollNo || '').toLowerCase();
      const nameLower = (st.name || '').toLowerCase();
      const fatherLower = (st.fatherName || '').toLowerCase();
      const urduNameLower = (st.urduData?.nameUr || '').toLowerCase();
      const romanNameLower = (st.urduData?.romanUrduName || '').toLowerCase();

      let score = 0;

      if (idLower === trimmed || admLower === trimmed || rollLower === trimmed) {
        score = 100;
      } else if (
        idLower.startsWith(trimmed) ||
        admLower.startsWith(trimmed) ||
        rollLower.startsWith(trimmed)
      ) {
        score = 85;
      } else if (nameLower === trimmed) {
        score = 80;
      } else if (nameLower.startsWith(trimmed)) {
        score = 70;
      } else if (nameLower.includes(trimmed)) {
        score = 55;
      } else if (
        idLower.includes(trimmed) ||
        admLower.includes(trimmed) ||
        rollLower.includes(trimmed)
      ) {
        score = 50;
      } else if (
        fatherLower.includes(trimmed) ||
        urduNameLower.includes(trimmed) ||
        romanNameLower.includes(trimmed)
      ) {
        score = 35;
      }

      if (score > 0) {
        if (st.isArchived) {
          score -= 10;
        }
        scored.push({ student: st, score });
      }
    }

    scored.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return (a.student.name || '').localeCompare(b.student.name || '');
    });

    return {
      items: scored.slice(0, MAX_DROPDOWN_RESULTS).map((entry) => entry.student),
      totalMatches: scored.length,
      isQuickList: false,
    };
  }, [students, query]);

  useEffect(() => {
    if (activeIndex >= searchResult.items.length) {
      setActiveIndex(searchResult.items.length > 0 ? 0 : -1);
    }
  }, [searchResult.items.length, activeIndex]);

  useEffect(() => {
    if (activeIndex < 0 || !listRef.current) return;
    const optionEl = listRef.current.querySelector<HTMLElement>(
      `[data-option-index="${activeIndex}"]`
    );
    optionEl?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  const handleSelectStudent = (student: Student, tab: 'id_card' | 'profile' = 'id_card') => {
    try {
      sessionStorage.setItem(OPEN_STUDENT_DETAIL_ID_KEY, student.id);
      sessionStorage.setItem(OPEN_STUDENT_DETAIL_TAB_KEY, tab);
    } catch {
      // Ignore storage quota/privacy restrictions
    }
    setIsOpen(false);
    setActiveIndex(-1);
    setQuery('');
    onNavigate('admission_students_record');
    window.dispatchEvent(
      new CustomEvent(OPEN_STUDENT_DETAIL_EVENT, {
        detail: { studentId: student.id, tab },
      })
    );
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setIsOpen(true);
      setActiveIndex(searchResult.items.length > 0 ? 0 : -1);
      e.preventDefault();
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (searchResult.items.length === 0) return;
      setActiveIndex((prev) => (prev + 1) % searchResult.items.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (searchResult.items.length === 0) return;
      setActiveIndex((prev) =>
        prev <= 0 ? searchResult.items.length - 1 : prev - 1
      );
    } else if (e.key === 'Enter') {
      if (isOpen && searchResult.items.length > 0) {
        e.preventDefault();
        const target =
          activeIndex >= 0 && activeIndex < searchResult.items.length
            ? searchResult.items[activeIndex]
            : searchResult.items[0];
        if (target) handleSelectStudent(target, 'id_card');
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
      setActiveIndex(-1);
      inputRef.current?.blur();
    }
  };

  const placeholderText =
    lang === 'ur'
      ? 'طالب علم تلاش کریں (نام، آئی ڈی، داخلہ نمبر)...'
      : 'Quick find student by ID, Admission #, or Name...';

  return (
    <div
      ref={containerRef}
      data-testid="home-floating-student-search"
      className="sticky top-1.5 z-30 w-full"
    >
      <div
        className={`relative flex items-center min-h-[44px] rounded-2xl border backdrop-blur-md transition-all duration-200 ${
          isDarkTheme
            ? 'bg-slate-900/92 border-slate-700/90 text-slate-100 shadow-[0_8px_24px_-6px_rgba(0,0,0,0.55)] focus-within:border-emerald-400 focus-within:ring-2 focus-within:ring-emerald-500/25'
            : 'bg-white/95 border-slate-200/90 text-slate-900 shadow-[0_8px_24px_-6px_rgba(15,23,42,0.14)] focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-600/15'
        }`}
      >
        <div
          className={`pl-3.5 pr-2 flex items-center justify-center shrink-0 pointer-events-none ${
            isDarkTheme ? 'text-emerald-400' : 'text-emerald-700'
          }`}
        >
          <Search size={18} strokeWidth={2.2} />
        </div>

        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={
            isOpen && activeIndex >= 0 ? `${listboxId}-opt-${activeIndex}` : undefined
          }
          aria-label={
            lang === 'ur'
              ? 'نام یا آئی ڈی سے طالب علم تلاش کریں'
              : 'Search students by ID or name'
          }
          data-testid="home-student-search-input"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
            setActiveIndex(0);
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={placeholderText}
          className={`w-full min-h-[44px] py-2 pr-2 bg-transparent text-[13.5px] sm:text-sm font-medium outline-none truncate ${
            isDarkTheme
              ? 'text-slate-100 placeholder:text-slate-400'
              : 'text-slate-900 placeholder:text-slate-500'
          }`}
        />

        {query.trim().length > 0 ? (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setActiveIndex(-1);
              inputRef.current?.focus();
            }}
            aria-label={lang === 'ur' ? 'تلاش صاف کریں' : 'Clear search'}
            className={`mr-1.5 min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center shrink-0 transition-colors ${
              isDarkTheme
                ? 'text-slate-400 hover:text-slate-100 hover:bg-slate-800'
                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <X size={16} />
          </button>
        ) : (
          <span
            className={`hidden sm:inline-flex items-center pr-3.5 text-[11px] font-semibold shrink-0 whitespace-nowrap select-none ${
              isDarkTheme ? 'text-slate-400' : 'text-slate-400'
            }`}
          >
            {students.length} {lang === 'ur' ? 'طلبہ' : 'students'}
          </span>
        )}
      </div>

      {/* Autocomplete Dropdown */}
      {isOpen && (
        <div
          id={listboxId}
          ref={listRef}
          role="listbox"
          data-testid="home-student-search-dropdown"
          className={`absolute left-0 right-0 mt-1.5 rounded-2xl border overflow-hidden z-40 transition-all ${
            isDarkTheme
              ? 'bg-slate-900/98 border-slate-700/90 text-slate-100 shadow-[0_18px_40px_-8px_rgba(0,0,0,0.68)]'
              : 'bg-white/98 border-slate-200/95 text-slate-900 shadow-[0_18px_40px_-8px_rgba(15,23,42,0.22)]'
          } backdrop-blur-md`}
        >
          {/* Dropdown Header */}
          <div
            className={`px-3.5 py-2 border-b flex items-center justify-between gap-2 text-[11px] font-semibold ${
              isDarkTheme
                ? 'border-slate-800 text-slate-400 bg-slate-950/50'
                : 'border-slate-100 text-slate-500 bg-slate-50/80'
            }`}
          >
            <span className="truncate">
              {searchResult.isQuickList
                ? lang === 'ur'
                  ? 'فوری طالب علم فہرست — نام یا آئی ڈی لکھیں'
                  : 'Quick Students — Type ID, Admission #, or Name'
                : lang === 'ur'
                ? `${searchResult.totalMatches} نتائج ملے`
                : `${searchResult.totalMatches} ${
                    searchResult.totalMatches === 1 ? 'student' : 'students'
                  } found`}
            </span>
            {!searchResult.isQuickList && searchResult.totalMatches > MAX_DROPDOWN_RESULTS && (
              <span className="shrink-0">
                {lang === 'ur'
                  ? `پہلے ${MAX_DROPDOWN_RESULTS}`
                  : `Top ${MAX_DROPDOWN_RESULTS}`}
              </span>
            )}
          </div>

          {searchResult.items.length === 0 ? (
            <div className="px-4 py-6 text-center">
              <p
                className={`text-sm font-semibold ${
                  isDarkTheme ? 'text-slate-200' : 'text-slate-800'
                }`}
              >
                {query.trim()
                  ? lang === 'ur'
                    ? `"${query.trim()}" کے لیے کوئی طالب علم نہیں ملا`
                    : `No student found for "${query.trim()}"`
                  : lang === 'ur'
                  ? 'ابھی کوئی طالب علم ریکارڈ موجود نہیں'
                  : 'No student records available yet'}
              </p>
              <p
                className={`mt-1 text-xs ${
                  isDarkTheme ? 'text-slate-400' : 'text-slate-500'
                }`}
              >
                {lang === 'ur'
                  ? 'طالب علم کے نام، والد کے نام، رول نمبر، داخلہ نمبر یا آئی ڈی سے تلاش کریں۔'
                  : 'Try searching by student name, father name, admission number, roll number, or ID.'}
              </p>
            </div>
          ) : (
            <div className="max-h-[340px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
              {searchResult.items.map((st, idx) => {
                const isActive = idx === activeIndex;
                const classColor = getClassHexColor(st.classId);
                const classLabel =
                  getAdmissionClassDisplayName(st.classId) || st.className || 'Class';
                const photoSrc = st.photoUrl || st.avatarUrl || '';

                return (
                  <div
                    key={st.id}
                    id={`${listboxId}-opt-${idx}`}
                    role="option"
                    aria-selected={isActive}
                    data-option-index={idx}
                    data-testid={`home-search-result-${st.id}`}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                    }}
                    onClick={() => handleSelectStudent(st, 'id_card')}
                    className={`group px-3 py-2.5 min-h-[58px] flex items-center justify-between gap-2.5 cursor-pointer transition-colors ${
                      isActive
                        ? isDarkTheme
                          ? 'bg-emerald-950/60'
                          : 'bg-emerald-50/90'
                        : isDarkTheme
                        ? 'hover:bg-slate-800/75'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      {/* Rounded-square student photo / initials with class color border */}
                      <div
                        className="w-10 h-10 rounded-xl overflow-hidden shrink-0 flex items-center justify-center font-bold text-xs shadow-xs"
                        style={{
                          border: `2px solid ${classColor}`,
                          backgroundColor: photoSrc
                            ? isDarkTheme
                              ? '#1e293b'
                              : '#f8fafc'
                            : `${classColor}22`,
                          color: classColor,
                        }}
                      >
                        {photoSrc ? (
                          <img
                            src={photoSrc}
                            alt={st.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span>{getStudentInitials(st.name)}</span>
                        )}
                      </div>

                      {/* Name & unboxed metadata with dot separators */}
                      <div className="min-w-0 flex-1" dir="ltr">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className={`text-[13.5px] font-bold truncate leading-snug ${
                              isDarkTheme ? 'text-slate-100' : 'text-slate-900'
                            }`}
                          >
                            {renderHighlightedText(st.name, query)}
                          </span>
                          {st.isArchived && (
                            <span className="text-[10.5px] font-semibold text-amber-600 dark:text-amber-400 shrink-0">
                              (Archived)
                            </span>
                          )}
                        </div>

                        <p
                          className={`text-[11.5px] truncate leading-snug mt-0.5 ${
                            isDarkTheme ? 'text-slate-400' : 'text-slate-500'
                          }`}
                        >
                          {st.admissionNo && (
                            <>
                              <span className="font-semibold">
                                Adm #{renderHighlightedText(st.admissionNo, query)}
                              </span>
                              <span className="mx-1.5 opacity-55">·</span>
                            </>
                          )}
                          <span>
                            ID: {renderHighlightedText(st.id, query)}
                          </span>
                          <span className="mx-1.5 opacity-55">·</span>
                          <span style={{ color: classColor }} className="font-semibold">
                            {classLabel}
                          </span>
                          {st.fatherName && (
                            <>
                              <span className="mx-1.5 opacity-55">·</span>
                              <span>
                                S/O {renderHighlightedText(st.fatherName, query)}
                              </span>
                            </>
                          )}
                        </p>
                      </div>
                    </div>

                    {/* Quick ID Card & Profile action triggers */}
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelectStudent(st, 'id_card');
                        }}
                        title={lang === 'ur' ? 'شناختی کارڈ دیکھیں' : 'Open Student ID Card'}
                        aria-label={`Open ID Card for ${st.name}`}
                        className={`min-h-[36px] px-2 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                          isDarkTheme
                            ? 'text-emerald-300 hover:bg-emerald-900/50'
                            : 'text-emerald-700 hover:bg-emerald-100/80'
                        }`}
                      >
                        <IdCard size={14} />
                        <span className="hidden sm:inline">ID</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelectStudent(st, 'profile');
                        }}
                        title={lang === 'ur' ? 'پروفائل دیکھیں' : 'Open Student Profile'}
                        aria-label={`Open Profile for ${st.name}`}
                        className={`min-h-[36px] px-2 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                          isDarkTheme
                            ? 'text-sky-300 hover:bg-sky-900/50'
                            : 'text-sky-700 hover:bg-sky-100/80'
                        }`}
                      >
                        <UserRound size={14} />
                        <span className="hidden sm:inline">Profile</span>
                      </button>
                      <ChevronRight
                        size={15}
                        className={`shrink-0 transition-transform group-hover:translate-x-0.5 ${
                          isDarkTheme ? 'text-slate-500' : 'text-slate-400'
                        }`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
