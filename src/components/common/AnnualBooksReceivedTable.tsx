import React, { useState, useEffect, useMemo } from 'react';
import {
  Printer,
  RotateCcw,
  Save,
  Calculator,
  CheckCircle2,
  Plus,
  Trash2,
  FileText,
} from 'lucide-react';
import { exportVisualHtmlToPdf, printHtmlDocument } from '../../services/printAndFileService';

export interface AnnualBookCell {
  subject: string;
  qty: string;
}

export interface AnnualBookClassRow {
  id: string;
  classLabel: string;
  bgColor: string;
  textColor: string;
  isPrepBanner?: boolean;
  cells: AnnualBookCell[]; // length 9 (columns 1..9)
  totalBooks: string;
  receivedBooks: string;
}

export interface AnnualBooksSheetData {
  schoolTitle: string;
  emisCode: string;
  academicYear: string;
  urduBannerTitle: string;
  columnHeaders: string[]; // length 9
  totalColumnHeader: string;
  receivedColumnHeader: string;
  rows: AnnualBookClassRow[];
}

export const BOOKS_PERFORMA_STORAGE_KEY = 'gps_chambai_annual_books_received_sheet_v1';

const CLASS_COLOR_PRESETS = [
  { label: 'Yellow (Prep)', bg: '#FFFF00', text: '#000000' },
  { label: 'Green (KG)', bg: '#92D050', text: '#000000' },
  { label: 'Sky Blue (1st)', bg: '#00B0F0', text: '#000000' },
  { label: 'Amber (2nd)', bg: '#FFC000', text: '#000000' },
  { label: 'Magenta (3rd)', bg: '#FF3399', text: '#FFFFFF' },
  { label: 'Purple (4th)', bg: '#CC00CC', text: '#FFFFFF' },
  { label: 'Red (5th)', bg: '#FF0000', text: '#FFFFFF' },
  { label: 'Slate', bg: '#334155', text: '#FFFFFF' },
];

export const DEFAULT_ANNUAL_BOOKS_SHEET: AnnualBooksSheetData = {
  schoolTitle: 'GPS CHAMBAI KOHAT',
  emisCode: '16454',
  academicYear: '2024-25',
  urduBannerTitle: 'سالانہ کتب ریکارڈ',
  columnHeaders: ['1', '2', '3', '4', '5', '6', '7', '8', '9'],
  totalColumnHeader: 'Total',
  receivedColumnHeader: 'Received',
  rows: [
    {
      id: 'row-prep',
      classLabel: 'Prep',
      bgColor: '#FFFF00',
      textColor: '#000000',
      isPrepBanner: true,
      cells: [
        { subject: 'Creative Arts', qty: '' },
        { subject: '', qty: '' },
        { subject: '', qty: '' },
        { subject: '', qty: '' },
        { subject: '', qty: '' },
        { subject: '', qty: '' },
        { subject: '', qty: '' },
        { subject: '', qty: '' },
        { subject: '', qty: '' },
      ],
      totalBooks: '1',
      receivedBooks: '',
    },
    {
      id: 'row-kg',
      classLabel: 'KG',
      bgColor: '#92D050',
      textColor: '#000000',
      cells: [
        { subject: 'Creative Arts', qty: '' },
        { subject: 'English Primer', qty: '' },
        { subject: 'Urdu Primer', qty: '' },
        { subject: 'Maths Primer', qty: '' },
        { subject: 'Pashto Qaida', qty: '' },
        { subject: '', qty: '' },
        { subject: '', qty: '' },
        { subject: '', qty: '' },
        { subject: '', qty: '' },
      ],
      totalBooks: '5',
      receivedBooks: '',
    },
    {
      id: 'row-1st',
      classLabel: '1st',
      bgColor: '#00B0F0',
      textColor: '#000000',
      cells: [
        { subject: 'Creative Arts\nDrawing', qty: '' },
        { subject: 'English', qty: '' },
        { subject: 'General\nKnowledge', qty: '' },
        { subject: 'Islamiyat', qty: '' },
        { subject: 'Mathematics', qty: '' },
        { subject: 'Nazra Quran', qty: '' },
        { subject: 'Pashto', qty: '' },
        { subject: '', qty: '' },
        { subject: 'Urdu', qty: '' },
      ],
      totalBooks: '8',
      receivedBooks: '',
    },
    {
      id: 'row-2nd',
      classLabel: '2nd',
      bgColor: '#FFC000',
      textColor: '#000000',
      cells: [
        { subject: 'Creative Arts\nDrawing', qty: '' },
        { subject: 'English', qty: '' },
        { subject: 'General\nKnowledge', qty: '' },
        { subject: 'Islamiyat', qty: '' },
        { subject: 'Mathematics', qty: '' },
        { subject: 'Nazra Quran', qty: '' },
        { subject: 'Pashto', qty: '' },
        { subject: '', qty: '' },
        { subject: 'Urdu', qty: '' },
      ],
      totalBooks: '8',
      receivedBooks: '',
    },
    {
      id: 'row-3rd',
      classLabel: '3rd',
      bgColor: '#FF3399',
      textColor: '#FFFFFF',
      cells: [
        { subject: 'Creative Arts\nDrawing', qty: '' },
        { subject: 'English', qty: '' },
        { subject: 'General\nKnowledge', qty: '' },
        { subject: 'Islamiyat', qty: '' },
        { subject: 'Mathematics', qty: '' },
        { subject: 'Nazra Quran', qty: '' },
        { subject: 'Pashto', qty: '' },
        { subject: '', qty: '' },
        { subject: 'Urdu', qty: '' },
      ],
      totalBooks: '8',
      receivedBooks: '',
    },
    {
      id: 'row-4th',
      classLabel: '4th',
      bgColor: '#CC00CC',
      textColor: '#FFFFFF',
      cells: [
        { subject: 'Creative Arts\nDrawing', qty: '' },
        { subject: 'English', qty: '' },
        { subject: 'General\nScience', qty: '' },
        { subject: 'Islamiyat', qty: '' },
        { subject: 'Mathematics', qty: '' },
        { subject: 'Nazra Quran', qty: '' },
        { subject: 'Pashto', qty: '' },
        { subject: 'Pak Study', qty: '' },
        { subject: 'Urdu', qty: '' },
      ],
      totalBooks: '9',
      receivedBooks: '',
    },
    {
      id: 'row-5th',
      classLabel: '5th',
      bgColor: '#FF0000',
      textColor: '#FFFFFF',
      cells: [
        { subject: 'Creative Arts\nDrawing', qty: '' },
        { subject: 'English', qty: '' },
        { subject: 'General\nScience', qty: '' },
        { subject: 'Islamiyat', qty: '' },
        { subject: 'Mathematics', qty: '' },
        { subject: 'Nazra Quran', qty: '' },
        { subject: 'Pashto', qty: '' },
        { subject: 'Pak Study', qty: '' },
        { subject: 'Urdu', qty: '' },
      ],
      totalBooks: '9',
      receivedBooks: '',
    },
  ],
};

