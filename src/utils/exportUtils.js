import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { harixBrandColors } from './pdfBranding';
import harixLogoDataUrl from '../../assets/pdf_logo.png?inline';

/**
 * Safely format values for CSV / Excel / PDF exports without undefined/null crash
 */
export const safeStr = (val, fallback = '-') => {
  if (val === null || val === undefined) return fallback;
  if (typeof val === 'number') return String(val);
  if (typeof val === 'boolean') return val ? 'Yes' : 'No';
  return String(val).trim() || fallback;
};

const toLocalDateKey = (value) => {
  if (!value) return '';
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
  }
  const raw = String(value).trim();
  const dateOnly = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dateOnly) return `${dateOnly[1]}-${dateOnly[2]}-${dateOnly[3]}`;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return '';
  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
};

export const formatLocalDate = toLocalDateKey;

const localToday = () => toLocalDateKey(new Date());

const getFieldValue = (item, dateField) => {
  if (typeof dateField === 'function') return dateField(item);
  return String(dateField || '').split('.').reduce((value, key) => value?.[key], item);
};

export const filterByDateRange = (items, dateField, fromDate = '', toDate = '') => {
  const source = Array.isArray(items) ? items : [];
  const fromKey = toLocalDateKey(fromDate);
  const toKey = toLocalDateKey(toDate);
  if (!fromKey && !toKey) return source;
  return source.filter(item => {
    const itemKey = toLocalDateKey(getFieldValue(item, dateField));
    if (!itemKey) return false;
    return (!fromKey || itemKey >= fromKey) && (!toKey || itemKey <= toKey);
  });
};

const getExportFileName = (fileName, extension) => {
  const safeBase = String(fileName || 'Report').replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
  const harixBase = /^harix_/i.test(safeBase) ? safeBase : `Harix_${safeBase}`;
  return `${harixBase}_${localToday()}.${extension}`;
};

