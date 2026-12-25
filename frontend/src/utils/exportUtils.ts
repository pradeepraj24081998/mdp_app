import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { numberToWords } from './generatePurchasePdf';
import type { SalesOrderInvoiceData } from './generateInvoicePdf';

export interface ExportColumn<T = any> {
  header: string;
  key?: keyof T | string;
  accessor?: (row: T) => string | number | null | undefined;
}

function getValue<T>(row: T, col: ExportColumn<T>): string {
  const raw = col.accessor
    ? col.accessor(row)
    : col.key
    ? (row as any)?.[col.key]
    : '';
  if (raw === null || raw === undefined) return '';
  return String(raw);
}

/**
 * Exports tabular data to an Excel-compatible CSV file (UTF-8 with BOM).
 */
export function exportToExcel<T = any>(
  filename: string,
  title: string,
  columns: ExportColumn<T>[],
  rows: T[]
) {
  const escapeCsv = (val: string) => {
    const clean = val.replace(/\r?\n/g, ' ').replace(/"/g, '""');
    return `"${clean}"`;
  };

  const lines: string[] = [];
  if (title) {
    lines.push(escapeCsv(title));
    lines.push(escapeCsv(`Exported: ${new Date().toLocaleString()}`));
    lines.push('');
  }
  lines.push(columns.map((c) => escapeCsv(c.header)).join(','));
  rows.forEach((row) => {
    lines.push(columns.map((c) => escapeCsv(getValue(row, c))).join(','));
  });

  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Exports tabular data to a clean branded PDF file.
 */
export function exportToPdf<T = any>(
  filename: string,
  title: string,
  columns: ExportColumn<T>[],
  rows: T[],
  orientation: 'portrait' | 'landscape' = 'landscape'
) {
  const doc = new jsPDF({
    orientation,
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();

  // Header Banner
  doc.setFillColor(20, 83, 45);
  doc.rect(0, 0, pageWidth, 20, 'F');
  doc.setFillColor(180, 83, 9);
  doc.rect(0, 20, pageWidth, 1.5, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('MDP AROMA', 12, 10);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(title, 12, 16);

  doc.setFontSize(8);
  doc.setTextColor(226, 232, 240);
  doc.text(`Date: ${new Date().toISOString().slice(0, 10)} | Rows: ${rows.length}`, pageWidth - 12, 12.5, {
    align: 'right',
  });

  const head = [columns.map((c) => c.header)];
  const body = rows.map((row) => columns.map((c) => getValue(row, c)));

  autoTable(doc, {
    startY: 26,
    head,
    body,
    theme: 'grid',
    headStyles: {
      fillColor: [20, 83, 45],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
    },
    bodyStyles: {
      fontSize: 7.5,
      textColor: [30, 41, 59],
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    margin: { left: 12, right: 12 },
  });

  doc.save(`${filename}_${new Date().toISOString().slice(0, 10)}.pdf`);
}

/**
 * Generates a clean commercial Quotation PDF for a Sales Order / Inquiry.
 */
export function generateQuotationPdf(order: SalesOrderInvoiceData) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const quoteNumber = `QT-${(order.sales_order_number || '').replace(/^SO-/, '') || '0001'}`;
  const quoteDate = order.order_date || new Date().toISOString().slice(0, 10);
  const validUntil = order.delivery_date || new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10);

  // Header
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 26, 'F');
  doc.setFillColor(217, 119, 6);
  doc.rect(0, 26, pageWidth, 2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('MDP AROMA', 14, 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(203, 213, 225);
  doc.text('Plot 42, Fragrance Industrial Zone, Bangalore - 560099 | GSTIN: 29ABCDE1234F1Z5', 14, 18.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(255, 255, 255);
  doc.text('QUOTATION', pageWidth - 14, 12, { align: 'right' });
  doc.setFontSize(8.5);
  doc.setTextColor(253, 224, 71);
  doc.text(`${quoteNumber}`, pageWidth - 14, 17.5, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(226, 232, 240);
  doc.text(`Date: ${quoteDate} | Valid Till: ${validUntil}`, pageWidth - 14, 22.5, { align: 'right' });

  // Customer info
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('QUOTED TO:', 14, 38);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(order.customer_name || 'Walk-in Customer', 14, 44);
  if (order.customer_code) {
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(`Customer Code: ${order.customer_code}`, 14, 49);
  }

  const items = order.items || [];
  const body = items.map((it, idx) => {
    const qty = Number(it.quantity || 0);
    const rate = Number(it.rate || 0);
    const disc = Number(it.discount || 0);
    const tax = Number(it.tax || 0);
    const total = Number(it.total ?? qty * rate - disc + tax);
    return [
      String(idx + 1),
      it.product_name || 'Product',
      qty.toFixed(2),
      rate.toFixed(2),
      disc.toFixed(2),
      tax.toFixed(2),
      total.toFixed(2),
    ];
  });

  autoTable(doc, {
    startY: 56,
    head: [['#', 'Product', 'Qty', 'Rate (Rs)', 'Discount', 'Tax', 'Amount (Rs)']],
    body,
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5 },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right' },
      6: { halign: 'right', fontStyle: 'bold' },
    },
    margin: { left: 14, right: 14 },
  });

  const finalY = (doc as any).lastAutoTable?.finalY || 120;
  const subtotal = Number(order.subtotal || 0);
  const discount = Number(order.discount || 0);
  const tax = Number(order.tax || 0);
  const grandTotal = Number(order.grand_total || subtotal - discount + tax);

  // Totals box
  const boxX = pageWidth - 78;
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.setFont('helvetica', 'normal');
  doc.text('Subtotal:', boxX, finalY + 10);
  doc.text(`Rs. ${subtotal.toFixed(2)}`, pageWidth - 14, finalY + 10, { align: 'right' });

  doc.text('Discount:', boxX, finalY + 16);
  doc.text(`- Rs. ${discount.toFixed(2)}`, pageWidth - 14, finalY + 16, { align: 'right' });

  doc.text('Tax / GST:', boxX, finalY + 22);
  doc.text(`Rs. ${tax.toFixed(2)}`, pageWidth - 14, finalY + 22, { align: 'right' });

  doc.setFillColor(241, 245, 249);
  doc.rect(boxX - 2, finalY + 26, 66, 9, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Total:', boxX, finalY + 32);
  doc.text(`Rs. ${grandTotal.toFixed(2)}`, pageWidth - 14, finalY + 32, { align: 'right' });

  // Words
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('Amount in Words:', 14, finalY + 46);
  doc.setFont('helvetica', 'normal');
  doc.text(numberToWords(Math.round(grandTotal)), 14, finalY + 51);

  if (order.notes) {
    doc.setFont('helvetica', 'bold');
    doc.text('Notes:', 14, finalY + 61);
    doc.setFont('helvetica', 'normal');
    doc.text(String(order.notes), 14, finalY + 66, { maxWidth: pageWidth - 28 });
  }

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7.5);
  doc.setTextColor(148, 163, 184);
  doc.text('This is a computer-generated quotation valid until the date mentioned above.', 14, 282);

  doc.save(`${quoteNumber}.pdf`);
}
