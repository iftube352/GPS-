import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('/usr/local/share/bun-global/node_modules/playwright-core');

const BASE_URL = 'http://localhost:3000';
const OUT_DIR = '/tmp/gps_screenshots';
const CHROME_PATH =
  '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell';

fs.rmSync(OUT_DIR, { recursive: true, force: true });
fs.mkdirSync(OUT_DIR, { recursive: true });

const manifest = [];
const seenHashes = new Map();

async function snap(page, filename, moduleId, title, clickPath) {
  await page.waitForTimeout(400);
  const fullPath = path.join(OUT_DIR, filename);
  await page.screenshot({ path: fullPath });
  const buf = fs.readFileSync(fullPath);
  const hash = crypto.createHash('sha1').update(buf).digest('hex').slice(0, 10);
  const dupOf = seenHashes.get(hash) || null;
  if (!dupOf) seenHashes.set(hash, filename);
  manifest.push({
    filename,
    path: fullPath,
    moduleId,
    title,
    clickPath,
    bytes: buf.length,
    hash,
    dupOf,
  });
  const tag = dupOf ? ` [DUP OF ${dupOf}]` : '';
  console.log(
    `[${String(manifest.length).padStart(2, '0')}] ${filename} (${(buf.length / 1024).toFixed(1)} KB, #${hash})${tag} — ${title}`
  );
}

async function scrollContainerDown(page, isModal = true, px = 420) {
  await page.evaluate(
    ({ isModal, px }) => {
      const root = isModal
        ? Array.from(document.querySelectorAll('.fixed.inset-0')).pop()
        : document.querySelector('main');
      if (!root) return;
      const candidates = [root, ...Array.from(root.querySelectorAll('*'))];
      for (const el of candidates) {
        if (el.scrollHeight > el.clientHeight + 30) {
          el.scrollTop = el.scrollTop + px;
          return;
        }
      }
    },
    { isModal, px }
  );
  await page.waitForTimeout(250);
}

