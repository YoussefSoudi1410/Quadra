import type { StepRow } from '../engine/core/result';
import type { TableColumn } from '../engine/registry';
import type { SolvedRun } from './solverAdapter';

function formatCell(val: unknown, format: TableColumn['format'], precision: number): string {
  if (val === null || val === undefined) return '—';
  if (typeof val === 'boolean') return val ? 'Yes' : 'No';
  if (typeof val === 'string') return val;
  if (typeof val !== 'number' || !Number.isFinite(val)) return String(val);
  if (format === 'int') return String(Math.round(val));
  if (format === 'scientific') {
    if (val === 0) return '0';
    return Math.abs(val) < 1e-3 || Math.abs(val) >= 1e5
      ? val.toExponential(Math.max(2, Math.min(6, precision - 1)))
      : val.toFixed(Math.min(8, precision + 1));
  }
  return Number(val.toFixed(precision)).toString();
}

export function triggerFileDownload(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function rowsToDelimited(
  columns: TableColumn[],
  steps: StepRow[],
  delimiter: ',' | '\t',
  precision: number
): string {
  const escape = (s: string) => {
    if (delimiter === ',' && (s.includes(',') || s.includes('"') || s.includes('\n'))) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const header = columns.map((c) => escape(c.label)).join(delimiter);
  const body = steps.map((row) =>
    columns
      .map((c) => escape(formatCell(row[c.key], c.format, precision)))
      .join(delimiter)
  );
  return [header, ...body].join('\n');
}

export function exportCsvReport(run: SolvedRun, precision: number): void {
  const csv = rowsToDelimited(run.columns, run.result.steps, ',', precision);
  const safeName = `QUADRA_${run.method.id}_${Date.now()}.csv`;
  triggerFileDownload(safeName, csv, 'text/csv;charset=utf-8;');
}

export function exportTextReport(run: SolvedRun, precision: number): void {
  const lines: string[] = [
    '============================================================',
    'QUADRA — Numerical Analysis Report',
    '============================================================',
    `Method:          ${run.method.name}`,
    `Category:        ${run.method.categoryLabel}`,
    `Source Module:   ${run.method.sourceFile}`,
    `Executed:        ${new Date(run.timestamp).toLocaleString()}`,
    `Execution Time:  ${run.executionMs.toFixed(2)} ms`,
    '',
    'Problem Statement',
    '------------------------------------------------------------',
    `Equation / Data: ${run.equationDisplay}`,
  ];

  if (run.derivativeText) {
    lines.push(`Derivative f'(x): ${run.derivativeText}`);
  }
  if (run.result.extra.polynomial) {
    lines.push(`Polynomial P(x):  ${run.result.extra.polynomial}`);
  }

  lines.push('', 'Parameters:');
  for (const [k, v] of Object.entries(run.params)) {
    if (v !== '') lines.push(`  ${k}: ${v}`);
  }

  lines.push(
    '',
    'Final Result',
    '------------------------------------------------------------',
    `Status:          ${run.result.converged ? 'Converged / Completed' : 'Not Converged'}`,
    `Value:           ${run.result.value !== null ? run.result.value.toFixed(precision) : 'N/A'}`,
    `Final Error:     ${run.finalError !== null ? run.finalError.toExponential(4) : 'N/A'}`,
    `Rows / Steps:    ${run.result.steps.length}`,
    `Message:         ${run.result.message}`,
    '',
    'Step-by-Step Calculations',
    '------------------------------------------------------------'
  );

  for (const step of run.derivationSteps.slice(0, 60)) {
    lines.push(`${step.title}`);
    lines.push(`  ${step.explanation}`);
    for (const detail of step.details) {
      lines.push(`  - ${detail}`);
    }
  }
  if (run.derivationSteps.length > 60) {
    lines.push(`... (${run.derivationSteps.length - 60} additional steps omitted)`);
  }

  lines.push('', 'Iteration Table', '------------------------------------------------------------');
  lines.push(rowsToDelimited(run.columns, run.result.steps.slice(0, 150), '\t', precision));

  triggerFileDownload(
    `QUADRA_${run.method.id}_${Date.now()}.txt`,
    lines.join('\n'),
    'text/plain;charset=utf-8;'
  );
}

export async function exportPdfReport(
  run: SolvedRun,
  precision: number,
  graphCanvas: HTMLCanvasElement | null
): Promise<void> {
  // Loaded on demand so jsPDF stays out of the initial bundle.
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 42;
  const contentWidth = pageWidth - margin * 2;
  let y = 44;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 48) {
      doc.addPage();
      y = 44;
    }
  };

  // Header brand bar
  doc.setFillColor(15, 23, 42);
  doc.rect(margin, y - 16, 26, 26, 'F');
  doc.setDrawColor(96, 165, 250);
  doc.setLineWidth(1.6);
  doc.line(margin + 5, y + 2, margin + 21, y + 2);
  doc.setLineWidth(1.5);
  doc.line(margin + 6, y - 10, margin + 13, y + 5);
  doc.line(margin + 13, y + 5, margin + 20, y - 10);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text('QUADRA', margin + 36, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Numerical Analysis Report  ·  ${run.method.categoryLabel}`, margin + 36, y + 12);
  doc.text(new Date(run.timestamp).toLocaleString(), pageWidth - margin, y + 2, {
    align: 'right',
  });
  y += 28;
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(1);
  doc.line(margin, y, pageWidth - margin, y);
  y += 22;

  // Title & status
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(15, 23, 42);
  doc.text(run.method.name, margin, y);
  y += 18;

  // 1. Problem statement & parameters box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  const paramEntries = Object.entries(run.params).filter(([, v]) => v !== '');
  const boxHeight = 56 + Math.ceil(paramEntries.length / 3) * 18;
  doc.roundedRect(margin, y, contentWidth, boxHeight, 4, 4, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text('PROBLEM STATEMENT', margin + 14, y + 18);
  doc.setFont('courier', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  const eqWrapped = doc.splitTextToSize(run.equationDisplay, contentWidth - 28);
  doc.text(eqWrapped[0] || '', margin + 14, y + 34);

  let py = y + 54;
  doc.setFontSize(9);
  paramEntries.forEach(([key, val], idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const px = margin + 14 + col * (contentWidth / 3);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(100, 116, 139);
    doc.text(`${key}: `, px, py + row * 16);
    doc.setFont('courier', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(String(val).slice(0, 24), px + doc.getTextWidth(`${key}: `) + 2, py + row * 16);
  });
  y += boxHeight + 18;

  // 2. Final Result Summary strip
  const metrics: Array<[string, string]> = [
    ['RESULT', run.result.value !== null ? run.result.value.toFixed(precision) : 'Polynomial'],
    ['STATUS', run.result.converged ? 'Converged' : 'Not Converged'],
    ['FINAL ERROR', run.finalError !== null ? run.finalError.toExponential(3) : '—'],
    ['ITERATIONS', String(run.result.steps.length)],
  ];
  const cellW = contentWidth / 4;
  doc.setFillColor(239, 246, 255);
  doc.setDrawColor(191, 219, 254);
  doc.roundedRect(margin, y, contentWidth, 48, 4, 4, 'FD');
  metrics.forEach(([label, val], idx) => {
    const mx = margin + idx * cellW + 12;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(37, 99, 235);
    doc.text(label, mx, y + 17);
    doc.setFont('courier', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(15, 23, 42);
    doc.text(val, mx, y + 34);
  });
  y += 62;

  if (run.result.message) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    const msgLines = doc.splitTextToSize(run.result.message, contentWidth);
    doc.text(msgLines, margin, y);
    y += msgLines.length * 13 + 12;
  }

  // 3. Embedded Graph
  if (graphCanvas) {
    try {
      const imgData = graphCanvas.toDataURL('image/png');
      const imgHeight = 205;
      ensureSpace(imgHeight + 30);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(15, 23, 42);
      doc.text('Interactive Plot Snapshot', margin, y);
      y += 8;
      doc.setDrawColor(226, 232, 240);
      doc.rect(margin, y, contentWidth, imgHeight);
      doc.addImage(imgData, 'PNG', margin + 1, y + 1, contentWidth - 2, imgHeight - 2);
      y += imgHeight + 22;
    } catch {
      // Skip graph image if tainted or unavailable
    }
  }

  // 4. Iteration Table
  ensureSpace(64);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Iteration Table', margin, y);
  y += 12;

  const cols = run.columns.slice(0, 7);
  const colWidth = contentWidth / cols.length;
  const maxRows = Math.min(run.result.steps.length, 45);

  // Table header
  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, contentWidth, 20, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(51, 65, 85);
  cols.forEach((c, idx) => {
    doc.text(c.label.slice(0, 14), margin + idx * colWidth + 6, y + 13);
  });
  y += 20;

  doc.setFont('courier', 'normal');
  doc.setFontSize(7.5);
  for (let rIdx = 0; rIdx < maxRows; rIdx++) {
    ensureSpace(16);
    const row = run.result.steps[rIdx];
    const isLast = rIdx === run.result.steps.length - 1;
    if (isLast) {
      doc.setFillColor(236, 253, 245);
      doc.rect(margin, y, contentWidth, 16, 'F');
    } else if (rIdx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y, contentWidth, 16, 'F');
    }
    doc.setTextColor(15, 23, 42);
    cols.forEach((c, idx) => {
      const txt = formatCell(row[c.key], c.format, Math.min(precision, 6));
      doc.text(txt.slice(0, 16), margin + idx * colWidth + 6, y + 11);
    });
    y += 16;
  }

  if (run.result.steps.length > maxRows) {
    ensureSpace(18);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Showing first ${maxRows} of ${run.result.steps.length} rows. Export CSV for complete table.`,
      margin,
      y + 12
    );
    y += 20;
  }

  // Footer across all pages
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `QUADRA  ·  Engine Module: ${run.method.sourceFile}  ·  ${run.executionMs.toFixed(2)} ms`,
      margin,
      pageHeight - 24
    );
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin, pageHeight - 24, {
      align: 'right',
    });
  }

  doc.save(`QUADRA_${run.method.id}_${Date.now()}.pdf`);
}
