import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Search,
  Plus,
  Eye,
  Trash2,
  Edit3,
  Upload,
  X,
  Printer,
  BookOpen,
  Compass,
  Archive,
  CheckCircle2,
  Download,
  FileText,
  ClipboardList,
} from 'lucide-react';
import {
  BookguideItem,
  BookDemandItem,
  OldBookStockItem,
} from '../../types';
import { StorageService } from '../../services/storage';
import { PdfViewerModal } from './PdfViewerModal';
import {
  getClassHexColor,
} from '../../utils/classColors';
import {
  getAvailableRegisterClasses,
  matchesClassId,
} from '../../services/attendanceRegisterService';
import {
  printHtmlDocument,
  readFileAsDataUrl,
  exportAndSaveRealPdf,
  saveFileToGpsChambaiFolder,
  SUPPORTED_UPLOAD_ACCEPT,
} from '../../services/printAndFileService';
import { mapClassIdToFolderName } from '../../services/storageFolderService';
import { DateFormatter } from '../../utils/dateFormatter';
import { FormattedDateInput } from '../common/FormattedDateInput';
import { pickFilesFromNativeAndroidSaf } from '../../services/universalFileService';
import { useViewMode } from '../common/ViewModeToggle';
import {
  RefBooksGuidesIcon,
  RefGuidesCompassIcon,
  RefBooksDemandIcon,
} from '../common/HomeReferenceIcons';
import { useModuleBottomActions } from '../common/GlobalBottomActionBar';
import { UniversalFilePicker } from '../common/UniversalFilePicker';
import { getOfflinePdfPageCount } from '../common/PdfCanvasViewer';
import { useOverlayBackHandler, useSubViewBackHandler } from '../../services/navigationGuardService';
import { AnnualBooksReceivedTable } from '../common/AnnualBooksReceivedTable';

export type BooksGuidesSection = 'books' | 'guides' | 'book_demand';

type DemandSubView = 'demand_register' | 'old_books' | 'performa';

interface BooksAndGuidesModuleProps {
  initialSection?: BooksGuidesSection;
  mode?: 'book' | 'guide' | 'all';
  lang: 'en' | 'ur';
  onSectionChange?: (section: BooksGuidesSection) => void;
}

function resolveInitialSection(
  initialSection?: BooksGuidesSection,
  mode?: 'book' | 'guide' | 'all'
): BooksGuidesSection {
  if (initialSection) return initialSection;
  if (mode === 'guide') return 'guides';
  return 'books';
}

function formatReadableBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const BooksAndGuidesModule: React.FC<BooksAndGuidesModuleProps> = ({
  initialSection,
  mode = 'all',
  lang,
  onSectionChange,
}) => {
  const [activeSection, setActiveSection] = useState<BooksGuidesSection>(() =>
    resolveInitialSection(initialSection, mode)
  );
  const [demandSubView, setDemandSubView] = useState<DemandSubView>('demand_register');
  const [viewMode] = useViewMode('books_and_guides');

  const [items, setItems] = useState<BookguideItem[]>(() => StorageService.getBooks());
  const [demands, setDemands] = useState<BookDemandItem[]>(() => StorageService.getBookDemands());
  const [oldBooks, setOldBooks] = useState<OldBookStockItem[]>(() => StorageService.getOldBooks());

  // Section 1 (Books) filters
  const [booksSearchQuery, setBooksSearchQuery] = useState('');
  const [booksClassFilter, setBooksClassFilter] = useState<string>('ALL');

  // Section 2 (Guides) filters
  const [guidesSearchQuery, setGuidesSearchQuery] = useState('');
  const [guidesClassFilter, setGuidesClassFilter] = useState<string>('ALL');

  // Section 3 (Book Demand) filters
  const [demandSearchQuery, setDemandSearchQuery] = useState('');
  const [demandClassFilter, setDemandClassFilter] = useState<string>('ALL');
  const [demandCategoryFilter, setDemandCategoryFilter] = useState<'ALL' | 'New' | 'Old'>('ALL');
  const [oldBooksSearchQuery, setOldBooksSearchQuery] = useState('');

  // Shared PDF/File Viewer modal
  const [viewingPdf, setViewingPdf] = useState<BookguideItem | null>(null);

  // Add/Edit/Upload Book or Guide Modal (Title, Class, Subject, Language, Upload Date, Description, Upload File)
  const [showItemModal, setShowItemModal] = useState(false);
  const [editingItemRecord, setEditingItemRecord] = useState<BookguideItem | null>(null);
  const [itemModalType, setItemModalType] = useState<'book' | 'guide'>('book');
  const [title, setTitle] = useState('');
  const [classId, setClassId] = useState('c-kachi');
  const [subject, setSubject] = useState('');
  const [bookLanguage, setBookLanguage] = useState('English');
  const [uploadDate, setUploadDate] = useState(() => DateFormatter.todayIso());
  const [description, setDescription] = useState('');
  const [detectedPageCount, setDetectedPageCount] = useState<number>(1);
  const [uploadedFileUrl, setUploadedFileUrl] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [uploadedFileSize, setUploadedFileSize] = useState('');
  const [uploadedStorageFileId, setUploadedStorageFileId] = useState('');
  const [uploadedMimeType, setUploadedMimeType] = useState('');
  const [isAttachingFile, setIsAttachingFile] = useState(false);
  const pdfInputRef = useRef<HTMLInputElement>(null);

  // Delete confirmation state
  const [deleteConfirm, setDeleteConfirm] = useState<{
    type: 'pdf' | 'demand' | 'old_book';
    id: string;
    label: string;
  } | null>(null);

  // Simplified Book Demand Modal (ONLY New/Old, Class Name, Book Name)
  const [showDemandModal, setShowDemandModal] = useState(false);
  const [editingDemand, setEditingDemand] = useState<BookDemandItem | null>(null);
  const [demandClassId, setDemandClassId] = useState('c-kachi');
  const [demandBookName, setDemandBookName] = useState('');
  const [demandBookCategory, setDemandBookCategory] = useState<'New' | 'Old'>('New');

  // Simplified Old Books Modal (ONLY Class Name, Book Name)
  const [showOldBookModal, setShowOldBookModal] = useState(false);
  const [editingOldBook, setEditingOldBook] = useState<OldBookStockItem | null>(null);
  const [oldBookClassId, setOldBookClassId] = useState('c-1');
  const [oldBookName, setOldBookName] = useState('');

  useOverlayBackHandler(showItemModal, () => setShowItemModal(false), 'books_item_modal');
  useOverlayBackHandler(showDemandModal, () => setShowDemandModal(false), 'books_demand_modal');
  useOverlayBackHandler(showOldBookModal, () => setShowOldBookModal(false), 'books_old_modal');
  useOverlayBackHandler(Boolean(deleteConfirm), () => setDeleteConfirm(null), 'books_delete_modal');
  useSubViewBackHandler(
    activeSection === 'book_demand' && demandSubView === 'old_books',
    () => setDemandSubView('demand_register'),
    'books_old_subview'
  );

  const [classRevision, setClassRevision] = useState(0);
  const [statusToast, setStatusToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setStatusToast(msg);
    setTimeout(() => setStatusToast(null), 3500);
  };

  const refreshAll = () => {
    setItems(StorageService.getBooks());
    setDemands(StorageService.getBookDemands());
    setOldBooks(StorageService.getOldBooks());
    setClassRevision((r) => r + 1);
  };

  useEffect(() => {
    refreshAll();
    const onClassesChanged = () => setClassRevision((r) => r + 1);
    window.addEventListener('gps-classes-updated', onClassesChanged);
    return () => window.removeEventListener('gps-classes-updated', onClassesChanged);
  }, []);

  const allClasses = useMemo(() => {
    const raw = getAvailableRegisterClasses(StorageService.getStudents());
    return raw.map((c) => {
      const hex = c.hexColor || getClassHexColor(c.id || c.name);
      return {
        id: c.id,
        displayName: c.name,
        shortCode: c.name
          .replace(/\s*\(ECE\)/i, '')
          .replace(/^KG \/ Kachi$/i, 'KG / Kachi')
          .trim(),
        urduName: c.urduName || c.name,
        hex,
      };
    });
  }, [classRevision]);

  const resolveClassMeta = (targetIdOrName?: string) => {
    const found = allClasses.find(
      (c) => matchesClassId(targetIdOrName, c.id) || c.displayName === targetIdOrName
    );
    return found || allClasses[0];
  };

  useEffect(() => {
    const target = resolveInitialSection(initialSection, mode);
    setActiveSection(target);
  }, [initialSection, mode]);

  const handleSelectSection = (section: BooksGuidesSection) => {
    setActiveSection(section);
    onSectionChange?.(section);
  };

  const allBooksList = useMemo(
    () => items.filter((i) => i.type !== 'guide'),
    [items]
  );
  const allGuidesList = useMemo(
    () => items.filter((i) => i.type === 'guide'),
    [items]
  );

  // Filtered Books (strict class isolation using matchesClassId)
  const filteredBooks = useMemo(() => {
    const q = booksSearchQuery.trim().toLowerCase();
    return allBooksList.filter((item) => {
      const matchesClass =
        booksClassFilter === 'ALL' ||
        matchesClassId(item.classId || item.className, booksClassFilter);
      const matchesSearch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        (item.subject || '').toLowerCase().includes(q) ||
        (item.language || '').toLowerCase().includes(q) ||
        (item.className || '').toLowerCase().includes(q) ||
        (item.pdfFileName || '').toLowerCase().includes(q);
      return matchesClass && matchesSearch;
    });
  }, [allBooksList, booksClassFilter, booksSearchQuery]);

  // Filtered Guides (strict class isolation using matchesClassId)
  const filteredGuides = useMemo(() => {
    const q = guidesSearchQuery.trim().toLowerCase();
    return allGuidesList.filter((item) => {
      const matchesClass =
        guidesClassFilter === 'ALL' ||
        matchesClassId(item.classId || item.className, guidesClassFilter);
      const matchesSearch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        (item.subject || '').toLowerCase().includes(q) ||
        (item.language || '').toLowerCase().includes(q) ||
        (item.className || '').toLowerCase().includes(q) ||
        (item.pdfFileName || '').toLowerCase().includes(q);
      return matchesClass && matchesSearch;
    });
  }, [allGuidesList, guidesClassFilter, guidesSearchQuery]);

  // Filtered Book Demand (New / Old)
  const filteredDemands = useMemo(() => {
    const q = demandSearchQuery.trim().toLowerCase();
    return demands.filter((d) => {
      const matchesClass =
        demandClassFilter === 'ALL' ||
        matchesClassId(d.classId || d.className, demandClassFilter);
      const cat = d.bookCategory || d.bookType || 'New';
      const matchesCat = demandCategoryFilter === 'ALL' || cat === demandCategoryFilter;
      const matchesSearch =
        !q ||
        d.subject.toLowerCase().includes(q) ||
        d.className.toLowerCase().includes(q);
      return matchesClass && matchesCat && matchesSearch;
    });
  }, [demands, demandClassFilter, demandCategoryFilter, demandSearchQuery]);

  // Filtered Old Books
  const filteredOldBooks = useMemo(() => {
    const q = oldBooksSearchQuery.trim().toLowerCase();
    if (!q) return oldBooks;
    return oldBooks.filter(
      (ob) =>
        ob.subject.toLowerCase().includes(q) ||
        ob.className.toLowerCase().includes(q)
    );
  }, [oldBooks, oldBooksSearchQuery]);

  const attachSelectedFile = async (file: File) => {
    setIsAttachingFile(true);
    try {
      const clsFolder = mapClassIdToFolderName(classId);
      const subDir =
        itemModalType === 'guide'
          ? `Books & Guides/Guides/${clsFolder}`
          : `Books & Guides/Books/${clsFolder}`;
      const result = await readFileAsDataUrl(file, subDir, 'Books & Guides');
      setUploadedFileUrl(result.dataUrl);
      setUploadedFileName(file.name);
      setUploadedFileSize(`${result.fileTypeBadge} · ${result.sizeLabel}`);
      setUploadedStorageFileId(result.fileId || '');
      setUploadedMimeType(result.mimeType || file.type || 'application/pdf');
      if (
        file.name.toLowerCase().endsWith('.pdf') ||
        result.mimeType === 'application/pdf' ||
        result.dataUrl.startsWith('data:application/pdf')
      ) {
        const count = await getOfflinePdfPageCount(result.dataUrl);
        setDetectedPageCount(count);
      } else {
        setDetectedPageCount(1);
      }
      if (!title.trim()) {
        setTitle(file.name.replace(/\.[^/.]+$/, ''));
      }
      if (!subject.trim()) {
        setSubject(file.name.replace(/\.[^/.]+$/, ''));
      }
      showToast(
        lang === 'ur'
          ? `فائل منسلک ہوگئی: ${file.name}`
          : `File uploaded: ${file.name}`
      );
    } catch {
      showToast(lang === 'ur' ? 'فائل اپلوڈ میں مسئلہ آیا' : 'Failed to read selected file.');
    } finally {
      setIsAttachingFile(false);
    }
  };

  const handleModalUploadClick = async () => {
    if (isAttachingFile) return;
    try {
      const nativeFiles = await pickFilesFromNativeAndroidSaf('all', false);
      if (nativeFiles !== null) {
        if (nativeFiles.length > 0) {
          await attachSelectedFile(nativeFiles[0]);
        }
        return;
      }
    } catch {
      // fall back to standard input picker
    }
    if (pdfInputRef.current) {
      pdfInputRef.current.value = '';
      pdfInputRef.current.click();
    }
  };

  const handlePdfFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await attachSelectedFile(file);
  };

  const handleDownloadBookOrGuide = (item: BookguideItem) => {
    const safeBase = item.title.replace(/[^a-zA-Z0-9_-]/g, '_') || 'Book';
    const baseName = item.pdfFileName || `${safeBase}.pdf`;
    const fileData = item.fileUrl || item.pdfDataUrl;
    if (fileData && fileData.length > 5) {
      saveFileToGpsChambaiFolder(
        baseName,
        fileData,
        item.mimeType || 'application/pdf',
        item.type === 'guide' ? 'GPS Chambai Kohat/Guides' : 'GPS Chambai Kohat/Books',
        'Books & Guides'
      );
      showToast(lang === 'ur' ? `ڈاؤن لوڈ ہوگیا: ${baseName}` : `Downloaded: ${baseName}`);
    } else {
      const summaryFile = `${safeBase}_Record.txt`;
      const content = [
        `GPS CHAMBAI KOHAT — ${item.type === 'guide' ? 'TEACHER GUIDE' : 'TEXTBOOK'}`,
        `Name: ${item.title}`,
        `Class: ${item.className || item.classId || '-'}`,
        `File Name: ${item.pdfFileName || 'Not attached'}`,
      ].join('\n');
      saveFileToGpsChambaiFolder(
        summaryFile,
        content,
        'text/plain;charset=utf-8',
        item.type === 'guide' ? 'GPS Chambai Kohat/Guides' : 'GPS Chambai Kohat/Books',
        'Books & Guides'
      );
      showToast(lang === 'ur' ? `ڈاؤن لوڈ ہوگیا: ${summaryFile}` : `Downloaded: ${summaryFile}`);
    }
  };

  const openNewItemModal = (targetType: 'book' | 'guide') => {
    setEditingItemRecord(null);
    setItemModalType(targetType);
    setTitle('');
    setSubject('');
    setBookLanguage('English');
    setUploadDate(DateFormatter.todayIso());
    setDescription('');
    setDetectedPageCount(1);
    const preClass =
      targetType === 'guide'
        ? guidesClassFilter !== 'ALL'
          ? guidesClassFilter
          : 'c-kachi'
        : booksClassFilter !== 'ALL'
        ? booksClassFilter
        : 'c-kachi';
    setClassId(preClass);
    setUploadedFileUrl('');
    setUploadedFileName('');
    setUploadedFileSize('');
    setUploadedStorageFileId('');
    setUploadedMimeType('');
    setShowItemModal(true);
  };

  const openEditItemModal = (item: BookguideItem) => {
    const resolvedType: 'book' | 'guide' = item.type === 'guide' ? 'guide' : 'book';
    setEditingItemRecord(item);
    setItemModalType(resolvedType);
    setTitle(item.title);
    setClassId(resolveClassMeta(item.classId || item.className).id);
    setSubject(item.subject || '');
    setBookLanguage(item.language || 'English');
    setUploadDate(item.uploadedAt || item.dateAdded || DateFormatter.todayIso());
    setDescription(item.description || '');
    setDetectedPageCount(item.pages || 1);
    setUploadedFileUrl(item.fileUrl || item.pdfDataUrl || '');
    setUploadedFileName(item.pdfFileName || '');
    setUploadedFileSize(item.fileSize || '');
    setUploadedStorageFileId(item.storageFileId || '');
    setUploadedMimeType(item.mimeType || '');
    setShowItemModal(true);
  };

  const handleSavePdfItem = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim() || uploadedFileName.replace(/\.[^/.]+$/, '');
    if (!cleanTitle) return;

    const clsMeta = resolveClassMeta(classId);
    const today = uploadDate || DateFormatter.todayIso();

    const record: BookguideItem = {
      ...(editingItemRecord || {}),
      id: editingItemRecord
        ? editingItemRecord.id
        : `${itemModalType === 'guide' ? 'g' : 'b'}-${Date.now()}`,
      title: cleanTitle,
      classId: clsMeta.id,
      className: clsMeta.displayName,
      subject: subject.trim() || cleanTitle,
      language: bookLanguage || 'English',
      description: description.trim() || undefined,
      category: itemModalType === 'guide' ? 'Guide' : 'Book',
      type: itemModalType,
      pages: detectedPageCount || editingItemRecord?.pages || 1,
      fileSize: uploadedFileSize || editingItemRecord?.fileSize || '',
      coverColor: clsMeta.hex,
      fileUrl: uploadedFileUrl || editingItemRecord?.fileUrl || undefined,
      pdfDataUrl: uploadedFileUrl || editingItemRecord?.pdfDataUrl || undefined,
      storageFileId: uploadedStorageFileId || editingItemRecord?.storageFileId || undefined,
      mimeType: uploadedMimeType || editingItemRecord?.mimeType || undefined,
      pdfFileName: uploadedFileName || editingItemRecord?.pdfFileName || undefined,
      dateAdded: today,
      uploadedAt: uploadedFileUrl ? today : editingItemRecord?.uploadedAt || today,
    };

    StorageService.saveBook(record);
    refreshAll();
    setShowItemModal(false);
    setEditingItemRecord(null);
    showToast(
      editingItemRecord
        ? itemModalType === 'guide'
          ? 'Guide updated!'
          : 'Book updated!'
        : itemModalType === 'guide'
        ? 'Guide uploaded & saved!'
        : 'Book uploaded & saved!'
    );
  };

  // Book Demand Modal (Add or Edit — Book Name + Class Name + New/Old ONLY)
  const openAddDemandModal = () => {
    setEditingDemand(null);
    setDemandClassId(demandClassFilter !== 'ALL' ? demandClassFilter : 'c-kachi');
    setDemandBookName('');
    setDemandBookCategory(demandCategoryFilter === 'Old' ? 'Old' : 'New');
    setShowDemandModal(true);
  };

  const openEditDemandModal = (item: BookDemandItem) => {
    setEditingDemand(item);
    const clsMeta = resolveClassMeta(item.classId || item.className);
    setDemandClassId(clsMeta.id);
    setDemandBookName(item.subject);
    setDemandBookCategory(item.bookCategory || item.bookType || 'New');
    setShowDemandModal(true);
  };

  const handleSaveDemandRecord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!demandBookName.trim()) return;
    const clsMeta = resolveClassMeta(demandClassId);
    const today = DateFormatter.todayIso();

    const record: BookDemandItem = {
      ...(editingDemand || {}),
      id: editingDemand ? editingDemand.id : `bd-${Date.now()}`,
      classId: clsMeta.id,
      className: clsMeta.displayName,
      subject: demandBookName.trim(),
      bookCategory: demandBookCategory,
      bookType: demandBookCategory,
      demanded: editingDemand?.demanded ?? 0,
      received: editingDemand?.received ?? 0,
      demandedQty: editingDemand?.demandedQty ?? 0,
      receivedQty: editingDemand?.receivedQty ?? 0,
      distributedQty: editingDemand?.distributedQty ?? 0,
      date: editingDemand?.date || today,
      academicYear: editingDemand?.academicYear || '2025-26',
    };

    StorageService.saveBooksDemandItem(record);
    refreshAll();
    setShowDemandModal(false);
    setEditingDemand(null);
    showToast(editingDemand ? 'Updated!' : 'Saved!');
  };

  const handleSaveOldBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!oldBookName.trim()) return;
    const clsMeta = resolveClassMeta(oldBookClassId);

    const record: OldBookStockItem = {
      ...(editingOldBook || {}),
      id: editingOldBook ? editingOldBook.id : `ob-${Date.now()}`,
      classId: clsMeta.id,
      className: clsMeta.displayName,
      subject: oldBookName.trim(),
      availableQty: editingOldBook?.availableQty ?? 0,
      quantity: editingOldBook?.quantity ?? 0,
      condition: editingOldBook?.condition || 'Good',
      academicYear: '2025-26',
      updatedAt: DateFormatter.todayIso(),
    };

    StorageService.saveOldBook(record);
    refreshAll();
    setShowOldBookModal(false);
    setEditingOldBook(null);
    showToast(editingOldBook ? 'Old book updated!' : 'Old book added!');
  };

  const handleExecuteDelete = () => {
    if (!deleteConfirm) return;
    if (deleteConfirm.type === 'pdf') {
      StorageService.deleteBook(deleteConfirm.id);
    } else if (deleteConfirm.type === 'demand') {
      StorageService.deleteBooksDemandItem(deleteConfirm.id);
    } else if (deleteConfirm.type === 'old_book') {
      StorageService.deleteOldBook(deleteConfirm.id);
    }
    setDeleteConfirm(null);
    refreshAll();
    showToast('Record deleted permanently.');
  };

  const handlePrintCurrentSection = () => {
    if (activeSection === 'book_demand') {
      const list = demandSubView === 'old_books' ? filteredOldBooks : filteredDemands;
      const rows = list
        .map((item, i) => {
          const typeCol =
            'bookCategory' in item ? item.bookCategory || item.bookType || 'New' : 'Old';
          return `<tr><td>${i + 1}</td><td><strong>${item.subject}</strong></td><td>${item.className}</td><td>${typeCol}</td></tr>`;
        })
        .join('');
      printHtmlDocument(
        'Book Demand Register — GPS Chambai Kohat',
        `<table><thead><tr><th>#</th><th>Book Name</th><th>Class Name</th><th>Type</th></tr></thead><tbody>${rows}</tbody></table>`
      );
      return;
    }

    const list = activeSection === 'guides' ? filteredGuides : filteredBooks;
    const titleLabel =
      activeSection === 'guides'
        ? 'Teacher Guides — GPS Chambai Kohat'
        : 'Textbooks — GPS Chambai Kohat';

    const rows = list
      .map(
        (b, i) =>
          `<tr><td>${i + 1}</td><td><strong>${b.title}</strong></td><td>${b.className || '-'}</td><td>${b.pdfFileName || '-'}</td></tr>`
      )
      .join('');

    printHtmlDocument(
      titleLabel,
      `<table><thead><tr><th>#</th><th>Name</th><th>Class</th><th>File</th></tr></thead><tbody>${rows}</tbody></table>`
    );
  };

  const handleExportSectionPdf = () => {
    if (activeSection === 'book_demand') {
      const list = demandSubView === 'old_books' ? filteredOldBooks : filteredDemands;
      const rows = list
        .map((item, i) => {
          const typeCol =
            'bookCategory' in item ? item.bookCategory || item.bookType || 'New' : 'Old';
          return `<tr><td>${i + 1}</td><td><strong>${item.subject}</strong></td><td>${item.className}</td><td>${typeCol}</td></tr>`;
        })
        .join('');
      exportAndSaveRealPdf(
        'Book Demand Register — GPS Chambai Kohat',
        `<table><thead><tr><th>#</th><th>Book Name</th><th>Class Name</th><th>Type</th></tr></thead><tbody>${rows}</tbody></table>`,
        'portrait',
        'Books & Guides/Book Demand',
        'Books & Guides'
      );
      showToast('Book Demand PDF exported to GPS Chambai Kohat/Books/Book Demand');
      return;
    }

    const list = activeSection === 'guides' ? filteredGuides : filteredBooks;
    const folderPath =
      activeSection === 'guides'
        ? 'Books & Guides/Guides'
        : 'Books & Guides/Books';
    const docTitle =
      activeSection === 'guides'
        ? 'Guides Catalog — GPS Chambai Kohat'
        : 'Books Catalog — GPS Chambai Kohat';

    const rows = list
      .map(
        (b, i) =>
          `<tr><td>${i + 1}</td><td><strong>${b.title}</strong></td><td>${b.className || '-'}</td><td>${b.pdfFileName || '-'}</td></tr>`
      )
      .join('');

    exportAndSaveRealPdf(
      docTitle,
      `<table><thead><tr><th>#</th><th>Name</th><th>Class</th><th>File</th></tr></thead><tbody>${rows}</tbody></table>`,
      'portrait',
      folderPath,
      'Books & Guides'
    );
    showToast(`${activeSection === 'guides' ? 'Guides' : 'Books'} PDF exported successfully!`);
  };

  const renderLibraryCard = (item: BookguideItem, kind: 'book' | 'guide') => {
    const clsColor = getClassHexColor(item.classId || item.className);
    const hasUploadedFile = Boolean(
      (item.fileUrl && item.fileUrl.length > 5) ||
        (item.pdfDataUrl && item.pdfDataUrl.length > 5) ||
        item.storageFileId
    );

    return (
      <div
        key={item.id}
        data-testid={`${kind}-card-${item.id}`}
        className={`bg-white dark:bg-slate-900 rounded-2xl p-3.5 border border-slate-200 dark:border-slate-700 shadow-xs flex flex-col justify-between gap-3 ${
          viewMode === 'list' ? 'sm:flex-row sm:items-center' : ''
        }`}
      >
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <div
            className="w-12 h-14 rounded-xl flex flex-col items-center justify-center text-white font-black shadow-sm shrink-0"
            style={{ backgroundColor: clsColor }}
          >
            {kind === 'guide' ? <Compass size={18} /> : <BookOpen size={18} />}
            <span className="text-[8px] mt-0.5">{hasUploadedFile ? 'FILE' : 'BOOK'}</span>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
              <span className="font-black" style={{ color: clsColor }}>
                {item.className || item.classId}
              </span>
              {item.subject && item.subject !== item.title ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{item.subject}</span>
                </>
              ) : null}
              {item.language ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{item.language}</span>
                </>
              ) : null}
              {item.pages && item.pages > 1 ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{item.pages}p</span>
                </>
              ) : null}
              {item.fileSize ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{item.fileSize}</span>
                </>
              ) : null}
            </div>

            <h4 className="text-sm font-black text-slate-900 dark:text-slate-100 mt-1 break-words leading-snug">
              {item.title}
            </h4>

            {item.pdfFileName && (
              <div className="flex items-center gap-1 mt-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                <FileText size={11} className="shrink-0" />
                <span className="truncate">{item.pdfFileName}</span>
                {item.uploadedAt || item.dateAdded ? (
                  <span className="shrink-0 text-slate-400">· {DateFormatter.format(item.uploadedAt || item.dateAdded)}</span>
                ) : null}
              </div>
            )}
          </div>
        </div>

        <div
          className={`flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 ${
            viewMode === 'list' ? 'sm:border-t-0 sm:pt-0 sm:shrink-0' : ''
          }`}
        >
          <button
            type="button"
            onClick={() => setViewingPdf(item)}
            className={`gps-btn gps-btn-sm text-white flex-1 ${
              kind === 'guide'
                ? 'bg-sky-700 hover:bg-sky-600'
                : 'bg-slate-900 hover:bg-slate-800'
            }`}
          >
            <Eye size={16} />
            <span>{lang === 'ur' ? 'پریویو' : 'Preview'}</span>
          </button>
          <button
            type="button"
            onClick={() => handleDownloadBookOrGuide(item)}
            className="gps-btn-icon bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800"
            aria-label={`Download ${item.title}`}
            title="Download"
          >
            <Download size={16} />
          </button>
          <button
            type="button"
            onClick={() => openEditItemModal(item)}
            className="gps-btn-icon bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200/80 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700"
            aria-label={`Edit ${item.title}`}
            title="Edit"
          >
            <Edit3 size={16} />
          </button>
          <button
            type="button"
            onClick={() =>
              setDeleteConfirm({ type: 'pdf', id: item.id, label: item.title })
            }
            className="gps-btn-icon bg-rose-50 hover:bg-rose-100 text-rose-600 border-rose-200/80 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800"
            aria-label={`Delete ${item.title}`}
            title="Delete"
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>
    );
  };

  const sectionHeaderConfig =
    activeSection === 'guides'
      ? {
          gradient: 'from-sky-600 to-cyan-600',
          titleEn: 'Books & Guides — Guides',
          titleUr: 'کتابیں اور گائیڈز — گائیڈز',
          addLabelEn: 'Upload Guide',
          addLabelUr: 'گائیڈ اپلوڈ',
          onAdd: () => openNewItemModal('guide'),
        }
      : activeSection === 'book_demand'
      ? {
          gradient: 'from-orange-600 to-amber-600',
          titleEn: 'Books & Guides — Book Demand',
          titleUr: 'کتابیں اور گائیڈز — کتابوں کی طلب',
          addLabelEn: 'Add Entry',
          addLabelUr: 'نیا اندراج',
          onAdd: () => {
            if (demandSubView === 'old_books') {
              setEditingOldBook(null);
              setOldBookClassId('c-1');
              setOldBookName('');
              setShowOldBookModal(true);
            } else {
              openAddDemandModal();
            }
          },
        }
      : {
          gradient: 'from-red-600 to-orange-600',
          titleEn: 'Books & Guides — Books',
          titleUr: 'کتابیں اور گائیڈز — کتابیں',
          addLabelEn: 'Upload Book',
          addLabelUr: 'کتاب اپلوڈ',
          onAdd: () => openNewItemModal('book'),
        };

  useModuleBottomActions(
    'books_guides',
    [
      {
        id: 'add_books_item',
        label: sectionHeaderConfig.addLabelEn,
        labelUr: sectionHeaderConfig.addLabelUr,
        icon: <Plus size={15} />,
        variant: 'primary',
        onClick: sectionHeaderConfig.onAdd,
      },
      {
        id: 'print_books_section',
        label: 'Print',
        labelUr: 'پرنٹ',
        icon: <Printer size={15} />,
        variant: 'warning',
        onClick: handlePrintCurrentSection,
      },
      {
        id: 'export_books_pdf',
        label: 'PDF',
        labelUr: 'پی ڈی ایف',
        icon: <Download size={15} />,
        variant: 'info',
        onClick: handleExportSectionPdf,
      },
    ],
    [activeSection, demandSubView, lang]
  );

  return (
    <div
      data-testid="books-guides-module-root"
      data-active-section={activeSection}
      className="p-3.5 space-y-3.5 pb-8 animate-fade-in"
    >
      {statusToast && (
        <div
          role="status"
          className="bg-emerald-600 text-white px-4 py-2.5 rounded-2xl text-xs font-black shadow-md flex items-center gap-2"
        >
          <CheckCircle2 size={15} className="shrink-0" />
          <span>{statusToast}</span>
        </div>
      )}

      {/* Unified Module Header Banner */}
      <div
        className={`bg-gradient-to-r ${sectionHeaderConfig.gradient} rounded-3xl p-4 text-white shadow-lg gps-module-header transition-colors`}
      >
        <div className="min-w-0">
          <h2 className="text-lg font-black tracking-tight break-words">
            {lang === 'ur' ? (
              <span className="font-urdu text-xl leading-relaxed" dir="rtl" lang="ur">
                {sectionHeaderConfig.titleUr}
              </span>
            ) : (
              sectionHeaderConfig.titleEn
            )}
          </h2>
          <p className="text-[11px] font-semibold text-white/90 mt-0.5">
            {lang === 'ur' ? (
              <span className="font-urdu text-sm" dir="rtl" lang="ur">
                کتابیں · گائیڈز · کتابوں کی طلب
              </span>
            ) : (
              'Books · Guides · Book Demand'
            )}
          </p>
        </div>

        <UniversalFilePicker
          category="all"
          targetFolder={activeSection === 'guides' ? 'Guides' : 'Books'}
          moduleName="Books & Guides"
          compact
          lang={lang}
          buttonLabel={
            lang === 'ur'
              ? activeSection === 'guides'
                ? 'گائیڈ اپلوڈ کریں'
                : 'کتاب اپلوڈ کریں'
              : activeSection === 'guides'
              ? 'Upload Guide File'
              : 'Upload Book File'
          }
          onImported={async (res) => {
            const ok = res.filter((r) => r.ok);
            if (ok.length === 0) return;

            const isGuide = activeSection === 'guides';
            const chosenClassId = isGuide
              ? guidesClassFilter !== 'ALL'
                ? guidesClassFilter
                : 'c-kachi'
              : booksClassFilter !== 'ALL'
              ? booksClassFilter
              : 'c-kachi';
            const clsMeta = resolveClassMeta(chosenClassId);
            const today = DateFormatter.todayIso();

            let lastSaved: BookguideItem | null = null;
            for (let idx = 0; idx < ok.length; idx++) {
              const r = ok[idx];
              const cleanName = r.savedFileName.replace(/\.[^/.]+$/, '');
              const isPdf =
                r.savedFileName.toLowerCase().endsWith('.pdf') ||
                r.mimeType === 'application/pdf' ||
                Boolean(r.dataUrl?.startsWith('data:application/pdf'));
              const pageCount = isPdf && r.dataUrl ? await getOfflinePdfPageCount(r.dataUrl) : 1;
              const newItem: BookguideItem = {
                id: `${isGuide ? 'g' : 'b'}-${Date.now()}-${idx}`,
                title: cleanName,
                classId: clsMeta.id,
                className: clsMeta.displayName,
                subject: cleanName,
                language: 'English',
                category: isGuide ? 'Guide' : 'Book',
                type: isGuide ? 'guide' : 'book',
                pages: pageCount,
                fileSize: formatReadableBytes(r.sizeBytes),
                coverColor: clsMeta.hex,
                fileUrl: r.dataUrl,
                pdfDataUrl: r.dataUrl,
                storageFileId: r.entry?.id,
                mimeType: r.mimeType,
                pdfFileName: r.savedFileName,
                dateAdded: today,
                uploadedAt: today,
              };
              StorageService.saveBook(newItem);
              lastSaved = newItem;
            }

            refreshAll();
            if (isGuide) {
              setActiveSection('guides');
            } else {
              setActiveSection('books');
            }
            if (ok.length === 1 && lastSaved) {
              setViewingPdf(lastSaved);
            }
            showToast(
              ok.length === 1
                ? `Uploaded "${ok[0].savedFileName}" (${clsMeta.displayName})`
                : `Uploaded ${ok.length} files to ${isGuide ? 'Guides' : 'Books'}`
            );
          }}
        />
      </div>

      {/* UNIFIED 3-SECTION NAVIGATION: BOOKS | GUIDES | BOOK DEMAND */}
      <nav aria-label="Books & Guides Sections" className="grid grid-cols-3 gap-2">
        {(
          [
            {
              id: 'books' as const,
              labelEn: 'Books',
              labelUr: 'کتابیں',
              count: allBooksList.length,
              Icon3D: RefBooksGuidesIcon,
              activeRing: 'border-red-500 bg-red-50/90 dark:bg-red-950/40 shadow-sm',
              countColor: 'text-red-700 dark:text-red-300',
            },
            {
              id: 'guides' as const,
              labelEn: 'Guides',
              labelUr: 'گائیڈز',
              count: allGuidesList.length,
              Icon3D: RefGuidesCompassIcon,
              activeRing: 'border-sky-500 bg-sky-50/90 dark:bg-sky-950/40 shadow-sm',
              countColor: 'text-sky-700 dark:text-sky-300',
            },
            {
              id: 'book_demand' as const,
              labelEn: 'Book Demand',
              labelUr: 'کتابوں کی طلب',
              count: demands.length + oldBooks.length,
              Icon3D: RefBooksDemandIcon,
              activeRing: 'border-orange-500 bg-orange-50/90 dark:bg-orange-950/40 shadow-sm',
              countColor: 'text-orange-700 dark:text-orange-300',
            },
          ]
        ).map((sec) => {
          const isActive = activeSection === sec.id;
          return (
            <button
              key={sec.id}
              type="button"
              data-testid={`bg-section-tab-${sec.id}`}
              aria-pressed={isActive}
              onClick={() => handleSelectSection(sec.id)}
              className={`rounded-2xl p-2.5 border text-center flex flex-col items-center justify-center gap-1 transition-all active:scale-[0.98] min-h-[96px] ${
                isActive
                  ? `${sec.activeRing} border-2`
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <div className="w-10 h-10 flex items-center justify-center shrink-0">
                <sec.Icon3D size={38} />
              </div>
              <span
                className="font-urdu text-[13px] leading-snug text-slate-900 dark:text-slate-100 block truncate max-w-full"
                dir="rtl"
                lang="ur"
              >
                {sec.labelUr}
              </span>
              <span className="text-[11px] font-black text-slate-700 dark:text-slate-300 leading-tight truncate max-w-full">
                {sec.labelEn}
              </span>
              <span className={`text-[10px] font-bold tabular-nums ${sec.countColor}`}>
                {sec.count}
              </span>
            </button>
          );
        })}
      </nav>

      {/* ===================================================================== */}
      {/* SECTION 1: BOOKS                                                      */}
      {/* ===================================================================== */}
      {activeSection === 'books' && (
        <section data-testid="bg-section-books" className="space-y-3">
          <div className="space-y-2">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search
                  size={15}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  value={booksSearchQuery}
                  onChange={(e) => setBooksSearchQuery(e.target.value)}
                  placeholder={
                    lang === 'ur'
                      ? 'کتاب کا نام یا کلاس تلاش کریں...'
                      : 'Search books by name or class...'
                  }
                  className="w-full pl-9 pr-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>

              <button
                type="button"
                onClick={() => openNewItemModal('book')}
                className="gps-btn bg-red-600 hover:bg-red-500 text-white shadow-sm shrink-0"
              >
                <Upload size={15} />
                <span>{lang === 'ur' ? 'کتاب اپلوڈ کریں' : 'Upload Book'}</span>
              </button>
            </div>

            <div className="gps-class-row">
              <button
                type="button"
                onClick={() => setBooksClassFilter('ALL')}
                className={`min-h-[30px] px-2 py-1 rounded-md text-[10px] font-black border cursor-pointer shrink-0 ${
                  booksClassFilter === 'ALL'
                    ? 'bg-black text-white border-black shadow-xs'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-slate-50'
                }`}
              >
                All
              </button>
              {allClasses.map((cls) => {
                const isYellow = cls.hex.toUpperCase() === '#FFC000';
                return (
                  <button
                    type="button"
                    key={cls.id}
                    onClick={() => setBooksClassFilter(cls.id)}
                    data-preserve-dark-text={booksClassFilter === cls.id && isYellow ? 'true' : undefined}
                    style={
                      booksClassFilter === cls.id
                        ? { backgroundColor: cls.hex, color: isYellow ? '#0F172A' : '#FFFFFF', borderColor: cls.hex }
                        : undefined
                    }
                    className={`min-h-[30px] px-2 py-1 rounded-md text-[10px] font-black border cursor-pointer shrink-0 ${
                      booksClassFilter === cls.id
                        ? 'shadow-xs'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {cls.shortCode}
                  </button>
                );
              })}
            </div>
          </div>

          {filteredBooks.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-700 text-center space-y-2">
              <BookOpen size={28} className="mx-auto text-red-500" />
              <p className="text-sm font-black text-slate-800 dark:text-slate-200">
                No books found.
              </p>
              <button
                type="button"
                onClick={() => openNewItemModal('book')}
                className="gps-btn gps-btn-sm bg-red-600 text-white mx-auto"
              >
                <Upload size={14} />
                <span>Upload Book</span>
              </button>
            </div>
          ) : (
            <div
              className={
                viewMode === 'list'
                  ? 'grid grid-cols-1 gap-2.5'
                  : 'grid grid-cols-1 sm:grid-cols-2 gap-3'
              }
            >
              {filteredBooks.map((item) => renderLibraryCard(item, 'book'))}
            </div>
          )}
        </section>
      )}

      {/* ===================================================================== */}
      {/* SECTION 2: GUIDES                                                     */}
      {/* ===================================================================== */}
      {activeSection === 'guides' && (
        <section data-testid="bg-section-guides" className="space-y-3">
          <div className="space-y-2">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search
                  size={15}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  value={guidesSearchQuery}
                  onChange={(e) => setGuidesSearchQuery(e.target.value)}
                  placeholder={
                    lang === 'ur'
                      ? 'گائیڈ کا نام یا کلاس تلاش کریں...'
                      : 'Search guides by name or class...'
                  }
                  className="w-full pl-9 pr-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <button
                type="button"
                onClick={() => openNewItemModal('guide')}
                className="gps-btn bg-sky-600 hover:bg-sky-500 text-white shadow-sm shrink-0"
              >
                <Upload size={15} />
                <span>{lang === 'ur' ? 'گائیڈ اپلوڈ کریں' : 'Upload Guide'}</span>
              </button>
            </div>

            <div className="gps-class-row">
              <button
                type="button"
                onClick={() => setGuidesClassFilter('ALL')}
                className={`min-h-[30px] px-2 py-1 rounded-md text-[10px] font-black border cursor-pointer shrink-0 ${
                  guidesClassFilter === 'ALL'
                    ? 'bg-black text-white border-black shadow-xs'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-slate-50'
                }`}
              >
                All
              </button>
              {allClasses.map((cls) => {
                const isYellow = cls.hex.toUpperCase() === '#FFC000';
                return (
                  <button
                    type="button"
                    key={cls.id}
                    onClick={() => setGuidesClassFilter(cls.id)}
                    data-preserve-dark-text={guidesClassFilter === cls.id && isYellow ? 'true' : undefined}
                    style={
                      guidesClassFilter === cls.id
                        ? { backgroundColor: cls.hex, color: isYellow ? '#0F172A' : '#FFFFFF', borderColor: cls.hex }
                        : undefined
                    }
                    className={`min-h-[30px] px-2 py-1 rounded-md text-[10px] font-black border cursor-pointer shrink-0 ${
                      guidesClassFilter === cls.id
                        ? 'shadow-xs'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {cls.shortCode}
                  </button>
                );
              })}
            </div>
          </div>

          {filteredGuides.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-700 text-center space-y-2">
              <Compass size={28} className="mx-auto text-sky-500" />
              <p className="text-sm font-black text-slate-800 dark:text-slate-200">
                No guides found.
              </p>
              <button
                type="button"
                onClick={() => openNewItemModal('guide')}
                className="gps-btn gps-btn-sm bg-sky-600 text-white mx-auto"
              >
                <Upload size={14} />
                <span>Upload Guide</span>
              </button>
            </div>
          ) : (
            <div
              className={
                viewMode === 'list'
                  ? 'grid grid-cols-1 gap-2.5'
                  : 'grid grid-cols-1 sm:grid-cols-2 gap-3'
              }
            >
              {filteredGuides.map((item) => renderLibraryCard(item, 'guide'))}
            </div>
          )}
        </section>
      )}

      {/* ===================================================================== */}
      {/* SECTION 3: BOOK DEMAND (SIMPLIFIED: BOOK NAME, CLASS NAME, EDIT/DEL)  */}
      {/* ===================================================================== */}
      {activeSection === 'book_demand' && (
        <section data-testid="bg-section-book-demand" className="space-y-3.5">
          {/* Sub-Tabs: Official Performa | Book Demand (New / Old) | Old Books */}
          <div className="grid grid-cols-3 gap-1.5 bg-slate-200/90 dark:bg-slate-800 p-1.5 rounded-2xl">
            <button
              type="button"
              data-testid="bg-demand-subtab-performa"
              onClick={() => setDemandSubView('performa')}
              className={`gps-btn gps-btn-sm gps-btn-full border-transparent ${
                demandSubView === 'performa'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'bg-transparent text-slate-700 dark:text-slate-300'
              }`}
            >
              Performa Sheet
            </button>
            <button
              type="button"
              data-testid="bg-demand-subtab-demand_register"
              onClick={() => setDemandSubView('demand_register')}
              className={`gps-btn gps-btn-sm gps-btn-full border-transparent ${
                demandSubView === 'demand_register'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-transparent text-slate-700 dark:text-slate-300'
              }`}
            >
              New &amp; Old ({demands.length})
            </button>
            <button
              type="button"
              data-testid="bg-demand-subtab-old_books"
              onClick={() => setDemandSubView('old_books')}
              className={`gps-btn gps-btn-sm gps-btn-full border-transparent ${
                demandSubView === 'old_books'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-transparent text-slate-700 dark:text-slate-300'
              }`}
            >
              Old Books ({oldBooks.length})
            </button>
          </div>

          {demandSubView === 'performa' && <AnnualBooksReceivedTable />}

          {/* SUB-VIEW A: BOOK DEMAND LIST (Book Name + Class Name + Edit + Delete) */}
          {demandSubView === 'demand_register' && (
            <div className="space-y-3">
              <div className="bg-white dark:bg-slate-900 rounded-2xl p-3.5 border border-slate-200 dark:border-slate-700 space-y-2.5">
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Search
                      size={15}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      type="text"
                      value={demandSearchQuery}
                      onChange={(e) => setDemandSearchQuery(e.target.value)}
                      placeholder="Search by book name or class..."
                      className="w-full pl-9 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </div>
                  <div className="gps-btn-row sm:w-auto sm:min-w-[210px] bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                    {(['ALL', 'New', 'Old'] as const).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setDemandCategoryFilter(cat)}
                        className={`gps-btn gps-btn-sm border-transparent ${
                          demandCategoryFilter === cat
                            ? 'bg-orange-600 text-white shadow-2xs'
                            : 'bg-transparent text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {cat === 'ALL' ? 'All' : cat}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="gps-btn-grid-compact">
                  <button
                    type="button"
                    onClick={() => setDemandClassFilter('ALL')}
                    className={`gps-btn gps-btn-sm ${
                      demandClassFilter === 'ALL'
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    All Classes ({demands.length})
                  </button>
                  {allClasses.map((cls) => (
                    <button
                      key={cls.id}
                      type="button"
                      onClick={() => setDemandClassFilter(cls.id)}
                      style={
                        demandClassFilter === cls.id
                          ? { backgroundColor: cls.hex, color: '#FFFFFF' }
                          : undefined
                      }
                      className={`gps-btn gps-btn-sm ${
                        demandClassFilter === cls.id
                          ? 'border-transparent shadow-xs'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {cls.shortCode}
                    </button>
                  ))}
                </div>
              </div>

              {filteredDemands.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-700 text-center space-y-2">
                  <ClipboardList size={28} className="mx-auto text-orange-500" />
                  <p className="text-sm font-black text-slate-800 dark:text-slate-200">
                    No book records found.
                  </p>
                  <button
                    type="button"
                    onClick={openAddDemandModal}
                    className="gps-btn gps-btn-sm bg-orange-600 text-white mx-auto"
                  >
                    <Plus size={14} />
                    <span>Add Book</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredDemands.map((d) => {
                    const clsColor = getClassHexColor(d.classId || d.className);
                    const cat = d.bookCategory || d.bookType || 'New';
                    return (
                      <div
                        key={d.id}
                        data-testid={`demand-card-${d.id}`}
                        className="bg-white dark:bg-slate-900 rounded-2xl p-3.5 border border-slate-200 dark:border-slate-700 shadow-xs flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                            <span className="font-black" style={{ color: clsColor }}>
                              {d.className}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{cat}</span>
                          </div>
                          <h4 className="text-sm font-black text-slate-900 dark:text-slate-100 mt-0.5 truncate">
                            {d.subject}
                          </h4>
                        </div>

                        <div className="gps-icon-bar shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditDemandModal(d)}
                            className="gps-btn-icon bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200/80 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700"
                            aria-label="Edit Entry"
                            title="Edit"
                          >
                            <Edit3 size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteConfirm({
                                type: 'demand',
                                id: d.id,
                                label: `${d.subject} (${d.className})`,
                              })
                            }
                            className="gps-btn-icon bg-rose-50 hover:bg-rose-100 text-rose-600 border-rose-200/80 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800"
                            aria-label="Delete Entry"
                            title="Delete"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* SUB-VIEW B: OLD BOOKS (Book Name + Class Name + Edit + Delete ONLY) */}
          {demandSubView === 'old_books' && (
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search
                    size={15}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="text"
                    value={oldBooksSearchQuery}
                    onChange={(e) => setOldBooksSearchQuery(e.target.value)}
                    placeholder="Search old books by book name or class..."
                    className="w-full pl-9 pr-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-slate-100"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingOldBook(null);
                    setOldBookClassId('c-1');
                    setOldBookName('');
                    setShowOldBookModal(true);
                  }}
                  className="gps-btn bg-amber-600 hover:bg-amber-500 text-white shadow-sm shrink-0"
                >
                  <Plus size={16} />
                  <span>Add Old Book</span>
                </button>
              </div>

              {filteredOldBooks.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-700 text-center space-y-2">
                  <Archive size={28} className="mx-auto text-amber-500" />
                  <p className="text-sm font-black text-slate-800 dark:text-slate-200">
                    No old books found.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredOldBooks.map((ob) => {
                    const clsColor = getClassHexColor(ob.classId || ob.className);
                    return (
                      <div
                        key={ob.id}
                        className="bg-white dark:bg-slate-900 rounded-2xl p-3.5 border border-slate-200 dark:border-slate-700 shadow-xs flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1">
                          <span
                            className="text-[11px] font-black block"
                            style={{ color: clsColor }}
                          >
                            {ob.className}
                          </span>
                          <h4 className="text-sm font-black text-slate-900 dark:text-slate-100 mt-0.5 truncate">
                            {ob.subject}
                          </h4>
                        </div>

                        <div className="gps-icon-bar shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingOldBook(ob);
                              const clsMeta = resolveClassMeta(ob.classId || ob.className);
                              setOldBookClassId(clsMeta.id);
                              setOldBookName(ob.subject);
                              setShowOldBookModal(true);
                            }}
                            className="gps-btn-icon bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200/80 dark:bg-slate-800 dark:text-slate-200"
                            aria-label="Edit Old Book"
                            title="Edit"
                          >
                            <Edit3 size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteConfirm({
                                type: 'old_book',
                                id: ob.id,
                                label: `${ob.subject} (${ob.className})`,
                              })
                            }
                            className="gps-btn-icon bg-rose-50 hover:bg-rose-100 text-rose-600 border-rose-200/80 dark:bg-rose-950/50 dark:text-rose-300"
                            aria-label="Delete Old Book"
                            title="Delete"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* ===================================================================== */}
      {/* MODALS: PREVIEW, SIMPLIFIED UPLOAD BOOK/GUIDE, DEMAND, OLD BOOK       */}
      {/* ===================================================================== */}
      {viewingPdf && (
        <PdfViewerModal item={viewingPdf} onClose={() => setViewingPdf(null)} />
      )}

      {/* Upload / Add / Edit Book or Guide Modal */}
      {showItemModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSavePdfItem}
            className="bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl p-5 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-3 my-auto max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-black text-slate-900 dark:text-slate-100">
                {editingItemRecord
                  ? itemModalType === 'guide'
                    ? 'Edit Guide'
                    : 'Edit Book'
                  : itemModalType === 'guide'
                  ? 'Upload Guide'
                  : 'Upload Book'}
              </h3>
              <button
                type="button"
                onClick={() => setShowItemModal(false)}
                aria-label="Close modal"
                title="Close"
                className="gps-btn-icon bg-slate-100 hover:bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              >
                <X size={16} />
              </button>
            </div>

            <div className="gps-btn-row">
              <button
                type="button"
                onClick={() => setItemModalType('book')}
                className={`gps-btn gps-btn-sm ${
                  itemModalType === 'book'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-slate-50 text-slate-600 border-slate-200'
                }`}
              >
                Book (کتاب)
              </button>
              <button
                type="button"
                onClick={() => setItemModalType('guide')}
                className={`gps-btn gps-btn-sm ${
                  itemModalType === 'guide'
                    ? 'bg-sky-600 text-white border-sky-600'
                    : 'bg-slate-50 text-slate-600 border-slate-200'
                }`}
              >
                Guide (گائیڈ)
              </button>
            </div>

            <div>
              <label className="block text-[11px] font-black text-slate-700 dark:text-slate-300 mb-1">
                {itemModalType === 'guide' ? 'Guide Title' : 'Book Title'}
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  itemModalType === 'guide'
                    ? 'Enter guide title...'
                    : 'Enter book title...'
                }
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-black text-slate-700 dark:text-slate-300 mb-1">
                  Class Name
                </label>
                <select
                  value={classId}
                  onChange={(e) => setClassId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-slate-100"
                >
                  {allClasses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.displayName} ({c.urduName})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-black text-slate-700 dark:text-slate-300 mb-1">
                  Subject
                </label>
                <input
                  type="text"
                  list="gps-book-subjects-datalist"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g. Mathematics, Urdu..."
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-slate-100"
                />
                <datalist id="gps-book-subjects-datalist">
                  <option value="English" />
                  <option value="Urdu" />
                  <option value="Mathematics" />
                  <option value="General Knowledge" />
                  <option value="General Science" />
                  <option value="Islamiat" />
                  <option value="Pashto" />
                  <option value="Social Studies" />
                  <option value="Nazra Quran" />
                </datalist>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-black text-slate-700 dark:text-slate-300 mb-1">
                  Language
                </label>
                <select
                  value={bookLanguage}
                  onChange={(e) => setBookLanguage(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-slate-100"
                >
                  <option value="English">English</option>
                  <option value="Urdu">Urdu</option>
                  <option value="Pashto">Pashto</option>
                  <option value="Arabic">Arabic</option>
                  <option value="Bilingual">Bilingual</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-black text-slate-700 dark:text-slate-300 mb-1">
                  Upload Date
                </label>
                <FormattedDateInput
                  value={uploadDate}
                  onChange={setUploadDate}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-black text-slate-700 dark:text-slate-300 mb-1">
                Optional Description / Notes
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional edition, chapter notes, or teacher reference..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <input
                ref={pdfInputRef}
                type="file"
                accept={`${SUPPORTED_UPLOAD_ACCEPT},*/*`}
                onChange={handlePdfFileUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={handleModalUploadClick}
                disabled={isAttachingFile}
                className="w-full py-3 px-3 rounded-xl border-2 border-dashed border-emerald-500/70 bg-emerald-50/70 dark:bg-emerald-950/30 hover:bg-emerald-100/70 text-xs font-black text-emerald-800 dark:text-emerald-200 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Upload size={16} />
                <span className="truncate">
                  {isAttachingFile
                    ? 'Uploading file...'
                    : uploadedFileName
                    ? `${uploadedFileName}${uploadedFileSize ? ` (${uploadedFileSize})` : ''}${detectedPageCount > 1 ? ` · ${detectedPageCount} pages` : ''}`
                    : 'Upload File (PDF / DOCX / Image / Spreadsheet)'}
                </span>
              </button>
            </div>

            <div className="gps-btn-row pt-2">
              <button
                type="button"
                onClick={() => setShowItemModal(false)}
                className="gps-btn bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300/80"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="gps-btn bg-emerald-600 hover:bg-emerald-500 text-white shadow-md"
              >
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Simplified Add/Edit Book Demand Modal (ONLY Book Name, Class Name, New/Old) */}
      {showDemandModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveDemandRecord}
            className="bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl p-5 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-black text-slate-900 dark:text-slate-100">
                {editingDemand ? 'Edit Book Entry' : 'Add Book Entry'}
              </h3>
              <button
                type="button"
                onClick={() => setShowDemandModal(false)}
                aria-label="Close modal"
                className="gps-btn-icon bg-slate-100 hover:bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              >
                <X size={16} />
              </button>
            </div>

            <div className="gps-btn-row">
              <button
                type="button"
                onClick={() => setDemandBookCategory('New')}
                className={`gps-btn gps-btn-sm ${
                  demandBookCategory === 'New'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-slate-50 text-slate-600 border-slate-200'
                }`}
              >
                New
              </button>
              <button
                type="button"
                onClick={() => setDemandBookCategory('Old')}
                className={`gps-btn gps-btn-sm ${
                  demandBookCategory === 'Old'
                    ? 'bg-amber-600 text-white border-amber-600'
                    : 'bg-slate-50 text-slate-600 border-slate-200'
                }`}
              >
                Old
              </button>
            </div>

            <div>
              <label className="block text-[11px] font-black text-slate-700 dark:text-slate-300 mb-1">
                Book Name
              </label>
              <input
                type="text"
                required
                value={demandBookName}
                onChange={(e) => setDemandBookName(e.target.value)}
                placeholder="Enter book name..."
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-[11px] font-black text-slate-700 dark:text-slate-300 mb-1">
                Class Name
              </label>
              <select
                value={demandClassId}
                onChange={(e) => setDemandClassId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-slate-100"
              >
                {allClasses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.displayName} ({c.urduName})
                  </option>
                ))}
              </select>
            </div>

            <div className="gps-btn-row pt-2">
              <button
                type="button"
                onClick={() => setShowDemandModal(false)}
                className="gps-btn bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300/80"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="gps-btn bg-emerald-600 hover:bg-emerald-500 text-white"
              >
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Simplified Add/Edit Old Book Modal (ONLY Book Name & Class Name) */}
      {showOldBookModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveOldBook}
            className="bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl p-5 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-black text-slate-900 dark:text-slate-100">
                {editingOldBook ? 'Edit Old Book' : 'Add Old Book'}
              </h3>
              <button
                type="button"
                onClick={() => setShowOldBookModal(false)}
                aria-label="Close modal"
                className="gps-btn-icon bg-slate-100 hover:bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              >
                <X size={16} />
              </button>
            </div>

            <div>
              <label className="block text-[11px] font-black text-slate-700 dark:text-slate-300 mb-1">
                Book Name
              </label>
              <input
                type="text"
                required
                value={oldBookName}
                onChange={(e) => setOldBookName(e.target.value)}
                placeholder="Enter old book name..."
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-[11px] font-black text-slate-700 dark:text-slate-300 mb-1">
                Class Name
              </label>
              <select
                value={oldBookClassId}
                onChange={(e) => setOldBookClassId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-slate-100"
              >
                {allClasses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.displayName} ({c.urduName})
                  </option>
                ))}
              </select>
            </div>

            <div className="gps-btn-row pt-2">
              <button
                type="button"
                onClick={() => setShowOldBookModal(false)}
                className="gps-btn bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300/80"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="gps-btn bg-amber-600 hover:bg-amber-500 text-white"
              >
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-sm rounded-3xl p-5 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4">
            <h4 className="text-base font-black text-slate-900 dark:text-slate-100">
              Confirm Deletion
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 font-semibold">
              Are you sure you want to delete <strong>{deleteConfirm.label}</strong>?
            </p>
            <div className="gps-btn-row">
              <button
                type="button"
                onClick={() => setDeleteConfirm(null)}
                className="gps-btn bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300/80"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleExecuteDelete}
                className="gps-btn bg-rose-600 hover:bg-rose-500 text-white"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