async function clickScoped(page, scopeSelector, textList, { exact = false } = {}) {
  const candidates = Array.isArray(textList) ? textList : [textList];
  for (const t of candidates) {
    try {
      const root = scopeSelector ? page.locator(scopeSelector).last() : page;
      const loc = exact
        ? root.locator('button, [role="button"], a').filter({ hasText: new RegExp(`^${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }).first()
        : root.locator('button, [role="button"], a').filter({ hasText: t }).first();
      if ((await loc.count()) > 0 && (await loc.isVisible())) {
        await loc.scrollIntoViewIfNeeded().catch(() => {});
        await loc.click({ timeout: 2500 });
        await page.waitForTimeout(360);
        return true;
      }
    } catch {
      // try next
    }
  }
  return false;
}

async function clickAnyText(page, scopeSelector, textList) {
  const candidates = Array.isArray(textList) ? textList : [textList];
  for (const t of candidates) {
    try {
      const root = scopeSelector ? page.locator(scopeSelector).last() : page;
      const loc = root.getByText(t, { exact: false }).first();
      if ((await loc.count()) > 0 && (await loc.isVisible())) {
        await loc.scrollIntoViewIfNeeded().catch(() => {});
        await loc.click({ timeout: 2500 });
        await page.waitForTimeout(380);
        return true;
      }
    } catch {
      // try next
    }
  }
  return false;
}

async function closeModals(page) {
  for (let i = 0; i < 3; i++) {
    const cnt = await page.locator('.fixed.inset-0').count();
    if (cnt === 0) break;
    await page.keyboard.press('Escape').catch(() => {});
    await page.waitForTimeout(150);
    await page
      .evaluate(() => {
        const overlays = Array.from(document.querySelectorAll('.fixed.inset-0'));
        const top = overlays[overlays.length - 1];
        if (!top) return;
        const btns = Array.from(top.querySelectorAll('button'));
        const closeBtn =
          btns.find((b) => /^(Cancel|Close|Close Full Screen|Done)$/i.test((b.textContent || '').trim())) ||
          btns.find((b) => b.querySelector('svg') && (b.textContent || '').trim() === '');
        if (closeBtn) closeBtn.click();
      })
      .catch(() => {});
    await page.waitForTimeout(220);
  }
}

async function resetHome(page) {
  await closeModals(page);
  if ((await page.locator('.fixed.inset-0').count()) > 0) {
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
    return;
  }
  const clicked =
    (await clickScoped(page, 'header, .bg-emerald-950\\/95', ['Home Screen'])) ||
    (await clickScoped(page, 'nav', ['Home']));
  if (!clicked) {
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
  }
  await page.waitForTimeout(420);
  const isHome = (await page.locator('main').innerText()).includes('EMIS School Code');
  if (!isHome) {
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await page.waitForTimeout(550);
  }
}

async function openHomeCard(page, cardLabel) {
  await resetHome(page);
  if (!(await clickScoped(page, 'main', [cardLabel]))) {
    await clickAnyText(page, 'main', [cardLabel]);
  }
  await page.waitForTimeout(480);
}

async function openOtherCard(page, cardLabel) {
  await resetHome(page);
  await clickScoped(page, 'nav', ['Others']);
  await page.waitForTimeout(450);
  // Find exact card inside OtherDashboard grid/list
  const clicked = await page.evaluate((lbl) => {
    const cards = Array.from(document.querySelectorAll('main button, main div[role="button"]'));
    const match =
      cards.find((el) => {
        const h = el.querySelector('h3, h4, .font-black, .font-bold');
        return h && (h.textContent || '').trim().toLowerCase() === lbl.toLowerCase();
      }) ||
      cards.find((el) => (el.textContent || '').toLowerCase().includes(lbl.toLowerCase()));
    if (match) {
      match.scrollIntoView({ block: 'center' });
      match.click();
      return true;
    }
    return false;
  }, cardLabel);
  if (!clicked) {
    await clickScoped(page, 'main', [cardLabel]);
  }
  await page.waitForTimeout(500);
}

async function run() {
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  });

  const context = await browser.newContext({
    viewport: { width: 430, height: 840 },
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();

  page.on('dialog', async (d) => {
    await d.dismiss().catch(() => {});
  });

  await page.goto(BASE_URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(900);

  // =========================================================================
  // 1. HOME SCREEN, HEADER, FOLDER EXPLORER & CUSTOMIZATION STUDIO
  // =========================================================================
  await snap(page, '01_home_mobile_grid.png', 'home', 'Home Screen (2x4 Gradient Grid + Header + Bottom Nav)', 'Launch -> Home');

  if (await clickScoped(page, 'main', ['LIST VIEW'])) {
    await snap(page, '02_home_list_view.png', 'home', 'Home Screen — List View Layout Mode', 'Home -> LIST VIEW');
    await clickScoped(page, 'main', ['GRID VIEW']);
  }

  if (await clickScoped(page, 'main', ['MOVE CARD'])) {
    await snap(page, '03_home_move_card_mode.png', 'home', 'Home Screen — Move Card Reordering Overlay', 'Home -> MOVE CARD');
    await clickScoped(page, 'main', ['Done', 'MOVE CARD']);
  }

  if (await clickScoped(page, 'header', ['GPS Chambai Folder'])) {
    await snap(page, '04_global_folder_modal.png', 'global', 'GPS Chambai 21-Folder Storage Explorer Modal', 'Header -> GPS Chambai Folder');
    await closeModals(page);
  }

  if (await clickScoped(page, 'main', ['CUSTOMIZE'])) {
    await page.waitForTimeout(400);
    await snap(page, '05_customize_tab1_order.png', 'custom_mod_*', 'Customization Studio — Tab 1: Movement & Order', 'CUSTOMIZE -> Order');
    for (const [tabTxt, fn, label] of [
      ['Colors', '06_customize_tab2_colors.png', 'Customization Studio — Tab 2: Colors & Multi-Stop Gradients'],
      ['Rename', '07_customize_tab3_rename.png', 'Customization Studio — Tab 3: Rename Cards EN/UR'],
      ['Pictures', '08_customize_tab4_pictures.png', 'Customization Studio — Tab 4: Card Background Pictures'],
      ['Wallpaper', '09_customize_tab5_wallpaper.png', 'Customization Studio — Tab 5: Global App Wallpapers'],
      ['Bottom', '10_customize_tab6_bottom.png', 'Customization Studio — Tab 6: Bottom 4 Studio Buttons'],
      ['Icons', '11_customize_tab7_icons.png', 'Customization Studio — Tab 7: Monochrome Icon Library'],
      ['File', '12_customize_tab8_files.png', 'Customization Studio — Tab 8: File Format Icons'],
    ]) {
      if (await clickScoped(page, '.fixed.inset-0', [tabTxt])) {
        await snap(page, fn, 'custom_mod_*', label, `CUSTOMIZE -> ${tabTxt}`);
      }
    }
    await closeModals(page);
  }

  // =========================================================================
  // 2. MODULE 02: STUDENT ADMISSION REGISTER + MODULE MANAGER
  // =========================================================================
  await openHomeCard(page, 'Admission');
  await snap(page, '13_admission_main.png', 'admission', 'Student Admission Register (Class Filters & D/G/P/F Badges)', 'Home -> Admission');

  if (await clickScoped(page, 'main', ['+ Create Here'])) {
    await snap(page, '14_module_manager_create.png', 'custom_mod_*', 'Module Manager — Create New Custom Module Filling Form', 'Banner -> + Create Here');
    if (await clickScoped(page, '.fixed.inset-0', ['Move Module'])) {
      await snap(page, '15_module_manager_move.png', 'custom_mod_*', 'Module Manager — Move Module Between Home & Others', 'Module Manager -> Move Module');
    }
    await closeModals(page);
  }

  if (await clickScoped(page, 'main', ['New Admission'])) {
    await snap(page, '16_admission_new_modal_top.png', 'admission', 'New Student Admission Filling Modal (Part 1: Photo, D/G/P/F, Adm#, Name)', 'Admission -> New Admission');
    await scrollContainerDown(page, true, 480);
    await snap(page, '17_admission_new_modal_bottom.png', 'admission', 'New Student Admission Filling Modal (Part 2: CNIC, DOB, B-Form, Mobile)', 'New Admission (Scrolled)');
    await closeModals(page);
  }

  if (await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('main button'));
    const b = btns.find((x) => (x.getAttribute('title') || '').includes('Detail') || (x.getAttribute('title') || '').includes('View'));
    if (b) { b.click(); return true; }
    return false;
  })) {
    await snap(page, '18_admission_view_detail.png', 'admission', 'Student Profile Detail View Modal', 'Admission -> View Detail');
    await closeModals(page);
  }

  if (await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('main button'));
    const b = btns.find((x) => (x.getAttribute('title') || '').includes('ID Card'));
    if (b) { b.click(); return true; }
    return false;
  })) {
    await snap(page, '19_admission_id_card.png', 'admission', 'Official Student QR Identity Card Modal', 'Admission -> QR ID Card');
    await closeModals(page);
  }

  if (await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('main button'));
    const b = btns.find((x) => (x.getAttribute('title') || '').toLowerCase().includes('print') || (x.textContent || '').includes('Print'));
    if (b) { b.click(); return true; }
    return false;
  })) {
    await page.waitForTimeout(550);
    await snap(page, '20_global_print_preview_modal.png', 'admission', 'Global Print Preview Modal (A4 Print, Save PDF, DOC, XLS, JPG)', 'Admission -> Print Register');
    await closeModals(page);
  }

  // =========================================================================
  // 3. MODULE 03: QR SCANNER & DAILY ATTENDANCE
  // =========================================================================
  await openHomeCard(page, 'QR Scanner');
  await snap(page, '21_attendance_teachers_home.png', 'other_attendance', 'Daily Attendance — Tab 1: Teacher Attendance Home View', 'Home -> QR Scanner / Attendance');

  if (await clickScoped(page, 'main', ['Reports'])) {
    await snap(page, '22_attendance_teachers_reports.png', 'other_attendance', 'Teacher Monthly Attendance Reports Modal', 'Teachers Tab -> Reports');
    await closeModals(page);
  }

  if (await clickScoped(page, 'main', ['Student Attendance'])) {
    await snap(page, '23_attendance_students_daily.png', 'other_attendance', 'Daily Attendance — Tab 2: Student Roll Call & WhatsApp Alerts', 'Attendance -> Student Attendance');
    if (await clickScoped(page, 'main', ['Monthly Register'])) {
      await snap(page, '24_attendance_students_monthly.png', 'other_attendance', 'Student Monthly Attendance Register & Summary Stats', 'Students -> Monthly Register');
    }
  }

  if (await clickScoped(page, 'main', ['QR Scanner'])) {
    await snap(page, '25_attendance_qr_scanner.png', 'other_attendance', 'Daily Attendance — Tab 3: Live QR Scanner & IN/OUT Mode', 'Attendance -> QR Scanner');
  }

  // =========================================================================
  // 4. MODULE 04: STAFF DIRECTORY & FACULTY
  // =========================================================================
  await openHomeCard(page, 'Staff Data');
  await snap(page, '26_staff_main.png', 'staff', 'Staff Directory & Official Faculty Roster', 'Home -> Staff Data');

  if (await clickScoped(page, 'main', ['Add Staff'])) {
    await snap(page, '27_staff_add_modal_top.png', 'staff', 'Add Staff Member Filling Modal (Part 1: Photo, P.No, BPS, Name, CNIC)', 'Staff Data -> Add Staff');
    await scrollContainerDown(page, true, 480);
    await snap(page, '28_staff_add_modal_bottom.png', 'staff', 'Add Staff Member Modal (Part 2: Qualification, Incharge, Joining Date)', 'Add Staff (Scrolled)');
    await closeModals(page);
  }

  if (await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('main button'));
    const b = btns.find((x) => (x.getAttribute('title') || '').includes('View'));
    if (b) { b.click(); return true; }
    return false;
  })) {
    await snap(page, '29_staff_view_detail.png', 'staff', 'Staff Member Profile Card Modal', 'Staff Data -> View');
    await closeModals(page);
  }

  // =========================================================================
  // 5. MODULE 05: SCHOOL PHOTO & MEDIA GALLERY
  // =========================================================================
  await openHomeCard(page, 'Gallery');
  await snap(page, '30_gallery_main.png', 'gallery', 'School Photo & Media Gallery Grid (Events & Campus)', 'Home -> Gallery');

  if (await clickScoped(page, 'main', ['Add Photo'])) {
    await snap(page, '31_gallery_add_photo_modal.png', 'gallery', 'Gallery — Add Photo Filling Modal (SAF Upload & Category)', 'Gallery -> Add Photo');
    await closeModals(page);
  }
  if (await clickScoped(page, 'main', ['Add Video'])) {
    await snap(page, '32_gallery_add_video_modal.png', 'gallery', 'Gallery — Add Video Filling Modal (MP4 / Event Video)', 'Gallery -> Add Video');
    await closeModals(page);
  }

  // =========================================================================
  // 6. MODULE 06: EDUCATIONAL VIDEOS HUB
  // =========================================================================
  await openHomeCard(page, 'Videos');
  await snap(page, '33_videos_main.png', 'videos', 'Educational Videos Hub Main Screen', 'Home -> Videos');
  if (await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('main button'));
    const b = btns.find((x) => (x.textContent || '').includes('Add') || (x.textContent || '').includes('+'));
    if (b) { b.click(); return true; }
    return false;
  })) {
    await snap(page, '34_videos_add_modal.png', 'videos', 'Add Educational Video / YouTube Lecture Filling Modal', 'Videos -> Add Video');
    await closeModals(page);
  }

  // =========================================================================
  // 7 & 8. CURRICULUM TEXTBOOKS & TEACHER STUDY GUIDES
  // =========================================================================
  await openHomeCard(page, 'Books');
  await snap(page, '35_books_main.png', 'books', 'Curriculum Textbooks & Guides Shelf (KP Textbook Board)', 'Home -> Books');

  if (await clickScoped(page, 'main', ['Add Item'])) {
    await snap(page, '36_books_add_modal.png', 'books', 'Upload Textbook / Teacher Study Guide PDF Filling Modal', 'Books -> Add Item');
    await closeModals(page);
  }

  if (await clickScoped(page, 'main', ['Guides ('])) {
    await snap(page, '37_books_guides_filter.png', 'guides', 'Teacher Study Guides & SNC Handbooks Filter View', 'Books -> Guides Filter');
  }

  if (await clickScoped(page, 'main', ['Read PDF', 'Read'])) {
    await snap(page, '38_books_pdf_viewer.png', 'books', 'Embedded PdfViewerModal (Zoom, Page Nav, Print, Download)', 'Books -> Read PDF');
    await closeModals(page);
  }

  // =========================================================================
  // 9. MODULE 09: OTHERS OPERATIONS DASHBOARD
  // =========================================================================
  await resetHome(page);
  await clickScoped(page, 'nav', ['Others']);
  await page.waitForTimeout(450);
  await snap(page, '39_others_dashboard_top.png', 'other', 'Others Operational Dashboard (Top Submodules)', 'BottomNav -> Others');
  await scrollContainerDown(page, false, 450);
  await snap(page, '40_others_dashboard_bottom.png', 'other', 'Others Operational Dashboard (Lower Submodules & Rearrange)', 'Others (Scrolled)');

  // =========================================================================
  // 10. MODULE 10: CLASS MANAGEMENT (KG TO CLASS 5)
  // =========================================================================
  await openOtherCard(page, 'Class');
  await snap(page, '41_classes_six_cards.png', 'classes', 'Class Management — 6 Exact-HEX Colored Class Cards', 'Others -> Class');

  if (await clickAnyText(page, 'main', ['Kachi', 'KG', 'Class 1'])) {
    await snap(page, '42_class_tab1_students.png', 'classes', 'Class Workspace — Tab 1: Enrolled Class Students', 'Class Card -> Students');
    if (await clickScoped(page, 'main', ['Books'])) {
      await snap(page, '43_class_tab2_books.png', 'classes', 'Class Workspace — Tab 2: Mapped KP Textbooks', 'Class Card -> Books');
    }
    if (await clickScoped(page, 'main', ['Results'])) {
      await snap(page, '44_class_tab3_results.png', 'classes', 'Class Workspace — Tab 3: Class Results & Summary', 'Class Card -> Results');
    }
    if (await clickScoped(page, 'main', ['Class Info'])) {
      await snap(page, '45_class_tab4_info.png', 'classes', 'Class Workspace — Tab 4: Assigned Teacher & Class Photo', 'Class Card -> Class Info');
    }
  }

  // =========================================================================
  // 11. MODULE 11: PTC FUND & COUNCIL GOVERNANCE
  // =========================================================================
  await openOtherCard(page, 'PTC Fund & Council');
  await snap(page, '46_ptc_ledger_main.png', 'ptc_fund', 'PTC Fund — Capitation, Consumable & Petty Repair Heads', 'Others -> PTC Fund');

  if (await clickScoped(page, 'main', ['Receive', 'All Funds'])) {
    await snap(page, '47_ptc_receive_all_modal.png', 'ptc_fund', 'PTC Fund — Receive All Fund Filling Modal', 'PTC Fund -> Receive Fund');
    await closeModals(page);
  }
  if (await clickScoped(page, 'main', ['DIVIDE FUNDS'])) {
    await snap(page, '48_ptc_divide_funds_modal.png', 'ptc_fund', 'PTC Fund — Divide Grants Across 3 Heads Modal', 'PTC Fund -> DIVIDE FUNDS');
    await closeModals(page);
  }
  if (await clickScoped(page, 'main', ['Expense', 'Add Voucher'])) {
    await snap(page, '49_ptc_add_tx_modal.png', 'ptc_fund', 'PTC Fund — Expense / Receipt Voucher Entry Modal', 'PTC Fund -> Add Expense');
    await closeModals(page);
  }
  if (await clickScoped(page, 'main', ['Council'])) {
    await snap(page, '50_ptc_council_tab.png', 'ptc_fund', 'PTC Council Members & School Bank Account Tab', 'PTC Fund -> Council');
    if (await clickScoped(page, 'main', ['Add Member', '+ Member'])) {
      await snap(page, '51_ptc_add_member_modal.png', 'ptc_fund', 'Add PTC Council Member Filling Modal', 'PTC Council -> Add Member');
      await closeModals(page);
    }
  }

  // =========================================================================
  // 12. MODULE 12: SCHOOL LEAVING CERTIFICATE (SLC)
  // =========================================================================
  await openOtherCard(page, 'Certificate Issue');
  await snap(page, '52_slc_designer_main.png', 'other_certificate', 'School Leaving Certificate (SLC) Filling & Auto-Fill Designer', 'Others -> Certificate Issue');
  if (await clickScoped(page, 'main', ['Issued', 'History'])) {
    await snap(page, '53_slc_history_tab.png', 'other_certificate', 'Issued SLC Certificates Register History Tab', 'SLC -> History');
  }
  await clickScoped(page, 'main', ['Designer']);
  if (await clickScoped(page, 'main', ['Print Preview'])) {
    await snap(page, '54_slc_print_preview.png', 'other_certificate', 'Official A4 KP E&SED School Leaving Certificate Preview', 'SLC -> Print Preview');
    await closeModals(page);
  }

  // =========================================================================
  // 13. MODULE 13: STRUCK OFF & RE-ADMISSION REGISTER
  // =========================================================================
  await openOtherCard(page, 'Struck Off');
  await snap(page, '55_struck_off_main.png', 'other_struck_off', 'Struck Off & Re-Admission Register Screen', 'Others -> Struck Off');
  if (await clickScoped(page, 'main', ['Add Struck Off'])) {
    await snap(page, '56_struck_off_add_modal.png', 'other_struck_off', 'Add Struck Off Student Filling Modal', 'Struck Off -> Add Struck Off');
    await closeModals(page);
  }

  // =========================================================================
  // 14. MODULE 14: WEEKLY CLASS TIMETABLE MATRIX
  // =========================================================================
  await openOtherCard(page, 'Time Table');
  await snap(page, '57_timetable_matrix.png', 'other_timetable', 'Weekly Class Timetable 7-Period Editable Matrix', 'Others -> Time Table');
  if (await clickScoped(page, 'main', ['Add Timetable Row'])) {
    await snap(page, '58_timetable_structured.png', 'other_timetable', 'Timetable Structured Row & Slot Entry Form', 'Time Table -> Add Row');
  }

  // =========================================================================
  // 15. MODULE 15: EXAMINATION RESULTS, DMC & AWARD LIST
  // =========================================================================
  await openOtherCard(page, 'Result');
  await snap(page, '59_results_dmc_card.png', 'other_results', 'Results — Official DMC Report Card View (Image 031 Crest)', 'Others -> Result');
  if (await clickScoped(page, 'main', ['1st Card'])) {
    await snap(page, '60_results_first_card.png', 'other_results', 'Results — 1st Term Card & Subject Marks List', 'Result -> 1st Card');
  }
  if (await clickScoped(page, 'main', ['Add Result', '+ Add'])) {
    await snap(page, '61_results_add_modal.png', 'other_results', 'Add / Edit Student Subject Marks Filling Modal', 'Result -> Add Result');
    await closeModals(page);
  }
  if (await clickScoped(page, 'main', ['Award List'])) {
    await snap(page, '62_results_award_list.png', 'other_results', 'Official Examination Award List (Image 032 Performa)', 'Result -> Award List');
  }

  // =========================================================================
  // 16. MODULE 16: 1ST & 2ND SEMESTER EXAM PAPERS
  // =========================================================================
  await openOtherCard(page, '1st Semester Exam');
  await snap(page, '63_exam_paper_1st.png', 'other_exam_1', '1st Semester Bilingual Exam Paper Generator', 'Others -> 1st Semester Exam');
  if (await clickScoped(page, 'main', ['1. Create Paper'])) {
    await snap(page, '64_exam_paper_builder.png', 'other_exam_1', 'Question Paper Builder & 9 Structured Categories', 'Exam Paper -> 1. Create Paper');
  }
  if (await clickScoped(page, 'main', ['2nd Semester Exam'])) {
    await snap(page, '65_exam_paper_2nd.png', 'other_exam_2', '2nd Semester Exam Paper Tab', 'Exam Paper -> 2nd Semester Exam');
  }

  // =========================================================================
  // 17. MODULE 17: DCTE TEACHER LESSON PLANS
  // =========================================================================
  await openOtherCard(page, 'Lesson Plans');
  await snap(page, '66_lesson_plans_list.png', 'other_lesson_plans', 'DCTE Teacher Lesson Plans List Screen', 'Others -> Lesson Plans');
  if (await clickScoped(page, 'main', ['New Plan'])) {
    await snap(page, '67_lesson_plans_new_modal.png', 'other_lesson_plans', 'DCTE 12-Section Lesson Plan Filling Modal', 'Lesson Plans -> New Plan');
    await closeModals(page);
  }
  if (await clickScoped(page, 'main', ['007', 'Image 007'])) {
    await snap(page, '68_lesson_plans_image007.png', 'other_lesson_plans', 'Official DCTE Image 007 Printable Lesson Sheet', 'Lesson Plans -> Image 007');
  }

  // =========================================================================
  // 18. MODULE 18: STUDENT DAILY DIARY & HOMEWORK
  // =========================================================================
  await openOtherCard(page, 'Student Daily Diary');
  await snap(page, '69_daily_diary_main.png', 'other_daily_diary', 'Student Daily Diary & Homework Logger', 'Others -> Student Daily Diary');
  if (await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('main button'));
    const b = btns.find((x) => (x.textContent || '').includes('New') || (x.textContent || '').includes('Add'));
    if (b) { b.click(); return true; }
    return false;
  })) {
    await snap(page, '70_daily_diary_add_modal.png', 'other_daily_diary', 'New Daily Diary & Homework Filling Modal', 'Daily Diary -> Add Diary');
    await closeModals(page);
  }

  // =========================================================================
  // 19. MODULE 19: BOOK DEMAND & RECEIVED REGISTER
  // =========================================================================
  await openOtherCard(page, 'Book Demand & Received');
  await snap(page, '71_books_demand_sheet.png', 'other_books_demand', 'Book Demand — Annual Books Received Matrix', 'Others -> Book Demand');
  if (await clickScoped(page, 'main', ['Demand & Received'])) {
    await snap(page, '72_books_demand_tab2.png', 'other_books_demand', 'Book Demand & Received Quantities List', 'Book Demand -> Demand & Received');
  }
  if (await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('main button'));
    const b = btns.find((x) => (x.textContent || '').includes('Add') || (x.textContent || '').includes('New'));
    if (b) { b.click(); return true; }
    return false;
  })) {
    await snap(page, '73_books_demand_add_modal.png', 'other_books_demand', 'Add New / Old Book Demand Entry Modal', 'Book Demand -> Add Entry');
    await closeModals(page);
  }
  if (await clickScoped(page, 'main', ['Old Books'])) {
    await snap(page, '74_books_demand_old_stock.png', 'other_books_demand', 'Old Reusable Books Inventory Tab', 'Book Demand -> Old Books');
  }
  if (await clickScoped(page, 'main', ['KP Official'])) {
    await snap(page, '75_books_demand_kp_subjects.png', 'other_books_demand', 'KP Official Curriculum Subjects Mapping Tab', 'Book Demand -> KP Official');
  }

  // =========================================================================
  // 20. MODULE 20: OFFICE DATA, ORDERS & SETTINGS
  // =========================================================================
  await openOtherCard(page, 'Office Data & Orders');
  await snap(page, '76_office_data_main.png', 'other_office_data', 'Office Data, Official Orders & Circulars Screen', 'Others -> Office Data');
  if (await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('main button'));
    const b = btns.find((x) => (x.textContent || '').includes('Add') || (x.textContent || '').includes('Upload'));
    if (b) { b.click(); return true; }
    return false;
  })) {
    await snap(page, '77_office_data_add_modal.png', 'other_office_data', 'Upload Official Order / Performa Filling Modal', 'Office Data -> Upload Document');
    await closeModals(page);
  }

  // =========================================================================
  // 21. MODULE 21: 16-PAGE SCHOOL STATUS REPORT (SSR)
  // =========================================================================
  await openOtherCard(page, 'School Status Report (SSR)');
  await snap(page, '78_ssr_page1.png', 'ssr', 'SSR 16-Page Performa — Page 1 (Basic School Profile)', 'Others -> SSR -> Page 1');
  if (await clickScoped(page, 'main', ['4.'])) {
    await snap(page, '79_ssr_page4.png', 'ssr', 'SSR 16-Page Performa — Page 4 (Enrolment D/G/P/F)', 'SSR -> Page 4');
  }
  if (await clickScoped(page, 'main', ['Preview'])) {
    await snap(page, '80_ssr_preview_modal.png', 'ssr', 'SSR Complete 16-Page Official Performa Print Preview', 'SSR -> Preview');
    await closeModals(page);
  }

  // =========================================================================
  // 22. MODULE 22: SMART TEACHING TOOLS (AI SUITE)
  // =========================================================================
  await openOtherCard(page, 'Smart Teaching Tools');
  await snap(page, '81_ai_suite_main.png', 'other_ai', 'Smart Teaching Tools — 6 AI Portals & Prompt Templates', 'Others -> Smart Teaching Tools');
  if (await clickScoped(page, 'main', ['Generate in App'])) {
    await snap(page, '82_ai_suite_worksheet.png', 'other_ai', 'Generated Classroom Worksheet & Output Sheet', 'AI Suite -> Generate in App');
  }

  // =========================================================================
  // 23. MODULE 23: BACKUP & RESTORE CENTER
  // =========================================================================
  await openOtherCard(page, 'Backup & Restore');
  await snap(page, '83_backup_restore_main.png', 'other_backup', 'Backup & Restore Center (JSON, ZIP & Validated Restore)', 'Others -> Backup & Restore');

  // =========================================================================
  // 24. MODULE 24: GLOBAL SEARCH & NOTIFICATIONS
  // =========================================================================
  await resetHome(page);
  await clickScoped(page, 'nav', ['Search']);
  await page.waitForTimeout(350);
  await snap(page, '84_global_search_main.png', 'search', 'Global Cross-Module Search Screen', 'BottomNav -> Search');

  await clickScoped(page, 'nav', ['Notifications']);
  await page.waitForTimeout(380);
  await snap(page, '85_notifications_main.png', 'notifications', 'School Notifications & Alerts Feed', 'BottomNav -> Notifications');
  if (await clickScoped(page, 'main', ['General Alert'])) {
    await snap(page, '86_notifications_add_modal.png', 'notifications', 'Publish School Notice / Alert Filling Modal', 'Notifications -> General Alert');
    await closeModals(page);
  }

  // =========================================================================
  // 25. MODULE 25: PROFILE, HIRS CV, SERVICE BOOK, ECE, STAMPS & WHATSAPP
  // =========================================================================
  await clickScoped(page, 'nav', ['Profile']);
  await page.waitForTimeout(450);
  await snap(page, '87_profile_main.png', 'profile', 'Teacher Profile Tab (Muhammad Irfan HIRS CV A4)', 'BottomNav -> Profile');

  await scrollContainerDown(page, false, 650);
  await snap(page, '88_profile_stamps_cards.png', 'profile', 'Profile — Official Signatures, School Stamp & Quick Action Cards', 'Profile (Scrolled)');

  if (await clickAnyText(page, 'main', ['Digital Card', 'Business Card'])) {
    await snap(page, '89_profile_digital_card.png', 'profile', 'Teacher Digital Identity Card Modal', 'Profile -> Digital Card');
    await closeModals(page);
  }
  if (await clickAnyText(page, 'main', ['23-Page Service Book', 'Service Book'])) {
    await snap(page, '90_profile_service_book.png', 'profile', '23-Page Teacher Service Book PDF Viewer Modal', 'Profile -> Service Book');
    await closeModals(page);
  }
  if (await clickAnyText(page, 'main', ['ECE', 'UNICEF'])) {
    await snap(page, '91_profile_ece_orders.png', 'profile', 'ECE Directorate & UNICEF Certificate Viewer Modal', 'Profile -> ECE Orders');
    await closeModals(page);
  }
  if (await clickScoped(page, 'main', ['WhatsApp Alerts'])) {
    await snap(page, '92_profile_whatsapp_tab.png', 'profile', 'WhatsApp Cloud API & Parent Alert Dispatch Tab', 'Profile -> WhatsApp Alerts');
  }
  if (await clickScoped(page, 'main', ['3. School About'])) {
    await snap(page, '93_profile_school_about_tab.png', 'profile', 'School About Me Prospectus & 4 Official Channels Tab', 'Profile -> School About');
  }

  fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));
  const uniqueCount = new Set(manifest.map((m) => m.hash)).size;
  console.log(`\nDONE! Captured ${manifest.length} screenshots (${uniqueCount} unique images) into ${OUT_DIR}`);
  await browser.close();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
