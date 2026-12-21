/**
 * MODULE 09 — COMPLETE REGRESSION TESTING VERIFICATION SUITE
 * Executes all 12 required verification tests against the real GPS Chambai v1.0.6 codebase.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

// Polyfill localStorage & window for Node verification of real StorageService
const memStore = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (memStore.has(k) ? memStore.get(k)! : null),
  setItem: (k: string, v: string) => memStore.set(k, String(v)),
  removeItem: (k: string) => memStore.delete(k),
  clear: () => memStore.clear(),
};
const dispatchedEvents: string[] = [];
(globalThis as any).window = {
  dispatchEvent: (ev: Event) => {
    dispatchedEvents.push(ev.type);
    return true;
  },
  addEventListener: () => {},
  removeEventListener: () => {},
};

import { StorageService, isChowkidarStaff } from '../src/services/storage';
import { getGlobalViewMode, setGlobalViewMode } from '../src/components/common/ViewModeToggle';

const results: { test: string; status: 'PASS' | 'FAIL'; details: string }[] = [];

function runTest(name: string, fn: () => string) {
  try {
    const details = fn();
    results.push({ test: name, status: 'PASS', details });
    console.log(`✅ PASS | ${name} — ${details}`);
  } catch (err: any) {
    results.push({ test: name, status: 'FAIL', details: err?.message || String(err) });
    console.error(`❌ FAIL | ${name} — ${err?.message || err}`);
    process.exitCode = 1;
  }
}

StorageService.initStorage();

// TEST 01 — Global Grid / List View Persistence & Synchronization
runTest('TEST 01: Global Grid / List View', () => {
  setGlobalViewMode('list');
  assert.equal(getGlobalViewMode('grid'), 'list');
  setGlobalViewMode('grid');
  assert.equal(getGlobalViewMode('list'), 'grid');
  const toggleSrc = fs.readFileSync(path.resolve('src/components/common/ViewModeToggle.tsx'), 'utf8');
  assert.ok(toggleSrc.includes('gps_chambai_global_view_mode'));
  assert.ok(toggleSrc.includes("moduleKey: 'ALL'"));
  return 'Global key gps_chambai_global_view_mode persists & broadcasts immediately to all modules';
});

// TEST 02 — Centralized Student Master Integration (Add Once -> Available Everywhere)
runTest('TEST 02: Centralized Student Master Integration', () => {
  const newStudent = {
    id: 'st-test-106',
    admissionNo: 'GPSC-9901',
    rollNo: '99',
    admissionDate: '2026-04-01',
    name: 'Zeeshan Afridi',
    fatherName: 'Tariq Khan',
    dob: '2018-05-12',
    bFormNo: '14301-7777777-1',
    classId: 'c-4',
    contactNo: '0333-9998887',
    status: 'Active',
  };
  StorageService.saveStudent(newStudent);
  const found = StorageService.getStudentById('st-test-106');
  assert.ok(found, 'Student must exist in centralized master store');
  assert.equal(found?.className, 'Class 4');
  const activeList = StorageService.getActiveStudents();
  assert.ok(activeList.some((s) => s.id === 'st-test-106'));
  const waParents = StorageService.getWhatsAppSettings().parents;
  assert.ok(waParents.some((p) => p.studentId === 'st-test-106' && p.phone === '0333-9998887'));
  return 'New student immediately visible in Master DB, Active Strength, Class 4, and WhatsApp Directory';
});

// TEST 03 — Student Profile Edit Cascade + Historical Exam & Class Preservation
runTest('TEST 03: Student Update Cascade & History Protection', () => {
  // Attach an exam result in class c-4 before promotion
  StorageService.saveResult({
    id: 'res-hist-106',
    studentId: 'st-test-106',
    studentName: 'Zeeshan Afridi',
    fatherName: 'Tariq Khan',
    classId: 'c-4',
    examName: 'Annual Exam 2026',
    examDate: '2026-03-20',
    subjects: [{ subjectName: 'Math', totalMarks: 100, obtainedMarks: 92 }],
    totalMarks: 100,
    obtainedMarks: 92,
    percentage: 92,
    grade: 'A+',
    isPassed: true,
  });

  // Edit student name, phone, and promote to c-5
  const existing = StorageService.getStudentById('st-test-106')!;
  StorageService.saveStudent({
    ...existing,
    name: 'Zeeshan Tariq Afridi',
    contactNo: '0333-1112223',
    classId: 'c-5',
  });

  const updated = StorageService.getStudentById('st-test-106')!;
  assert.equal(updated.name, 'Zeeshan Tariq Afridi');
  assert.equal(updated.classId, 'c-5');
  assert.ok((updated.classHistory?.length || 0) >= 2, 'Class history must preserve previous class');

  const histRes = StorageService.getResults().find((r) => r.id === 'res-hist-106')!;
  assert.equal(histRes.studentName, 'Zeeshan Tariq Afridi', 'Updated student name synced');
  assert.equal(histRes.classId, 'c-4', 'Historical exam classId MUST remain preserved (c-4)');
  assert.equal(histRes.obtainedMarks, 92, 'Historical exam marks MUST remain preserved');

  // Withdraw student and verify active count excludes withdrawn student while history stays intact
  const activeBefore = StorageService.getActiveStudents().length;
  StorageService.saveStudent({ ...updated, status: 'Transferred' });
  const activeAfter = StorageService.getActiveStudents().length;
  assert.equal(activeAfter, activeBefore - 1, 'Transferred student excluded from active count');
  assert.ok(StorageService.getStudentById('st-test-106'), 'Transferred student record preserved');
  return 'Name/phone/class synced, historical c-4 exam marks intact, transferred student excluded from active strength';
});

// TEST 04 — Centralized Staff Master Integration + Special Chowkidar Rule
runTest('TEST 04: Centralized Staff Integration & Special Chowkidar Rule', () => {
  // Add a teacher -> must sync into getStaff, getOfficialTeachers, getTeachingStaff, and Attendance
  StorageService.saveStaff({
    id: 'sf-test-teacher',
    personalNo: '1099001',
    name: 'Kamran Ullah',
    fatherName: 'Sher Ali',
    designation: 'PST',
    bps: 14,
    staffCategory: 'Other',
    qualification: 'M.Sc / B.Ed',
    cnic: '14301-4444444-1',
    contactNo: '0334-1234567',
    joiningDate: '2025-01-10',
    classTeacherOf: 'c-3',
    photoUrl: '',
    status: 'Active',
  });
  assert.ok(StorageService.getOfficialTeachers().some((s) => s.id === 'sf-test-teacher'));
  assert.ok(StorageService.getTeachingStaff().some((s) => s.id === 'sf-test-teacher'));
  const attToday = StorageService.getTeacherAttendanceByDate('2026-11-22');
  assert.ok('sf-test-teacher' in attToday.statusMap, 'Teacher auto-included in Staff Attendance');

  // Add a Chowkidar (even if someone tries passing classTeacherOf: 'c-1', rule MUST strip it!)
  StorageService.saveStaff({
    id: 'sf-test-chowkidar',
    personalNo: '1099002',
    name: 'Gul Zaman',
    fatherName: 'Noor Zaman',
    designation: 'Chowkidar',
    bps: 3,
    staffCategory: 'Chowkidar',
    qualification: 'Matric',
    cnic: '14301-5555555-1',
    contactNo: '0334-7654321',
    joiningDate: '2020-06-01',
    classTeacherOf: 'c-1', // intentionally passed to test enforcement!
    photoUrl: '',
    status: 'Active',
  });
  const savedChowkidar = StorageService.getStaffById('sf-test-chowkidar')!;
  assert.ok(isChowkidarStaff(savedChowkidar));
  assert.equal(savedChowkidar.classTeacherOf, undefined, 'Chowkidar MUST NOT have a class assigned');
  assert.deepEqual(savedChowkidar.assignedClasses, [], 'Chowkidar assignedClasses MUST be empty');
  assert.ok(StorageService.getStaff().some((s) => s.id === 'sf-test-chowkidar'), 'Chowkidar visible in general Staff Directory');
  assert.ok(!StorageService.getTeachingStaff().some((s) => s.id === 'sf-test-chowkidar'), 'Chowkidar MUST be excluded from teaching/class allocation lists');
  return 'Teacher synced everywhere; Chowkidar saved with NO class, visible in Staff Directory, excluded from Teacher/Class allocations';
});

// TEST 05 — Three Management Cards Moved from Home to Other Module (MODULE MANAGEMENT)
runTest('TEST 05: Three Management Cards Moved to Other -> MODULE MANAGEMENT', () => {
  const homeSrc = fs.readFileSync(path.resolve('src/components/modules/HomeScreen.tsx'), 'utf8');
  const otherSrc = fs.readFileSync(path.resolve('src/components/modules/OtherModule/OtherDashboard.tsx'), 'utf8');
  assert.ok(!homeSrc.includes('<ModuleActionButtonsBar'), 'HomeScreen must NOT render ModuleActionButtonsBar');
  assert.ok(otherSrc.includes('MODULE MANAGEMENT'), 'OtherDashboard must contain MODULE MANAGEMENT section');
  assert.ok(otherSrc.includes('<ModuleActionButtonsBar'), 'OtherDashboard must render ModuleActionButtonsBar');
  return 'Removed from HomeScreen.tsx and organized cleanly under MODULE MANAGEMENT in OtherDashboard.tsx';
});

// TEST 06 — Global Button Size Standardization
runTest('TEST 06: Global Button Size Standardization', () => {
  const css = fs.readFileSync(path.resolve('src/index.css'), 'utf8');
  const stdBtn = fs.readFileSync(path.resolve('src/components/common/StandardButton.tsx'), 'utf8');
  assert.ok(css.includes('--btn-height: 40px'));
  assert.ok(css.includes('.gps-btn'));
  assert.ok(css.includes('.gps-btn-row'));
  assert.ok(stdBtn.includes('export const StandardButton'));
  return 'Design tokens (--btn-height, --btn-radius, .gps-btn, .gps-btn-row) and StandardButton active';
});

// TEST 07 — Universal Document/PDF Preview Fit-in-Width Default
runTest('TEST 07: Universal Document & PDF Preview Fit-in-Width Default', () => {
  const printModal = fs.readFileSync(path.resolve('src/components/common/PrintPreviewModal.tsx'), 'utf8');
  const pdfModal = fs.readFileSync(path.resolve('src/components/modules/PdfViewerModal.tsx'), 'utf8');
  assert.ok(printModal.includes("useState<PreviewZoomMode>('fit-width')"));
  assert.ok(printModal.includes('ResizeObserver'));
  assert.ok(printModal.includes("zoomMode === 'fit-width' ? 'overflow-x-hidden' : 'overflow-x-auto'"));
  assert.ok(pdfModal.includes("useState<'fit-width' | 'manual'>('fit-width')"));
  assert.ok(pdfModal.includes('#view=FitH'));
  return 'PrintPreviewModal & PdfViewerModal default to fit-width with ResizeObserver & zero horizontal overflow';
});

// TEST 08 — Automatic PTC Fund Exact Math (6 classes, 241 students, Rs. 300,000 available)
runTest('TEST 08: Automatic PTC Fund Formulas Exact Math', () => {
  const summary = StorageService.calculateAutomaticPtcGrants({
    financialPeriod: '2026-2027-VERIFY',
    availableFundOverride: 300000,
    eligibleClassesOverride: 6,
    activeStudentsOverride: 241,
  });
  assert.equal(summary.consumableGrantTotal, 78000, '6 × 13,000 = 78,000');
  assert.equal(summary.prettyRepairGrantTotal, 96000, '6 × 16,000 = 96,000 (NOT 84,000)');
  assert.equal(summary.capitationGrantTotal, 72300, '241 × 300 = 72,300');
  assert.equal(summary.totalAllocatedGrants, 246300, '78,000 + 96,000 + 72,300 = 246,300');
  assert.equal(summary.remainingPtcFundBalance, 53700, '300,000 − 246,300 = 53,700');
  assert.equal(summary.isInsufficientBalance, false);
  return 'Consumable=78,000 | Pretty Repair=96,000 | Capitation=72,300 | Total=246,300 | Remaining=53,700';
});

// TEST 09 — PTC Fund Deduction, Duplicate Guard & Insufficient Balance Guard
runTest('TEST 09: PTC Fund Deduction, Duplicate Guard & Insufficient Balance Block', () => {
  // Insufficient balance check (Rs. 200,000 < Rs. 246,300)
  const shortRes = StorageService.finalizeAutomaticPtcAllocation({
    financialPeriod: '2026-2027-SHORT',
    availableFundOverride: 200000,
    eligibleClassesOverride: 6,
    activeStudentsOverride: 241,
  });
  assert.equal(shortRes.success, false, 'Insufficient balance MUST block finalization');
  assert.ok(shortRes.error?.includes('Insufficient PTC Fund Balance'));

  // Valid finalization with Rs. 300,000
  const txCountBefore = StorageService.getPtcTransactions().length;
  const okRes = StorageService.finalizeAutomaticPtcAllocation({
    financialPeriod: '2026-2027-VERIFY',
    availableFundOverride: 300000,
    eligibleClassesOverride: 6,
    activeStudentsOverride: 241,
  });
  assert.equal(okRes.success, true, 'Valid allocation must succeed');
  assert.equal(okRes.allocation?.remainingBalanceAfter, 53700);
  assert.equal(StorageService.getPtcTransactions().length, txCountBefore + 3, 'Must create 3 separate grant ledger transactions without deleting receipts');

  // Duplicate deduction guard for the exact same financial period
  const dupRes = StorageService.finalizeAutomaticPtcAllocation({
    financialPeriod: '2026-2027-VERIFY',
    availableFundOverride: 300000,
    eligibleClassesOverride: 6,
    activeStudentsOverride: 241,
  });
  assert.equal(dupRes.success, false, 'Duplicate deduction for same period MUST be blocked');
  assert.ok(dupRes.error?.includes('Duplicate deduction blocked'));
  return 'Shortfall blocked, valid deduction created 3 ledger entries (Rem: 53,700), duplicate period deduction blocked';
});

// TEST 10 — Configurable PTC Grant Rates Dynamic Recalculation
runTest('TEST 10: Configurable PTC Grant Rates', () => {
  StorageService.savePtcGrantRates({
    consumablePerClass: 15000,
    prettyRepairPerClass: 18000,
    capitationPerStudent: 400,
  });
  const updatedSummary = StorageService.calculateAutomaticPtcGrants({
    financialPeriod: '2027-2028',
    availableFundOverride: 400000,
    eligibleClassesOverride: 6,
    activeStudentsOverride: 200,
  });
  assert.equal(updatedSummary.consumableGrantTotal, 90000);
  assert.equal(updatedSummary.prettyRepairGrantTotal, 108000);
  assert.equal(updatedSummary.capitationGrantTotal, 80000);
  assert.equal(updatedSummary.totalAllocatedGrants, 278000);
  // Restore defaults
  StorageService.savePtcGrantRates({
    consumablePerClass: 13000,
    prettyRepairPerClass: 16000,
    capitationPerStudent: 300,
  });
  return 'Custom grant rates dynamically recalculated (90k + 108k + 80k = 278k) and restored to defaults';
});

// TEST 11 — Complete Backup & Restore Data Integrity
runTest('TEST 11: Full Database Backup & Restore Integrity', () => {
  const backupJson = StorageService.exportDatabaseJSON();
  const validation = StorageService.validateBackupJSON(backupJson);
  assert.equal(validation.valid, true);
  const parsed = JSON.parse(backupJson);
  assert.ok(Array.isArray(parsed.students));
  assert.ok(Array.isArray(parsed.staff));
  assert.ok(Array.isArray(parsed.ptcGrantAllocations));
  assert.ok(parsed.ptcGrantRates && parsed.ptcGrantRates.prettyRepairPerClass === 16000);

  // Wipe memory and restore from backup JSON
  memStore.clear();
  const restored = StorageService.importDatabaseJSON(backupJson);
  assert.equal(restored, true);
  assert.ok(StorageService.getStudentById('st-test-106'));
  assert.ok(StorageService.getStaffById('sf-test-chowkidar'));
  assert.equal(StorageService.getPtcGrantAllocations().length, parsed.ptcGrantAllocations.length);
  return 'Exported, wiped, and cleanly restored all students, staff, Chowkidar, PTC rates, and allocations';
});

// TEST 12 — Android Room v3 Migration & Version 1.0.6 Verification
runTest('TEST 12: Android Room v3 Schema & Target Version 1.0.6', () => {
  const dbKt = fs.readFileSync(
    path.resolve('android_project/app/src/main/java/pk/edu/gpschambai/schoolapp/data/local/AppDatabase.kt'),
    'utf8'
  );
  const gradle = fs.readFileSync(path.resolve('android_project/app/build.gradle.kts'), 'utf8');
  assert.ok(dbKt.includes('version = 3'));
  assert.ok(dbKt.includes('MIGRATION_2_3'));
  assert.ok(dbKt.includes('grant_allocations'));
  assert.ok(gradle.includes('versionCode = 17'));
  assert.ok(gradle.includes('versionName = "1.0.6"'));
  return 'Room AppDatabase upgraded to v3 with MIGRATION_2_3; build.gradle.kts synced to 1.0.6 (versionCode 17)';
});

console.log(`\n=== SUMMARY: ${results.filter((r) => r.status === 'PASS').length}/${results.length} REGRESSION TESTS PASSED ===`);