export const exportToExcel = (data, fileName) => {
  try {
    const safeData = Array.isArray(data) ? data : [];
    const worksheet = XLSX.utils.json_to_sheet(safeData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Report');
    XLSX.writeFile(workbook, getExportFileName(fileName, 'xlsx'));
  } catch (err) {
    console.error('Error exporting to Excel:', err);
  }
};

export const exportToCSV = (data, fileName) => {
  try {
    const safeData = Array.isArray(data) ? data : [];
    if (safeData.length === 0) {
      alert('No data available to export.');
      return;
    }
    const headers = Array.isArray(safeData[0])
      ? safeData[0].map((_, index) => `Column ${index + 1}`)
      : Object.keys(safeData[0] || {});
    const records = Array.isArray(safeData[0])
      ? safeData
      : [headers, ...safeData.map(row => headers.map(header => row?.[header]))];
    const escapeCell = (value) => {
      const raw = safeStr(value, '');
      const guarded = typeof value !== 'number' && /^[=+@\-\t\r]/.test(raw) ? `'${raw}` : raw;
      return `"${guarded.replace(/"/g, '""')}"`;
    };
    const csvOutput = records.map(row => row.map(escapeCell).join(',')).join('\r\n');
    const blob = new Blob([csvOutput], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', getExportFileName(fileName, 'csv'));
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (err) {
    console.error('Error exporting to CSV:', err);
    alert('Failed to export CSV. Please check console for details.');
  }
};

/**
 * Universal Branded PDF Report Generator for CRM, Clients, AMC, Pending, Accounts, Reports
 */
export const exportBrandedPDF = ({
  title = 'Harix Tech Solutions Report',
  subtitle = 'Enterprise CRM & Operations Summary',
  dateRangeText = '',
  columns = [],
  rows = [],
  summaryRows = [],
  summaryBox = false,
  fileName = 'Report',
  companyName,
  companyAddress,
  companyGstin,
  companyEmail
}) => {
  try {
    let savedSettings = {};
    try {
      savedSettings = JSON.parse(localStorage.getItem('hts_settings') || '{}');
    } catch (error) {
      savedSettings = {};
    }
    const resolvedCompanyName = companyName || savedSettings.companyName || 'Harix Tech Solutions Pvt. Ltd.';
    const resolvedCompanyAddress = companyAddress || savedSettings.address || 'No.22, 23, Nanjundapuram Main Rd, Ramanathapuram, Coimbatore, Tamil Nadu 641045';
    const resolvedCompanyGstin = companyGstin || savedSettings.gstin || '33AABCH1234F1Z5';
    const resolvedCompanyEmail = companyEmail || savedSettings.email || 'billing@harixtech.com';
    const doc = new jsPDF({
      orientation: columns.length > 6 ? 'landscape' : 'portrait',
      unit: 'mm',
      format: 'a4'
    });

    const primaryColor = harixBrandColors.electricBlue;
    const amberColor = harixBrandColors.goldenAmber;
    const pageWidth = doc.internal.pageSize.getWidth();

    // 1. Report header with the transparent Harix PNG logo and clear company details.
    doc.setFillColor(255, 255, 255);
    doc.rect(0, 0, pageWidth, 35, 'F');
    doc.addImage(harixLogoDataUrl, 'PNG', 12, 3, 28, 28);

    doc.setTextColor(51, 65, 85);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text(resolvedCompanyName, 44, 10, { maxWidth: 125 });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(resolvedCompanyAddress, 44, 17, { maxWidth: 125 });
    doc.text(`GSTIN: ${resolvedCompanyGstin} | Email: ${resolvedCompanyEmail}`, 44, 24, { maxWidth: 125 });

    doc.setFillColor(...amberColor);
    doc.rect(0, 34, pageWidth, 1, 'F');

    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...primaryColor);
    doc.text(title.toUpperCase(), pageWidth - 14, 11, { align: 'right', maxWidth: 112 });

    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    const genDate = new Date().toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
    doc.text(`Generated: ${genDate}`, pageWidth - 14, 18, { align: 'right' });

    // 2. Report Sub-Header & Date Range Info
    doc.setTextColor(51, 65, 85);
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'bold');
    doc.text(subtitle, 14, 42, { maxWidth: pageWidth - 100 });

    if (dateRangeText) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(`Filter Window: ${dateRangeText}`, pageWidth - 14, 42, { align: 'right' });
    }

    // 3. Data Table
    const safeCols = Array.isArray(columns) ? columns : [];
    const safeRows = Array.isArray(rows) ? rows.map(row => (Array.isArray(row) ? row : []).map(cell => safeStr(cell, '0'))) : [];

    autoTable(doc, {
      startY: 47,
      head: [safeCols],
      body: safeRows,
      theme: 'grid',
      headStyles: {
        fillColor: [30, 58, 138],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 7.5,
        cellPadding: 2
      },
      bodyStyles: {
        fontSize: 7,
        textColor: [30, 41, 59],
        cellPadding: 2
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252]
      },
      styles: {
        overflow: 'linebreak',
        valign: 'middle'
      }
    });

    let currentY = doc.lastAutoTable?.finalY || 100;

    // 4. Summary Rows / Totals if provided
    if (summaryBox && Array.isArray(summaryRows) && summaryRows.length > 0) {
      const boxHeight = 13;
      let boxY = currentY + 3;
      const pageHeight = doc.internal.pageSize.getHeight();
      if (boxY + boxHeight > pageHeight - 18) {
        doc.addPage();
        boxY = 14;
      }

      const left = 14;
      const boxWidth = pageWidth - 28;
      const dividerX = left + boxWidth / 2;
      const summary = Array.isArray(summaryRows[0]) ? summaryRows[0] : [];

      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.35);
      doc.rect(left, boxY, boxWidth, boxHeight, 'FD');
      doc.line(dividerX, boxY, dividerX, boxY + boxHeight);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(15, 23, 42);
      doc.text(safeStr(summary[0], ''), left + 5, boxY + 8, { maxWidth: boxWidth / 2 - 10 });
      doc.text(safeStr(summary[1], ''), dividerX + 5, boxY + 8, { maxWidth: boxWidth / 2 - 10 });
      currentY = boxY + boxHeight;
    } else if (Array.isArray(summaryRows) && summaryRows.length > 0) {
      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);

      autoTable(doc, {
        startY: currentY + 3,
        body: summaryRows.map(row => (Array.isArray(row) ? row : []).map(cell => safeStr(cell, ''))),
        theme: 'plain',
        styles: {
          fontSize: 7.5,
          fontStyle: 'bold',
          textColor: [15, 23, 42],
          cellPadding: 1.5
        }
      });
      currentY = doc.lastAutoTable?.finalY || currentY;
    }

    // 5. Footer
    const pageHeight = doc.internal.pageSize.getHeight();
    const pageCount = doc.internal.getNumberOfPages();
    for (let page = 1; page <= pageCount; page += 1) {
      doc.setPage(page);
      doc.setDrawColor(...amberColor);
      doc.setLineWidth(0.5);
      doc.line(14, pageHeight - 13, pageWidth - 14, pageHeight - 13);
      doc.setFontSize(6.5);
      doc.setTextColor(100, 116, 139);
      doc.text(`GSTIN: ${resolvedCompanyGstin} | ${resolvedCompanyEmail} | Total Records: ${safeRows.length}`, 14, pageHeight - 8);
      doc.text(`Page ${page} of ${pageCount}`, pageWidth - 14, pageHeight - 8, { align: 'right' });
    }

    doc.save(getExportFileName(fileName, 'pdf'));
  } catch (err) {
    console.error('Error generating PDF report:', err);
    alert('Failed to generate PDF. Please verify table data.');
  }
};
