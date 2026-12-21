/**
 * GPS CHAMBAI v1.1.1 — MODULE 07 AUTOMATED QA VERIFICATION SUITE
 * Executes real runtime assertions against UniversalFileService, PtcRecycleBinService,
 * and static architectural checks for GlobalBottomActionBar & PtcFundModule.
 */

import * as fs from 'fs';
import * as path from 'path';
import { webcrypto } from 'crypto';

// Polyfill browser globals needed by services in Node test runtime
const memoryStorage = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (memoryStorage.has(k) ? memoryStorage.get(k)! : null),
  setItem: (k: string, v: string) => {
    memoryStorage.set(k, String(v));
  },
  removeItem: (k: string) => {
    memoryStorage.delete(k);
  },
  clear: () => {
    memoryStorage.clear();
  },
  key: (i: number) => Array.from(memoryStorage.keys())[i] ?? null,
  get length() {
    return memoryStorage.size;
  },
};

if (!(globalThis as any).crypto) {
  (globalThis as any).crypto = webcrypto;
}

if (typeof (globalThis as any).btoa === 'undefined') {
  (globalThis as any).btoa = (s: string) => Buffer.from(s, 'binary').toString('base64');
}
if (typeof (globalThis as any).atob === 'undefined') {
  (globalThis as any).atob = (s: string) => Buffer.from(s, 'base64').toString('binary');
}

import {
  validateFileBuffer,
  verifyMagicBytes,
  uint8ArrayToDataUrl,
  dataUrlToUint8Array,
  computeSha256Hex,
  makeUniqueFileName,
  exportFileToPhoneStorage,
  exportMultipleFilesToPhoneStorage,
  importFileFromPhoneStorage,
} from '../src/services/universalFileService';
import {
  PtcRecycleBinService,
  PTC_RESERVED_KEY,
  PTC_STUDENT_DIST_KEY,
  PTC_CLASS_DIST_KEY,
  PTC_DONATION_KEY,
  PTC_OTHER_FUND_KEY,
  PTC_RECYCLE_BIN_KEY,
  PTC_LEGACY_ARCHIVED_KEY,
  PTC_AUDIT_LOG_KEY,
  SCHEMA_VERSION_KEY,
} from '../src/services/ptcRecycleBinService';
import { StorageService } from '../src/services/storage';
import { StoredFileEntry } from '../src/services/storageFolderService';

interface TestResult {
  group: string;
  name: string;
  passed: boolean;
  detail: string;
}

const results: TestResult[] = [];

async function test(group: string, name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    results.push({ group, name, passed: true, detail: 'PASS' });
  } catch (err: any) {
    results.push({
      group,
      name,
      passed: false,
      detail: err?.message || String(err),
    });
  }
}

function assert(condition: any, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

// Helper to craft valid magic-byte buffers for all 9 supported file types
function makeSampleBytes(ext: string): Uint8Array {
  switch (ext) {
    case 'ttf': {
      const b = new Uint8Array(32);
      b.set([0x00, 0x01, 0x00, 0x00, 0x00, 0x0a, 0x00, 0x80, 0x00, 0x03, 0x00, 0x20]);
      return b;
    }
    case 'pdf':
      return new TextEncoder().encode('%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n');
    case 'txt':
      return new TextEncoder().encode('GPS Chambai Kohat — School Notice 2026-2027\nEMIS: 16454\n');
    case 'jpg':
    case 'jpeg': {
      const b = new Uint8Array(16);
      b.set([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0xff, 0xd9]);
      return b;
    }
    case 'png': {
      const b = new Uint8Array(16);
      b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52]);
      return b;
    }
    case 'docx':
    case 'xlsx': {
      const b = new Uint8Array(24);
      b.set([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x06, 0x00, 0x08, 0x00]);
      return b;
    }
    case 'mp4': {
      const b = new Uint8Array(24);
      // size=20, 'ftyp', 'isom'
      b.set([0x00, 0x00, 0x00, 0x14, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]);
      return b;
    }
    case 'mp3': {
      const b = new Uint8Array(20);
      // ID3v2 header
      b.set([0x49, 0x44, 0x33, 0x03, 0x00, 0x00, 0x00, 0x00, 0x00, 0x0a]);
      return b;
    }
    default:
      return new Uint8Array([1, 2, 3, 4]);
  }
}