function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function normalizeAnnualBooksSheet(raw: unknown): AnnualBooksSheetData {
  if (!raw || typeof raw !== 'object') return DEFAULT_ANNUAL_BOOKS_SHEET;
  const obj = raw as Partial<AnnualBooksSheetData>;
  const rowsRaw = Array.isArray(obj.rows) && obj.rows.length > 0 ? obj.rows : DEFAULT_ANNUAL_BOOKS_SHEET.rows;
  const columnHeaders =
    Array.isArray(obj.columnHeaders) && obj.columnHeaders.length === 9
      ? obj.columnHeaders.map((h, i) => String(h ?? i + 1))
      : [...DEFAULT_ANNUAL_BOOKS_SHEET.columnHeaders];

  return {
    schoolTitle: String(obj.schoolTitle || DEFAULT_ANNUAL_BOOKS_SHEET.schoolTitle),
    emisCode: String(obj.emisCode || DEFAULT_ANNUAL_BOOKS_SHEET.emisCode),
    academicYear: String(obj.academicYear || DEFAULT_ANNUAL_BOOKS_SHEET.academicYear),
    urduBannerTitle: String(obj.urduBannerTitle || DEFAULT_ANNUAL_BOOKS_SHEET.urduBannerTitle),
    columnHeaders,
    totalColumnHeader: String(obj.totalColumnHeader || 'Total'),
    receivedColumnHeader: String(obj.receivedColumnHeader || 'Received'),
    rows: rowsRaw.map((r, idx) => {
      const normalizedCells: AnnualBookCell[] = Array.from({ length: 9 }, (_, cIdx) => {
        const src = r?.cells?.[cIdx];
        return {
          subject: String(src?.subject ?? ''),
          qty: String(src?.qty ?? ''),
        };
      });
      return {
        id: String(r?.id || `row-${Date.now()}-${idx}`),
        classLabel: String(r?.classLabel ?? `Class ${idx + 1}`),
        bgColor: String(r?.bgColor || '#334155'),
        textColor: String(r?.textColor || '#FFFFFF'),
        isPrepBanner:
          typeof r?.isPrepBanner === 'boolean'
            ? r.isPrepBanner
            : r?.id === 'row-prep' || String(r?.classLabel || '').toLowerCase().trim() === 'prep',
        cells: normalizedCells,
        totalBooks: String(r?.totalBooks ?? ''),
        receivedBooks: String(r?.receivedBooks ?? ''),
      };
    }),
  };
}