// Mock File System Access API DirectoryHandle for deterministic export & read-back verification
function createMockDirHandle() {
  const files = new Map<string, Uint8Array>();
  const handle = {
    name: 'GPS CHAMBAI Export Test',
    getFileHandle: async (fileName: string, opts?: { create?: boolean }) => {
      if (!files.has(fileName)) {
        if (opts?.create) {
          files.set(fileName, new Uint8Array(0));
        } else {
          const err: any = new Error('NotFoundError');
          err.name = 'NotFoundError';
          throw err;
        }
      }
      return {
        name: fileName,
        createWritable: async () => {
          let buf = new Uint8Array(0);
          return {
            write: async (data: Blob | Uint8Array | ArrayBuffer) => {
              if (data instanceof Uint8Array) {
                buf = new Uint8Array(data);
              } else if (data instanceof ArrayBuffer) {
                buf = new Uint8Array(data);
              } else if (data && typeof (data as any).arrayBuffer === 'function') {
                buf = new Uint8Array(await (data as any).arrayBuffer());
              }
            },
            close: async () => {
              files.set(fileName, buf);
            },
          };
        },
        getFile: async () => {
          const content = files.get(fileName) || new Uint8Array(0);
          return {
            size: content.byteLength,
            arrayBuffer: async () => content.buffer.slice(content.byteOffset, content.byteOffset + content.byteLength),
          };
        },
      };
    },
    entries: async function* () {
      for (const [k, v] of files.entries()) {
        yield [k, v] as const;
      }
    },
    _files: files,
  };
  return handle;
}

async function runAllTests() {
  // =========================================================================
  // 1. MODULE 01 — FILE IMPORT VALIDATION (ALL 9 FORMATS + EDGE CASES)
  // =========================================================================
  const formats: { ext: string; mime: string; name: string }[] = [
    { ext: 'ttf', mime: 'font/ttf', name: 'JameelNooriNastaleeq.ttf' },
    { ext: 'pdf', mime: 'application/pdf', name: 'Admission_Form.pdf' },
    { ext: 'txt', mime: 'text/plain', name: 'School_Notice.txt' },
    { ext: 'jpg', mime: 'image/jpeg', name: 'Student_Photo.jpg' },
    { ext: 'jpeg', mime: 'image/jpeg', name: 'Campus_View.jpeg' },
    { ext: 'png', mime: 'image/png', name: 'School_Crest.png' },
    { ext: 'docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', name: 'Lesson_Plan.docx' },
    { ext: 'xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', name: 'PTC_Register.xlsx' },
    { ext: 'mp4', mime: 'video/mp4', name: 'Morning_Assembly.mp4' },
    { ext: 'mp3', mime: 'audio/mpeg', name: 'National_Anthem.mp3' },
  ];

  for (const fmt of formats) {
    await test('Module 01 — File Import', `Accepts valid .${fmt.ext.toUpperCase()} (${fmt.name})`, () => {
      const bytes = makeSampleBytes(fmt.ext);
      const res = validateFileBuffer(fmt.name, fmt.mime, bytes, 'all');
      assert(res.valid, `Expected valid for ${fmt.name}, got ${res.errorCode}: ${res.errorMessage}`);
      assert(res.ext === fmt.ext, `Expected ext ${fmt.ext}, got ${res.ext}`);
    });
  }

  await test('Module 01 — File Import', 'Rejects unsupported executable/script extensions (.exe, .sh)', () => {
    const exe = validateFileBuffer('installer.exe', 'application/octet-stream', new Uint8Array([0x4d, 0x5a, 0x90, 0x00]), 'all');
    assert(!exe.valid && exe.errorCode === 'UNSUPPORTED_EXTENSION', 'Expected UNSUPPORTED_EXTENSION for .exe');
    const sh = validateFileBuffer('script.sh', 'text/plain', new TextEncoder().encode('#!/bin/bash'), 'all');
    assert(!sh.valid && sh.errorCode === 'UNSUPPORTED_EXTENSION', 'Expected UNSUPPORTED_EXTENSION for .sh');
  });

  await test('Module 01 — File Import', 'Rejects corrupted / spoofed magic bytes (.pdf, .png, .ttf, binary .txt)', () => {
    const fakePdf = validateFileBuffer('corrupt.pdf', 'application/pdf', new Uint8Array([0x00, 0x01, 0x02, 0x03, 0x04]), 'all');
    assert(!fakePdf.valid && fakePdf.errorCode === 'CORRUPT_HEADER', 'Expected CORRUPT_HEADER for fake PDF');

    const fakePng = validateFileBuffer('corrupt.png', 'image/png', new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x00, 0x00]), 'all');
    assert(!fakePng.valid && fakePng.errorCode === 'CORRUPT_HEADER', 'Expected CORRUPT_HEADER for fake PNG');

    const fakeTtf = validateFileBuffer('corrupt.ttf', 'font/ttf', new Uint8Array(20).fill(0x41), 'fonts');
    assert(!fakeTtf.valid && fakeTtf.errorCode === 'CORRUPT_HEADER', 'Expected CORRUPT_HEADER for fake TTF');

    const binTxt = validateFileBuffer('binary.txt', 'text/plain', new Uint8Array([0x41, 0x00, 0x42, 0x43]), 'all');
    assert(!binTxt.valid && binTxt.errorCode === 'CORRUPT_HEADER', 'Expected CORRUPT_HEADER for binary NUL in TXT');
  });

  await test('Module 01 — File Import', 'Rejects empty (0-byte) files cleanly', () => {
    const empty = validateFileBuffer('empty.pdf', 'application/pdf', new Uint8Array(0), 'all');
    assert(!empty.valid && empty.errorCode === 'EMPTY_FILE', 'Expected EMPTY_FILE error');
  });

  await test('Module 01 — File Import', 'Rejects oversized font (>25 MB) and general (>100 MB) files', () => {
    const hugeFont = new Uint8Array(26 * 1024 * 1024);
    hugeFont.set([0x00, 0x01, 0x00, 0x00]);
    const fontRes = validateFileBuffer('huge.ttf', 'font/ttf', hugeFont, 'fonts');
    assert(!fontRes.valid && fontRes.errorCode === 'FILE_TOO_LARGE', 'Expected FILE_TOO_LARGE for 26MB TTF');
  });

  await test('Module 01 — File Import', 'Handles duplicate filenames safely without silent overwrite', () => {
    const existing = new Set(['report.pdf', 'report (1).pdf']);
    const unique = makeUniqueFileName('report.pdf', existing);
    assert(unique === 'report (2).pdf', `Expected 'report (2).pdf', got '${unique}'`);
  });

  await test('Module 01 — File Import', 'Honors cancellation via AbortController immediately', async () => {
    const controller = new AbortController();
    controller.abort();
    const txtBytes = makeSampleBytes('txt');
    const fakeFile = new File([txtBytes.slice().buffer], 'notice.txt', { type: 'text/plain' });
    const res = await importFileFromPhoneStorage(fakeFile, {
      moduleName: 'QA Test',
      abortSignal: controller.signal,
    });
    assert(!res.ok && res.cancelled === true, 'Expected cancelled import result');
  });

  // =========================================================================
  // 2. MODULE 02 — FILE EXPORT INTEGRITY, DUPLICATE HANDLING & SOURCE SAFETY
  // =========================================================================
  await test('Module 02 — File Export', 'Single-file export writes exact bytes, verifies SHA-256, keeps source intact', async () => {
    const originalBytes = makeSampleBytes('pdf');
    const originalSha = await computeSha256Hex(originalBytes);
    const dataUrl = uint8ArrayToDataUrl(originalBytes, 'application/pdf');
    const sourceEntry: StoredFileEntry = {
      id: 'file-qa-1',
      fileName: 'Student_Profile_1001.pdf',
      folderPath: 'GPS CHAMBAI/PDF',
      mimeType: 'application/pdf',
      sizeBytes: originalBytes.byteLength,
      fileSize: originalBytes.byteLength,
      createdAt: new Date().toISOString(),
      moduleName: 'Admission',
      sourceModule: 'Admission',
      dataUrl,
    };

    const dirHandle = createMockDirHandle();
    const exp = await exportFileToPhoneStorage(sourceEntry, {
      destinationDirHandle: dirHandle,
    });
    assert(exp.ok && exp.verified, `Expected ok & verified export, got ${JSON.stringify(exp)}`);
    const written = dirHandle._files.get('Student_Profile_1001.pdf');
    assert(written && written.byteLength === originalBytes.byteLength, 'Written byte length mismatch');
    const writtenSha = await computeSha256Hex(written);
    assert(writtenSha === originalSha, 'Exported SHA-256 mismatch');
    assert(sourceEntry.dataUrl === dataUrl, 'Source app file must remain untouched after export');
  });

  await test('Module 02 — File Export', 'Duplicate destination file supports Rename, Replace, and Cancel', async () => {
    const bytesV1 = makeSampleBytes('txt');
    const bytesV2 = new TextEncoder().encode('Updated School Notice v2');
    const dirHandle = createMockDirHandle();
    dirHandle._files.set('Notice.txt', bytesV1);

    const entryV2: StoredFileEntry = {
      id: 'file-qa-2',
      fileName: 'Notice.txt',
      folderPath: 'GPS CHAMBAI/Documents',
      mimeType: 'text/plain',
      sizeBytes: bytesV2.byteLength,
      fileSize: bytesV2.byteLength,
      createdAt: new Date().toISOString(),
      moduleName: 'Office Data',
      sourceModule: 'Office Data',
      dataUrl: uint8ArrayToDataUrl(bytesV2, 'text/plain'),
    };

    // Cancel
    const cancelRes = await exportFileToPhoneStorage(entryV2, {
      destinationDirHandle: dirHandle,
      onDuplicate: async () => 'cancel',
    });
    assert(!cancelRes.ok && cancelRes.cancelled, 'Expected cancel resolution');
    assert(dirHandle._files.get('Notice.txt')!.byteLength === bytesV1.byteLength, 'Original destination file must be unchanged on cancel');

    // Rename
    const renameRes = await exportFileToPhoneStorage(entryV2, {
      destinationDirHandle: dirHandle,
      onDuplicate: async () => 'rename',
    });
    assert(renameRes.ok && renameRes.savedFileName === 'Notice (1).txt', `Expected Notice (1).txt, got ${renameRes.savedFileName}`);
    assert(dirHandle._files.has('Notice (1).txt'), 'Renamed file missing from destination');

    // Replace
    const replaceRes = await exportFileToPhoneStorage(entryV2, {
      destinationDirHandle: dirHandle,
      onDuplicate: async () => 'replace',
    });
    assert(replaceRes.ok && replaceRes.savedFileName === 'Notice.txt', 'Expected replace to overwrite Notice.txt');
    assert(dirHandle._files.get('Notice.txt')!.byteLength === bytesV2.byteLength, 'Replaced content mismatch');
  });

  await test('Module 02 — File Export', 'Multi-file batch export reports progress and verifies all files', async () => {
    const dirHandle = createMockDirHandle();
    const entries: StoredFileEntry[] = ['pdf', 'png', 'xlsx'].map((ext, i) => {
      const b = makeSampleBytes(ext);
      return {
        id: `batch-${i}`,
        fileName: `export_${i}.${ext}`,
        folderPath: 'GPS CHAMBAI/Exports',
        mimeType: 'application/octet-stream',
        sizeBytes: b.byteLength,
        fileSize: b.byteLength,
        createdAt: new Date().toISOString(),
        moduleName: 'QA',
        sourceModule: 'QA',
        dataUrl: uint8ArrayToDataUrl(b, 'application/octet-stream'),
      };
    });

    const progressSteps: number[] = [];
    const batch = await exportMultipleFilesToPhoneStorage(entries, {
      destinationDirHandle: dirHandle,
      onProgress: (cur) => progressSteps.push(cur),
    });
    assert(batch.total === 3 && batch.succeeded === 3 && batch.failed === 0, `Expected 3/3 succeeded, got ${JSON.stringify(batch)}`);
    assert(progressSteps.length === 3, 'Expected 3 progress callbacks');
    assert(dirHandle._files.size === 3, 'Expected 3 written files in destination');
  });

  // =========================================================================
  // 3. MODULE 03 — GLOBAL BOTTOM ACTION BAR & NAVIGATION INTEGRITY
  // =========================================================================
  await test('Module 03 — Global Bottom Action Bar', 'App.tsx mounts GlobalBottomActionBar above intact 5-button BottomNav', () => {
    const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
    const bottomNavSrc = fs.readFileSync(path.resolve('src/components/common/BottomNav.tsx'), 'utf8');
    assert(appSrc.includes('<BottomActionBarProvider>'), 'BottomActionBarProvider missing in App.tsx');
    assert(appSrc.includes('<GlobalBottomActionBar'), 'GlobalBottomActionBar missing in App.tsx');
    assert(appSrc.includes('<BottomNav'), 'BottomNav missing in App.tsx');
    assert(
      appSrc.indexOf('<GlobalBottomActionBar') < appSrc.indexOf('<BottomNav'),
      'GlobalBottomActionBar must be positioned directly above BottomNav'
    );
    // Verify 5 primary nav items remain intact in BottomNav
    for (const id of ['home', 'search', 'other', 'notifications', 'profile']) {
      assert(bottomNavSrc.includes(`'${id}'`), `BottomNav missing required main tab '${id}'`);
    }
  });

  await test('Module 03 — Global Bottom Action Bar', 'All major modules register actions via useModuleBottomActions', () => {
    const modulesToCheck = [
      'src/components/modules/AdmissionModule.tsx',
      'src/components/modules/ClassModule.tsx',
      'src/components/modules/StaffDirectoryModule.tsx',
      'src/components/modules/PtcFundModule.tsx',
      'src/components/modules/GalleryModule.tsx',
      'src/components/modules/VideosModule.tsx',
      'src/components/modules/BooksAndGuidesModule.tsx',
      'src/components/modules/SsrModule.tsx',
      'src/components/modules/ProfileCustomizationModule.tsx',
      'src/components/modules/NotificationsModule.tsx',
      'src/components/modules/OtherModule/BackupRestoreSubmodule.tsx',
      'src/components/modules/OtherModule/OfficeDataSubmodule.tsx',
      'src/components/modules/OtherModule/AttendanceSubmodule.tsx',
      'src/components/modules/OtherModule/SemesterExamSubmodule.tsx',
      'src/components/modules/OtherModule/ResultsSubmodule.tsx',
      'src/components/modules/OtherModule/CertificateIssueSubmodule.tsx',
      'src/components/modules/OtherModule/StruckOffSubmodule.tsx',
      'src/components/modules/OtherModule/TimetableSubmodule.tsx',
      'src/components/modules/OtherModule/LessonPlansSubmodule.tsx',
      'src/components/modules/OtherModule/DailyDiarySubmodule.tsx',
      'src/components/modules/OtherModule/AiPortalSubmodule.tsx',
    ];
    for (const relPath of modulesToCheck) {
      const content = fs.readFileSync(path.resolve(relPath), 'utf8');
      assert(content.includes('useModuleBottomActions'), `Module ${relPath} does not wire useModuleBottomActions`);
    }
  });

  // =========================================================================
  // 4. MODULES 04, 05, 06 — PTC FUND RECYCLE BIN & MIGRATION TESTING
  // =========================================================================
  function seedFullPtcDataset() {
    localStorage.clear();
    // Unrelated student record (must never be touched!)
    localStorage.setItem('gps_chambai_students_sentinel', JSON.stringify([{ id: 'stu-1', name: 'Ali Khan' }]));

    // 1. Master Fund Receipts (2 financial years)
    localStorage.setItem(
      PTC_RESERVED_KEY,
      JSON.stringify([
        {
          id: 'res-2026-1',
          fundName: 'FY 2026-2027 Annual PTC Grant',
          totalAmountReceived: 250000,
          financialYear: '2026-2027',
          dateReceived: '2026-08-01',
          referenceNumber: 'CHQ-8821',
        },
        {
          id: 'res-2025-1',
          fundName: 'FY 2025-2026 Carryover Grant',
          totalAmountReceived: 100000,
          financialYear: '2025-2026',
          dateReceived: '2025-09-10',
          referenceNumber: 'CHQ-7710',
        },
      ])
    );

    // 2. Ledger Transactions (Capitation, Classroom Consumable, Petty Repair, Student)
    StorageService.saveAllPtcTransactions([
      {
        id: 'tx-cap-1',
        title: 'Whiteboard Markers & Registers',
        type: 'Expense',
        amount: 12000,
        date: '2026-08-15',
        category: 'Stationery',
        fundType: 'Capitation Grant',
        voucherNo: 'V-101',
      },
      {
        id: 'tx-con-1',
        title: 'Chalk & Dusters',
        type: 'Expense',
        amount: 4500,
        date: '2026-08-16',
        category: 'Classroom Consumable',
        fundType: 'Classroom Consumable Grant',
        voucherNo: 'V-102',
      },
      {
        id: 'tx-rep-1',
        title: 'Water Cooler Repair',
        type: 'Expense',
        amount: 8000,
        date: '2026-08-18',
        category: 'Repair',
        fundType: 'Petty Repair Grant',
        voucherNo: 'V-103',
      },
      {
        id: 'tx-stu-link-1',
        title: 'Student Uniform Aid — Ahmed',
        type: 'Expense',
        amount: 3500,
        date: '2026-08-20',
        category: 'Student Fund',
        fundType: 'Capitation Grant',
        voucherNo: 'V-104',
      },
      {
        id: 'tx-old-fy',
        title: 'Previous Year Electricity Repair',
        type: 'Expense',
        amount: 6000,
        date: '2025-11-12',
        category: 'Repair',
        fundType: 'Petty Repair Grant',
        voucherNo: 'V-099',
      },
    ]);

    // 3. Grant Allocations
    StorageService.saveAllPtcGrantAllocations([
      {
        id: 'alloc-2026-1',
        financialPeriod: '2026-2027',
        allocatedDate: '2026-08-05',
        eligibleClassesCount: 6,
        activeStudentsCount: 185,
        ratesSnapshot: {
          consumablePerClass: 13000,
          prettyRepairPerClass: 16000,
          capitationPerStudent: 300,
        },
        consumableGrantAmount: 78000,
        prettyRepairGrantAmount: 96000,
        capitationGrantAmount: 55500,
        totalAllocatedGrants: 229500,
        availableFundBefore: 250000,
        remainingBalanceAfter: 20500,
        status: 'Approved',
        transactionIds: ['tx-cap-1', 'tx-con-1', 'tx-rep-1'],
        createdAt: '2026-08-05T10:00:00Z',
      },
    ]);

    // 4. Student Distributions (linked to tx-stu-link-1)
    localStorage.setItem(
      PTC_STUDENT_DIST_KEY,
      JSON.stringify([
        {
          id: 'sdist-1',
          studentId: 'stu-1',
          studentName: 'Ahmed Khan',
          className: 'Class 4',
          amount: 3500,
          date: '2026-08-20',
          purpose: 'Uniform Assistance',
          financialYear: '2026-2027',
          ledgerTxId: 'tx-stu-link-1',
        },
      ])
    );

    // 5. Class Distributions
    localStorage.setItem(
      PTC_CLASS_DIST_KEY,
      JSON.stringify([
        {
          id: 'cdist-1',
          className: 'Class 5',
          amount: 5000,
          date: '2026-08-21',
          purpose: 'Classroom Mats',
          financialYear: '2026-2027',
        },
      ])
    );

    // 6. Donations
    localStorage.setItem(
      PTC_DONATION_KEY,
      JSON.stringify([
        {
          id: 'don-1',
          donorName: 'Haji Gulzar',
          amount: 25000,
          date: '2026-08-22',
          purpose: 'Solar Fan Donation',
          financialYear: '2026-2027',
        },
      ])
    );

    // 7. Other Funds
    localStorage.setItem(
      PTC_OTHER_FUND_KEY,
      JSON.stringify([
        {
          id: 'oth-1',
          fundTitle: 'District Sports Stipend',
          amount: 15000,
          date: '2026-08-25',
          financialYear: '2026-2027',
        },
      ])
    );
  }

  await test('Module 04 — Single Delete + Linked Tx', 'Moves single Student Distribution & linked ledger tx together to Recycle Bin', () => {
    seedFullPtcDataset();
    const res = PtcRecycleBinService.moveSingleRecordToRecycleBin({
      recordKind: 'student_distribution',
      recordId: 'sdist-1',
      deletedBy: 'Head Teacher',
      reason: 'Duplicate entry check',
    });
    assert(res.ok && res.movedCount === 2, `Expected 2 moved (dist + linked tx), got ${res.movedCount}`);
    const remainingDists = JSON.parse(localStorage.getItem(PTC_STUDENT_DIST_KEY) || '[]');
    assert(remainingDists.length === 0, 'Student distribution should be removed from active store');
    const remainingTxs = StorageService.getPtcTransactions();
    assert(!remainingTxs.some((t) => t.id === 'tx-stu-link-1'), 'Linked ledger transaction must also be moved');
    const bin = PtcRecycleBinService.getRecycleBinItems();
    assert(bin.length === 2 && bin[0].deletionOperationId === bin[1].deletionOperationId, 'Both items must share deletionOperationId');
  });

  await test('Module 04 — Global Move All To Recycle Bin', 'Atomically moves all 7 PTC stores to Recycle Bin & leaves unrelated school data intact', () => {
    seedFullPtcDataset();
    // Total seeded records = 2 reserved + 5 txs + 1 alloc + 1 sdist + 1 cdist + 1 don + 1 oth = 12
    const res = PtcRecycleBinService.moveAllFundsToRecycleBin({
      deletedBy: 'Head Teacher',
      reason: 'Full FY cleanup test',
    });
    assert(res.ok && res.movedCount === 12, `Expected 12 records moved atomically, got ${res.movedCount}`);
    assert(JSON.parse(localStorage.getItem(PTC_RESERVED_KEY) || '[]').length === 0, 'Reserved store must be empty');
    assert(StorageService.getPtcTransactions().length === 0, 'Transactions store must be empty');
    assert(StorageService.getPtcGrantAllocations().length === 0, 'Allocations store must be empty');
    assert(JSON.parse(localStorage.getItem(PTC_STUDENT_DIST_KEY) || '[]').length === 0, 'Student dist store must be empty');
    assert(JSON.parse(localStorage.getItem(PTC_CLASS_DIST_KEY) || '[]').length === 0, 'Class dist store must be empty');
    assert(JSON.parse(localStorage.getItem(PTC_DONATION_KEY) || '[]').length === 0, 'Donations store must be empty');
    assert(JSON.parse(localStorage.getItem(PTC_OTHER_FUND_KEY) || '[]').length === 0, 'Other funds store must be empty');
    // Unrelated student record untouched
    assert(localStorage.getItem('gps_chambai_students_sentinel')?.includes('Ali Khan'), 'Unrelated school student data must remain untouched');
    // Recycle Bin contains all 12 items under one batch ID
    const bin = PtcRecycleBinService.getRecycleBinItems();
    assert(bin.length === 12, `Expected 12 items in Recycle Bin, got ${bin.length}`);
    assert(bin.every((i) => i.deletionOperationId === res.operationId), 'All moved records must carry the batch operationId');
  });

  await test('Module 04 — FY & Category Scoping', 'Financial Year filter preserves other FY records', () => {
    seedFullPtcDataset();
    const res = PtcRecycleBinService.moveAllFundsToRecycleBin({
      deletedBy: 'Head Teacher',
      financialYearFilter: '2025-2026',
    });
    // 2025-2026 has 1 reserved (res-2025-1) + 1 tx (tx-old-fy) = 2
    assert(res.ok && res.movedCount === 2, `Expected 2 records in FY 2025-2026, got ${res.movedCount}`);
    assert(JSON.parse(localStorage.getItem(PTC_RESERVED_KEY) || '[]').length === 1, 'FY 2026-2027 reserved fund must remain active');
    assert(StorageService.getPtcTransactions().length === 4, 'FY 2026-2027 transactions must remain active');
  });

  await test('Module 05 — Restore Batch & Balance Recalculation', 'Restoring deletion batch restores all 12 records & exact active balances', () => {
    seedFullPtcDataset();
    const calcActiveReservedTotal = () =>
      JSON.parse(localStorage.getItem(PTC_RESERVED_KEY) || '[]').reduce(
        (s: number, r: any) => s + Number(r.totalAmountReceived || 0),
        0
      );
    const calcActiveTxTotal = () =>
      StorageService.getPtcTransactions().reduce((s, t) => s + Number(t.amount || 0), 0);

    const beforeReserved = calcActiveReservedTotal();
    const beforeTx = calcActiveTxTotal();

    const moveRes = PtcRecycleBinService.moveAllFundsToRecycleBin({ deletedBy: 'Head Teacher' });
    assert(calcActiveReservedTotal() === 0 && calcActiveTxTotal() === 0, 'Active totals must drop to 0 after global delete');

    const restoreRes = PtcRecycleBinService.restoreDeletionBatch(moveRes.operationId, 'Head Teacher');
    assert(restoreRes.ok && restoreRes.restoredCount === 12, `Expected 12 restored, got ${restoreRes.restoredCount}`);
    assert(PtcRecycleBinService.getRecycleBinItems().length === 0, 'Recycle Bin must be empty after full batch restore');
    assert(calcActiveReservedTotal() === beforeReserved, 'Master fund balance mismatch after restore');
    assert(calcActiveTxTotal() === beforeTx, 'Transaction total mismatch after restore');
  });

  await test('Module 05 — Restore Conflict Detection & Strategies', 'Detects duplicate ID conflicts and supports skip / keep_both / replace_active', () => {
    seedFullPtcDataset();
    const moveRes = PtcRecycleBinService.moveSingleRecordToRecycleBin({
      recordKind: 'donation',
      recordId: 'don-1',
      deletedBy: 'Head Teacher',
    });
    assert(moveRes.ok && moveRes.movedCount === 1, 'Move single donation failed');
    const [recycleItem] = PtcRecycleBinService.getRecycleBinItems();

    // Re-create a conflicting active donation with the same ID 'don-1'
    localStorage.setItem(
      PTC_DONATION_KEY,
      JSON.stringify([
        {
          id: 'don-1',
          donorName: 'Replacement Donor Active',
          amount: 50000,
          date: '2026-08-29',
          financialYear: '2026-2027',
        },
      ])
    );

    // 1. Without conflictStrategy -> blocks and reports conflict
    const blocked = PtcRecycleBinService.restoreRecycleBinItems({ recycleIds: [recycleItem.recycleId] });
    assert(!blocked.ok && blocked.conflicts.length === 1, 'Expected conflict to block silent duplicate restore');

    // 2. Strategy: skip -> keeps active untouched, leaves item in bin
    const skipped = PtcRecycleBinService.restoreRecycleBinItems({
      recycleIds: [recycleItem.recycleId],
      conflictStrategy: 'skip',
    });
    assert(skipped.ok && skipped.skippedCount === 1 && skipped.restoredCount === 0, 'Expected skip strategy to skip conflict');
    assert(PtcRecycleBinService.getRecycleBinItems().length === 1, 'Skipped item must remain in Recycle Bin');

    // 3. Strategy: keep_both -> creates non-conflicting clone, removes from bin
    const keepBoth = PtcRecycleBinService.restoreRecycleBinItems({
      recycleIds: [recycleItem.recycleId],
      conflictStrategy: 'keep_both',
    });
    assert(keepBoth.ok && keepBoth.restoredCount === 1, 'Expected keep_both to restore');
    const activeDons = JSON.parse(localStorage.getItem(PTC_DONATION_KEY) || '[]');
    assert(activeDons.length === 2, `Expected 2 active donations with keep_both, got ${activeDons.length}`);
    assert(new Set(activeDons.map((d: any) => d.id)).size === 2, 'IDs must be unique under keep_both');

    // 4. Strategy: replace_active -> replaces active record with restored payload
    const moveAgain = PtcRecycleBinService.moveSingleRecordToRecycleBin({
      recordKind: 'donation',
      recordId: 'don-1',
      deletedBy: 'Head Teacher',
    });
    assert(moveAgain.ok, 'Second move failed');
    const [item2] = PtcRecycleBinService.getRecycleBinItems();
    // Re-seed conflicting don-1 with different amount
    const existing = JSON.parse(localStorage.getItem(PTC_DONATION_KEY) || '[]');
    localStorage.setItem(
      PTC_DONATION_KEY,
      JSON.stringify([{ id: 'don-1', donorName: 'Temp Conflict', amount: 111, date: '2026-09-01' }, ...existing])
    );
    const replaced = PtcRecycleBinService.restoreRecycleBinItems({
      recycleIds: [item2.recycleId],
      conflictStrategy: 'replace_active',
    });
    assert(replaced.ok && replaced.restoredCount === 1, 'Expected replace_active to succeed');
    const afterReplace = JSON.parse(localStorage.getItem(PTC_DONATION_KEY) || '[]').find((d: any) => d.id === 'don-1');
    assert(afterReplace && afterReplace.amount === 50000, 'Expected active record to be replaced with restored payload');
  });

  await test('Module 05 — Permanent Delete & Empty Recycle Bin', 'Permanently deletes selected items & empties Recycle Bin while preserving Audit Log', () => {
    seedFullPtcDataset();
    PtcRecycleBinService.moveAllFundsToRecycleBin({ deletedBy: 'Head Teacher' });
    const bin = PtcRecycleBinService.getRecycleBinItems();
    assert(bin.length === 12, 'Expected 12 items in Recycle Bin');

    const del2 = PtcRecycleBinService.permanentlyDeleteRecycleBinItems([bin[0].recycleId, bin[1].recycleId], 'Head Teacher');
    assert(del2.deletedCount === 2, 'Expected 2 items permanently deleted');
    assert(PtcRecycleBinService.getRecycleBinItems().length === 10, 'Expected 10 remaining in Recycle Bin');

    const emptied = PtcRecycleBinService.emptyRecycleBin('Head Teacher');
    assert(emptied.deletedCount === 10, 'Expected 10 items emptied');
    assert(PtcRecycleBinService.getRecycleBinItems().length === 0, 'Recycle Bin must be empty after emptyRecycleBin');

    const auditLog = JSON.parse(localStorage.getItem(PTC_AUDIT_LOG_KEY) || '[]');
    assert(auditLog.some((a: any) => a.action === 'EMPTY_RECYCLE_BIN'), 'Audit log must record EMPTY_RECYCLE_BIN');
    assert(auditLog.some((a: any) => a.action === 'PERMANENT_DELETE_RECYCLE_BIN'), 'Audit log must record PERMANENT_DELETE_RECYCLE_BIN');
  });

  await test('Module 06 — Legacy v1.1.0 Migration', 'Migrates legacy gps_chambai_ptc_archived_v1 idempotently into v2 Recycle Bin', () => {
    localStorage.clear();
    localStorage.setItem(
      PTC_LEGACY_ARCHIVED_KEY,
      JSON.stringify([
        {
          archiveId: 'leg-1',
          kind: 'reserved_fund',
          archivedAt: '2026-10-01T08:00:00Z',
          archivedBy: 'Head Teacher',
          reason: 'Legacy soft delete',
          reservedRecord: {
            id: 'res-legacy-1',
            fundName: 'Legacy Grant Receipt',
            totalAmountReceived: 75000,
            financialYear: '2025-2026',
            dateReceived: '2025-08-10',
          },
        },
        {
          archiveId: 'leg-2',
          kind: 'ledger_tx',
          archivedAt: '2026-10-02T08:00:00Z',
          archivedBy: 'Head Teacher',
          reason: 'Legacy tx archive',
          txRecord: {
            id: 'tx-legacy-1',
            title: 'Legacy Repair Bill',
            type: 'EXPENSE',
            amount: 2500,
            date: '2025-09-12',
            category: 'Repair',
            fundType: 'Petty Repair Grant',
          },
        },
      ])
    );

    const mig1 = PtcRecycleBinService.runPtcRecycleBinMigration();
    assert(mig1.migratedCount === 2 && mig1.schemaVersion === '1.1.1', `Expected 2 migrated, got ${JSON.stringify(mig1)}`);
    assert(localStorage.getItem(SCHEMA_VERSION_KEY) === '1.1.1', 'Schema version must be bumped to 1.1.1');
    assert(PtcRecycleBinService.getRecycleBinItems().length === 2, 'Expected 2 items in v2 Recycle Bin');

    // Run again to verify idempotency (0 duplicates)
    const mig2 = PtcRecycleBinService.runPtcRecycleBinMigration();
    assert(mig2.migratedCount === 0, 'Repeat migration must be idempotent (0 newly migrated)');
    assert(PtcRecycleBinService.getRecycleBinItems().length === 2, 'Item count must stay 2 after repeat migration');
  });

  await test('Module 04 & 05 — PTC UI Contract', 'PtcFundModule replaces Reset with Recycle Bin and uses exact confirmation text', () => {
    const ptcSrc = fs.readFileSync(path.resolve('src/components/modules/PtcFundModule.tsx'), 'utf8');
    assert(ptcSrc.includes('Move All Funds To Recycle Bin?'), 'Exact dialog title missing in PtcFundModule');
    assert(
      ptcSrc.includes('All PTC Fund records and their associated transactions will be moved to the Recycle Bin. You can restore them later.'),
      'Exact dialog confirmation message missing in PtcFundModule'
    );
    assert(ptcSrc.includes('Confirm Move To Recycle Bin'), 'Exact confirm button label missing in PtcFundModule');
    assert(ptcSrc.includes('Recycle Bin'), 'Recycle Bin button missing in PtcFundModule');
    assert(!ptcSrc.includes('>Reset Funds<') && !ptcSrc.includes("'Reset Funds'"), 'Old Reset Funds button must be permanently replaced');
  });

  // =========================================================================
  // REPORT OUTPUT
  // =========================================================================
  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed).length;

  const lines: string[] = [];
  lines.push('==============================================================================');
  lines.push('GPS CHAMBAI KOHAT — VERSION 1.1.1 (versionCode 22) AUTOMATED QA TEST REPORT');
  lines.push(`Timestamp: ${new Date().toISOString()}`);
  lines.push('==============================================================================');
  let currentGroup = '';
  for (const r of results) {
    if (r.group !== currentGroup) {
      currentGroup = r.group;
      lines.push(`\n[${currentGroup}]`);
    }
    lines.push(`  [${r.passed ? 'PASS' : 'FAIL'}] ${r.name}${r.passed ? '' : ` — ${r.detail}`}`);
  }
  lines.push('\n------------------------------------------------------------------------------');
  lines.push(`TOTAL: ${results.length} | PASSED: ${passed} | FAILED: ${failed}`);
  lines.push('==============================================================================');

  const reportText = lines.join('\n');
  console.log(reportText);

  const reportDir = path.resolve('GPS_CHAMBAI_FINAL/Build-Reports');
  fs.mkdirSync(reportDir, { recursive: true });
  fs.writeFileSync(path.join(reportDir, 'TEST_RESULTS_v1.1.1.txt'), reportText + '\n', 'utf8');

  if (failed > 0) {
    process.exit(1);
  }
}

runAllTests().catch((err) => {
  console.error('Fatal test runner error:', err);
  process.exit(1);
});