export function computeAnnualBooksTotals(rows: AnnualBookClassRow[]): {
  grandTotalTitles: number;
  grandTotalReceived: number;
  columnQtySums: number[];
} {
  let grandTotalTitles = 0;
  let grandTotalReceived = 0;
  const columnQtySums = Array(9).fill(0) as number[];

  rows.forEach((r) => {
    const tNum = parseInt(String(r.totalBooks || '').trim(), 10);
    if (!Number.isNaN(tNum)) grandTotalTitles += Math.max(0, tNum);

    const recRaw = String(r.receivedBooks || '').trim();
    let rowSumFromCells = 0;
    let hasCellQty = false;
    r.cells.forEach((c, idx) => {
      const q = parseInt(String(c.qty || '').trim(), 10);
      if (!Number.isNaN(q) && q >= 0) {
        rowSumFromCells += q;
        columnQtySums[idx] += q;
        hasCellQty = true;
      }
    });

    const explicitRec = parseInt(recRaw, 10);
    if (!Number.isNaN(explicitRec) && explicitRec >= 0) {
      grandTotalReceived += explicitRec;
    } else if (hasCellQty) {
      grandTotalReceived += rowSumFromCells;
    }
  });

  return { grandTotalTitles, grandTotalReceived, columnQtySums };
}

export const AnnualBooksReceivedTable: React.FC = () => {
  const [sheet, setSheet] = useState<AnnualBooksSheetData>(() => {
    try {
      const raw = localStorage.getItem(BOOKS_PERFORMA_STORAGE_KEY);
      if (raw) {
        return normalizeAnnualBooksSheet(JSON.parse(raw));
      }
    } catch {
      // ignore
    }
    return DEFAULT_ANNUAL_BOOKS_SHEET;
  });

  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(BOOKS_PERFORMA_STORAGE_KEY, JSON.stringify(sheet));
    } catch {
      // ignore
    }
  }, [sheet]);

  const showNotice = (msg: string) => {
    setSavedToast(msg);
    setTimeout(() => setSavedToast(null), 3000);
  };

  const grandTotals = useMemo(() => computeAnnualBooksTotals(sheet.rows), [sheet.rows]);

  const handleHeaderLabelChange = (colIndex: number, value: string) => {
    setSheet((prev) => {
      const next = [...prev.columnHeaders];
      next[colIndex] = value;
      return { ...prev, columnHeaders: next };
    });
  };

  const handleCellChange = (
    rowIndex: number,
    colIndex: number,
    field: 'subject' | 'qty',
    value: string
  ) => {
    const cleanVal =
      field === 'qty' ? value.replace(/[^\d]/g, '') : value;

    setSheet((prev) => {
      const nextRows = prev.rows.map((r, rIdx) => {
        if (rIdx !== rowIndex) return r;
        const nextCells = r.cells.map((c, cIdx) =>
          cIdx === colIndex ? { ...c, [field]: cleanVal } : c
        );
        const subjectCount = nextCells.filter((c) => c.subject.trim().length > 0).length;
        let sumQty = 0;
        let hasAnyQty = false;
        nextCells.forEach((cell) => {
          const n = parseInt(cell.qty.trim(), 10);
          if (!isNaN(n) && n >= 0) {
            sumQty += n;
            hasAnyQty = true;
          }
        });
        return {
          ...r,
          cells: nextCells,
          totalBooks:
            field === 'subject'
              ? String(subjectCount)
              : r.totalBooks,
          receivedBooks:
            field === 'qty'
              ? hasAnyQty
                ? String(sumQty)
                : ''
              : r.receivedBooks,
        };
      });
      return { ...prev, rows: nextRows };
    });
  };

  const handleRowFieldChange = (
    rowIndex: number,
    field: 'classLabel' | 'totalBooks' | 'receivedBooks',
    value: string
  ) => {
    setSheet((prev) => {
      const nextRows = prev.rows.map((r, rIdx) =>
        rIdx === rowIndex ? { ...r, [field]: value } : r
      );
      return { ...prev, rows: nextRows };
    });
  };

  const handleRowColorChange = (rowIndex: number, bgColor: string, textColor: string) => {
    setSheet((prev) => ({
      ...prev,
      rows: prev.rows.map((r, idx) =>
        idx === rowIndex ? { ...r, bgColor, textColor } : r
      ),
    }));
  };

  const handleAddClassRow = () => {
    const preset = CLASS_COLOR_PRESETS[sheet.rows.length % CLASS_COLOR_PRESETS.length];
    const newRow: AnnualBookClassRow = {
      id: `row-${Date.now()}`,
      classLabel: `Class ${sheet.rows.length + 1}`,
      bgColor: preset.bg,
      textColor: preset.text,
      isPrepBanner: false,
      cells: Array.from({ length: 9 }, () => ({ subject: '', qty: '' })),
      totalBooks: '0',
      receivedBooks: '',
    };
    setSheet((prev) => ({ ...prev, rows: [...prev.rows, newRow] }));
    showNotice('Added new editable class row to Book Demands Performa.');
  };

  const handleDeleteRow = (rowIndex: number) => {
    if (sheet.rows.length <= 1) {
      showNotice('At least one class row must remain in the Performa.');
      return;
    }
    const target = sheet.rows[rowIndex];
    setSheet((prev) => ({
      ...prev,
      rows: prev.rows.filter((_, idx) => idx !== rowIndex),
    }));
    showNotice(`Removed row "${target.classLabel}" from Book Demands Performa.`);
  };

  const handleAutoCalculateTotals = () => {
    setSheet((prev) => {
      const nextRows = prev.rows.map((r) => {
        const subjectCount = r.cells.filter((c) => c.subject.trim().length > 0).length;
        let sumQty = 0;
        let hasQty = false;
        r.cells.forEach((c) => {
          const n = parseInt(c.qty.trim(), 10);
          if (!isNaN(n) && n >= 0) {
            sumQty += n;
            hasQty = true;
          }
        });
        return {
          ...r,
          totalBooks: String(subjectCount),
          receivedBooks: hasQty ? String(sumQty) : r.receivedBooks,
        };
      });
      return { ...prev, rows: nextRows };
    });
    showNotice('Totals and Received quantities calculated and saved!');
  };

  const handleResetDefault = () => {
    setSheet(DEFAULT_ANNUAL_BOOKS_SHEET);
    localStorage.setItem(BOOKS_PERFORMA_STORAGE_KEY, JSON.stringify(DEFAULT_ANNUAL_BOOKS_SHEET));
    showNotice('Restored official GPS Chambai Kohat Book Demands Performa!');
  };

  const buildPrintablePerformaHtml = (): string => {
    const formatSubjectHtml = (text: string) =>
      escapeHtml(text)
        .split('\n')
        .map((line) => line.trim())
        .join('<br/>');

    const colHeaderHtml = sheet.columnHeaders
      .map(
        (h) =>
          `<th style="border:1.5px solid #000;font-size:14px;font-weight:900;text-align:center;background:#ffffff;color:#000000;">${escapeHtml(
            h
          )}</th>`
      )
      .join('');

    const rowsHtml = sheet.rows
      .map((row, rIdx) => {
        const usePrepBanner =
          row.isPrepBanner ||
          (rIdx === 0 && row.classLabel.toLowerCase().trim() === 'prep');

        if (usePrepBanner) {
          return `
            <tr style="break-inside:avoid;">
              <td rowspan="2" style="background:${row.bgColor};color:${row.textColor};font-weight:900;font-size:15px;text-align:center;border:1.5px solid #000;width:62px;">
                ${escapeHtml(row.classLabel)}
              </td>
              <td style="background:#e6e6e6;font-weight:800;font-size:11px;text-align:center;border:1px solid #000;height:28px;color:#000;">
                ${formatSubjectHtml(row.cells[0]?.subject || '')}
              </td>
              <td colspan="8" rowspan="2" style="background:#ffffff;font-weight:900;font-size:32px;text-align:center;vertical-align:middle;border:1px solid #000;font-family:'Jameel Noori Nastaleeq','Noto Nastaliq Urdu','Amiri',serif;direction:rtl;color:#000;">
                ${escapeHtml(sheet.urduBannerTitle)}
              </td>
              <td rowspan="2" style="background:#ffffff;font-weight:900;font-size:16px;text-align:center;border:1.5px solid #000;width:58px;color:#000;">
                ${escapeHtml(row.totalBooks)}
              </td>
              <td rowspan="2" style="background:#ffffff;font-weight:900;font-size:15px;text-align:center;border:1.5px solid #000;width:68px;color:#000;">
                ${escapeHtml(row.receivedBooks)}
              </td>
            </tr>
            <tr style="break-inside:avoid;">
              <td style="background:#ffffff;font-weight:800;font-size:13px;text-align:center;border:1px solid #000;height:30px;color:#000;">
                ${escapeHtml(row.cells[0]?.qty || '')}
              </td>
            </tr>
          `;
        }

        const isKgMerged =
          row.classLabel.toLowerCase().trim() === 'kg' &&
          row.cells.slice(5).every((c) => !c.subject.trim() && !c.qty.trim());

        if (isKgMerged) {
          const topCells = row.cells
            .slice(0, 5)
            .map(
              (c) => `
              <td style="background:#e6e6e6;font-weight:800;font-size:11px;text-align:center;border:1px solid #000;height:28px;color:#000;">
                ${formatSubjectHtml(c.subject)}
              </td>
            `
            )
            .join('');
          const bottomCells = row.cells
            .slice(0, 5)
            .map(
              (c) => `
              <td style="background:#ffffff;font-weight:800;font-size:13px;text-align:center;border:1px solid #000;height:30px;color:#000;">
                ${escapeHtml(c.qty)}
              </td>
            `
            )
            .join('');

          return `
            <tr style="break-inside:avoid;">
              <td rowspan="2" style="background:${row.bgColor};color:${row.textColor};font-weight:900;font-size:15px;text-align:center;border:1.5px solid #000;">
                ${escapeHtml(row.classLabel)}
              </td>
              ${topCells}
              <td colspan="4" rowspan="2" style="background:#ffffff;border:1px solid #000;"></td>
              <td rowspan="2" style="background:#ffffff;font-weight:900;font-size:16px;text-align:center;border:1.5px solid #000;color:#000;">
                ${escapeHtml(row.totalBooks)}
              </td>
              <td rowspan="2" style="background:#ffffff;font-weight:900;font-size:15px;text-align:center;border:1.5px solid #000;color:#000;">
                ${escapeHtml(row.receivedBooks)}
              </td>
            </tr>
            <tr style="break-inside:avoid;">
              ${bottomCells}
            </tr>
          `;
        }

        const topCells = row.cells
          .map((c) => {
            const hasSubj = c.subject.trim().length > 0;
            return `
              <td style="background:${hasSubj ? '#e6e6e6' : '#ffffff'};font-weight:800;font-size:11px;text-align:center;border:1px solid #000;height:28px;color:#000;">
                ${formatSubjectHtml(c.subject)}
              </td>
            `;
          })
          .join('');

        const bottomCells = row.cells
          .map(
            (c) => `
            <td style="background:#ffffff;font-weight:800;font-size:13px;text-align:center;border:1px solid #000;height:30px;color:#000;">
              ${escapeHtml(c.qty)}
            </td>
          `
          )
          .join('');

        return `
          <tr style="break-inside:avoid;">
            <td rowspan="2" style="background:${row.bgColor};color:${row.textColor};font-weight:900;font-size:15px;text-align:center;border:1.5px solid #000;">
              ${escapeHtml(row.classLabel)}
            </td>
            ${topCells}
            <td rowspan="2" style="background:#ffffff;font-weight:900;font-size:16px;text-align:center;border:1.5px solid #000;color:#000;">
              ${escapeHtml(row.totalBooks)}
            </td>
            <td rowspan="2" style="background:#ffffff;font-weight:900;font-size:15px;text-align:center;border:1.5px solid #000;color:#000;">
              ${escapeHtml(row.receivedBooks)}
            </td>
          </tr>
          <tr style="break-inside:avoid;">
            ${bottomCells}
          </tr>
        `;
      })
      .join('');

    return `
      <div data-standalone-doc="true" style="width:100%;max-width:1060px;margin:0 auto;font-family:'Plus Jakarta Sans',Arial,sans-serif;color:#000;">
        <style>
          @page { size: A4 landscape; margin: 8mm; }
          .annual-books-table { width: 100%; border-collapse: collapse; border: 2px solid #000; }
          .annual-books-table thead { display: table-header-group; }
          .annual-books-table tr { break-inside: avoid; page-break-inside: avoid; }
          .annual-books-table th, .annual-books-table td { padding: 3px 4px; }
        </style>
        <table class="annual-books-table">
          <thead>
            <tr style="background:#d9d9d9;border:2px solid #000;">
              <th colspan="12" style="padding:8px 12px;border:2px solid #000;background:#d9d9d9;">
                <div style="font-size:26px;font-weight:900;letter-spacing:1px;text-align:center;color:#000;">
                  ${escapeHtml(sheet.schoolTitle)}
                </div>
                <div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px;font-size:13px;font-weight:900;color:#000;padding:0 28px;">
                  <div><span style="font-size:11px;margin-right:10px;">EMIS CODE</span> <span style="font-size:15px;">${escapeHtml(sheet.emisCode)}</span></div>
                  <div><span style="font-size:13px;margin-right:12px;">Year</span> <span style="font-size:15px;">${escapeHtml(sheet.academicYear)}</span></div>
                </div>
              </th>
            </tr>
            <tr style="background:#ffffff;border:1.5px solid #000;">
              <th style="border:1.5px solid #000;width:62px;background:#ffffff;color:#000;">Class</th>
              ${colHeaderHtml}
              <th style="border:1.5px solid #000;font-size:12.5px;font-weight:900;text-align:center;width:58px;background:#ffffff;color:#000;">${escapeHtml(sheet.totalColumnHeader)}</th>
              <th style="border:1.5px solid #000;font-size:12.5px;font-weight:900;text-align:center;width:68px;background:#ffffff;color:#000;">${escapeHtml(sheet.receivedColumnHeader)}</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
            <tr style="background:#f1f5f9;font-weight:900;color:#000;">
              <td style="border:1.5px solid #000;text-align:center;font-size:11px;">TOTAL</td>
              ${grandTotals.columnQtySums
                .map(
                  (sum) =>
                    `<td style="border:1px solid #000;text-align:center;font-size:11.5px;font-weight:900;">${sum > 0 ? sum : ''}</td>`
                )
                .join('')}
              <td style="border:1.5px solid #000;text-align:center;font-size:14px;">${grandTotals.grandTotalTitles}</td>
              <td style="border:1.5px solid #000;text-align:center;font-size:14px;">${grandTotals.grandTotalReceived}</td>
            </tr>
          </tbody>
        </table>
      </div>
    `;
  };

  const handlePrintTable = () => {
    printHtmlDocument(
      `${sheet.schoolTitle} — Book Demands Performa (${sheet.academicYear})`,
      buildPrintablePerformaHtml(),
      'landscape',
      false,
      'Books & Guides/Book Demand Performa'
    );
  };

  const handleExportPdf = async () => {
    setIsExporting(true);
    try {
      const res = await exportVisualHtmlToPdf(
        `${sheet.schoolTitle} — Book Demands Performa (${sheet.academicYear})`,
        buildPrintablePerformaHtml(),
        {
          orientation: 'landscape',
          includeHeader: false,
          customFileName: `Book_Demand_Performa_${sheet.academicYear.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`,
          subFolder: 'GPS Chambai Kohat/Books & Guides/Book Demand Performa',
          moduleName: 'Books & Guides',
        }
      );
      showNotice(`Saved A4 PDF (${res.fileName}) to Books & Guides/Book Demand Performa`);
    } catch {
      showNotice('Could not export PDF. Please try Print Preview -> PDF.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="bg-white rounded-3xl p-3.5 sm:p-4 border-2 border-slate-900 shadow-lg space-y-3">
      {/* Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
        <div>
          <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900">
            Official Editable Book Demands Performa (سالانہ کتب ریکارڈ)
          </span>
          <h3 className="text-sm sm:text-base font-black text-slate-900 mt-0.5">
            Annual Books Received &amp; Demand Sheet — Fully Editable ({sheet.rows.length} Classes)
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleAddClassRow}
            className="px-2.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-black flex items-center gap-1 shadow-xs cursor-pointer"
          >
            <Plus size={13} />
            <span>Add Class Row</span>
          </button>
          <button
            type="button"
            onClick={handleAutoCalculateTotals}
            className="px-2.5 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-800 text-[11px] font-black flex items-center gap-1 border border-blue-200 cursor-pointer"
            title="Auto-calculate Total & Received columns"
          >
            <Calculator size={13} />
            <span>Auto Sum</span>
          </button>
          <button
            type="button"
            onClick={() => {
              localStorage.setItem(BOOKS_PERFORMA_STORAGE_KEY, JSON.stringify(sheet));
              showNotice('Book Demands Performa saved permanently!');
            }}
            className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black flex items-center gap-1 shadow-xs cursor-pointer"
          >
            <Save size={13} />
            <span>Save</span>
          </button>
          <button
            type="button"
            onClick={handleResetDefault}
            className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-black flex items-center gap-1 cursor-pointer"
            title="Reset to default table layout"
          >
            <RotateCcw size={13} />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={() => void handleExportPdf()}
            disabled={isExporting}
            className="px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-black flex items-center gap-1 shadow-xs cursor-pointer"
          >
            <FileText size={13} />
            <span>{isExporting ? 'Exporting...' : 'PDF'}</span>
          </button>
          <button
            type="button"
            onClick={handlePrintTable}
            className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-black flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <Printer size={14} />
            <span>Print Preview (A4)</span>
          </button>
        </div>
      </div>

      {savedToast && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-3 py-2 rounded-xl flex items-center gap-2 text-xs font-black">
          <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
          <span>{savedToast}</span>
        </div>
      )}

      {/* Horizontally & Vertically Scrollable Exact Replica Table */}
      <div className="overflow-x-auto overflow-y-auto max-h-[75vh] rounded-xl border-2 border-black shadow-xs">
        <table className="w-full min-w-[980px] border-collapse text-center select-none">
          <thead>
            {/* Top Gray Header Block */}
            <tr className="bg-[#D9D9D9] border-b-2 border-black">
              <th colSpan={13} className="p-2.5 border-b-2 border-black">
                <input
                  type="text"
                  value={sheet.schoolTitle}
                  onChange={(e) => setSheet({ ...sheet, schoolTitle: e.target.value })}
                  aria-label="School Name Header"
                  className="w-full text-center bg-transparent text-2xl sm:text-3xl font-black tracking-wide text-black focus:outline-none focus:bg-white/60 rounded px-2"
                />
                <div className="flex items-center justify-between px-4 sm:px-10 mt-1 text-black">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-black uppercase tracking-wider">
                      EMIS CODE
                    </span>
                    <input
                      type="text"
                      value={sheet.emisCode}
                      onChange={(e) => setSheet({ ...sheet, emisCode: e.target.value })}
                      aria-label="EMIS Code"
                      className="w-24 text-center bg-white/70 border border-black/30 rounded px-1.5 py-0.5 text-sm font-black text-black focus:outline-none focus:bg-white"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black">Year</span>
                    <input
                      type="text"
                      value={sheet.academicYear}
                      onChange={(e) => setSheet({ ...sheet, academicYear: e.target.value })}
                      aria-label="Academic Year"
                      className="w-28 text-center bg-white/70 border border-black/30 rounded px-1.5 py-0.5 text-sm font-black text-black focus:outline-none focus:bg-white"
                    />
                  </div>
                </div>
              </th>
            </tr>

            {/* Editable Column Headers 1..9 + Total + Received + Row Action */}
            <tr className="bg-white border-b-2 border-black text-black font-black text-sm">
              <th className="border border-black w-20 py-1.5 text-xs">Class</th>
              {sheet.columnHeaders.map((headerLabel, idx) => (
                <th key={idx} className="border border-black w-24 py-1 text-sm font-black">
                  <input
                    type="text"
                    value={headerLabel}
                    onChange={(e) => handleHeaderLabelChange(idx, e.target.value)}
                    aria-label={`Column ${idx + 1} Header`}
                    className="w-full text-center bg-transparent font-black text-sm focus:outline-none focus:bg-amber-50"
                  />
                </th>
              ))}
              <th className="border border-black w-16 py-1 text-xs font-black">
                <input
                  type="text"
                  value={sheet.totalColumnHeader}
                  onChange={(e) => setSheet({ ...sheet, totalColumnHeader: e.target.value })}
                  aria-label="Total Column Header"
                  className="w-full text-center bg-transparent font-black text-xs focus:outline-none focus:bg-amber-50"
                />
              </th>
              <th className="border border-black w-20 py-1 text-xs font-black">
                <input
                  type="text"
                  value={sheet.receivedColumnHeader}
                  onChange={(e) =>
                    setSheet({ ...sheet, receivedColumnHeader: e.target.value })
                  }
                  aria-label="Received Column Header"
                  className="w-full text-center bg-transparent font-black text-xs focus:outline-none focus:bg-amber-50"
                />
              </th>
              <th className="border border-black w-11 py-1 text-[10px] font-black bg-slate-100">
                Row
              </th>
            </tr>
          </thead>

          <tbody>
            {sheet.rows.map((row, rIdx) => {
              const usePrepBanner =
                row.isPrepBanner ||
                (rIdx === 0 && row.classLabel.toLowerCase().trim() === 'prep');

              const rowActionCell = (
                <td
                  rowSpan={2}
                  className="border border-black bg-slate-50 align-middle p-1"
                >
                  <div className="flex flex-col items-center gap-1">
                    <select
                      aria-label={`Color for ${row.classLabel}`}
                      value={row.bgColor}
                      onChange={(e) => {
                        const matched = CLASS_COLOR_PRESETS.find((p) => p.bg === e.target.value);
                        if (matched) handleRowColorChange(rIdx, matched.bg, matched.text);
                      }}
                      className="w-8 h-5 rounded border border-slate-400 text-[9px] cursor-pointer"
                      style={{ backgroundColor: row.bgColor, color: row.textColor }}
                      title="Change Row Color"
                    >
                      {CLASS_COLOR_PRESETS.map((p) => (
                        <option key={p.bg} value={p.bg}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleDeleteRow(rIdx)}
                      title={`Delete ${row.classLabel}`}
                      aria-label={`Delete ${row.classLabel}`}
                      className="p-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </td>
              );

              if (usePrepBanner) {
                return (
                  <React.Fragment key={row.id}>
                    <tr>
                      <td
                        rowSpan={2}
                        style={{ backgroundColor: row.bgColor, color: row.textColor }}
                        className="border-2 border-black font-black text-base align-middle"
                      >
                        <input
                          type="text"
                          value={row.classLabel}
                          onChange={(e) =>
                            handleRowFieldChange(rIdx, 'classLabel', e.target.value)
                          }
                          style={{ color: row.textColor }}
                          className="w-full text-center bg-transparent font-black text-base focus:outline-none"
                        />
                      </td>
                      <td className="border border-black bg-[#E6E6E6] p-1 h-8 align-middle">
                        <input
                          type="text"
                          value={row.cells[0]?.subject ?? ''}
                          onChange={(e) =>
                            handleCellChange(rIdx, 0, 'subject', e.target.value)
                          }
                          className="w-full text-center bg-transparent text-[11px] font-extrabold text-black focus:outline-none focus:bg-white rounded"
                        />
                      </td>
                      <td
                        colSpan={8}
                        rowSpan={2}
                        className="border border-black bg-white align-middle p-2"
                      >
                        <input
                          type="text"
                          dir="rtl"
                          value={sheet.urduBannerTitle}
                          onChange={(e) =>
                            setSheet({ ...sheet, urduBannerTitle: e.target.value })
                          }
                          aria-label="Urdu Banner Title"
                          className="w-full text-center bg-transparent text-2xl sm:text-3xl font-black text-black focus:outline-none focus:bg-amber-50 rounded py-1"
                        />
                      </td>
                      <td
                        rowSpan={2}
                        className="border-2 border-black bg-white align-middle"
                      >
                        <input
                          type="text"
                          value={row.totalBooks}
                          onChange={(e) =>
                            handleRowFieldChange(rIdx, 'totalBooks', e.target.value)
                          }
                          className="w-full h-full py-3 text-center bg-transparent text-base font-black text-black focus:outline-none focus:bg-amber-50"
                        />
                      </td>
                      <td
                        rowSpan={2}
                        className="border-2 border-black bg-white align-middle"
                      >
                        <input
                          type="text"
                          placeholder="0"
                          value={row.receivedBooks}
                          onChange={(e) =>
                            handleRowFieldChange(rIdx, 'receivedBooks', e.target.value)
                          }
                          className="w-full h-full py-3 text-center bg-transparent text-base font-black text-emerald-800 focus:outline-none focus:bg-emerald-50"
                        />
                      </td>
                      {rowActionCell}
                    </tr>
                    <tr>
                      <td className="border border-black bg-white p-1 h-9 align-middle">
                        <input
                          type="text"
                          placeholder="Qty"
                          value={row.cells[0]?.qty ?? ''}
                          onChange={(e) =>
                            handleCellChange(rIdx, 0, 'qty', e.target.value)
                          }
                          className="w-full h-full text-center bg-transparent text-xs font-black text-blue-900 focus:outline-none focus:bg-amber-50"
                        />
                      </td>
                    </tr>
                  </React.Fragment>
                );
              }

              return (
                <React.Fragment key={row.id}>
                  <tr>
                    <td
                      rowSpan={2}
                      style={{ backgroundColor: row.bgColor, color: row.textColor }}
                      className="border-2 border-black font-black text-base align-middle"
                    >
                      <input
                        type="text"
                        value={row.classLabel}
                        onChange={(e) =>
                          handleRowFieldChange(rIdx, 'classLabel', e.target.value)
                        }
                        style={{ color: row.textColor }}
                        className="w-full text-center bg-transparent font-black text-base focus:outline-none"
                      />
                    </td>

                    {row.cells.map((cell, cIdx) => {
                      const hasSubject = cell.subject.trim().length > 0;
                      return (
                        <td
                          key={`subj-${row.id}-${cIdx}`}
                          className={`border border-black p-1 h-9 align-middle ${
                            hasSubject ? 'bg-[#E6E6E6]' : 'bg-white'
                          }`}
                        >
                          <textarea
                            rows={2}
                            value={cell.subject}
                            onChange={(e) =>
                              handleCellChange(rIdx, cIdx, 'subject', e.target.value)
                            }
                            className="w-full text-center bg-transparent text-[10px] leading-tight font-extrabold text-black resize-none focus:outline-none focus:bg-white rounded overflow-hidden"
                          />
                        </td>
                      );
                    })}

                    <td
                      rowSpan={2}
                      className="border-2 border-black bg-white align-middle"
                    >
                      <input
                        type="text"
                        value={row.totalBooks}
                        onChange={(e) =>
                          handleRowFieldChange(rIdx, 'totalBooks', e.target.value)
                        }
                        className="w-full h-full py-3 text-center bg-transparent text-base font-black text-black focus:outline-none focus:bg-amber-50"
                      />
                    </td>

                    <td
                      rowSpan={2}
                      className="border-2 border-black bg-white align-middle"
                    >
                      <input
                        type="text"
                        placeholder="0"
                        value={row.receivedBooks}
                        onChange={(e) =>
                          handleRowFieldChange(rIdx, 'receivedBooks', e.target.value)
                        }
                        className="w-full h-full py-3 text-center bg-transparent text-base font-black text-emerald-800 focus:outline-none focus:bg-emerald-50"
                      />
                    </td>
                    {rowActionCell}
                  </tr>

                  <tr>
                    {row.cells.map((cell, cIdx) => (
                      <td
                        key={`qty-${row.id}-${cIdx}`}
                        className="border border-black bg-white p-1 h-9 align-middle"
                      >
                        <input
                          type="text"
                          placeholder={cell.subject.trim() ? 'Qty' : ''}
                          value={cell.qty}
                          onChange={(e) =>
                            handleCellChange(rIdx, cIdx, 'qty', e.target.value)
                          }
                          className="w-full h-full text-center bg-transparent text-xs font-black text-blue-900 focus:outline-none focus:bg-amber-50"
                        />
                      </td>
                    ))}
                  </tr>
                </React.Fragment>
              );
            })}

            {/* Grand Total Row */}
            <tr className="bg-slate-100 border-t-2 border-black font-black text-slate-900 text-xs">
              <td className="border border-black py-2 px-1">GRAND TOTAL</td>
              {grandTotals.columnQtySums.map((sum, idx) => (
                <td key={idx} className="border border-black py-2 px-1 tabular-nums">
                  {sum > 0 ? sum : '—'}
                </td>
              ))}
              <td className="border-2 border-black py-2 px-1 text-sm tabular-nums">
                {grandTotals.grandTotalTitles}
              </td>
              <td className="border-2 border-black py-2 px-1 text-sm text-emerald-800 tabular-nums">
                {grandTotals.grandTotalReceived}
              </td>
              <td className="border border-black bg-slate-200"></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};
