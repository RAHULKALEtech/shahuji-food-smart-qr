import QRCode from 'qrcode';
import { jsPDF } from 'jspdf';
import { DiningTable } from '../types/restaurant';

export function getTableQrUrl(qrToken: string, origin?: string): string {
  const base = origin || (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173');
  return `${base}/?qr=${encodeURIComponent(qrToken)}`;
}

export async function generateQrDataUrl(qrToken: string, width = 420): Promise<string> {
  const url = getTableQrUrl(qrToken);
  return QRCode.toDataURL(url, {
    width,
    margin: 2,
    color: {
      dark: '#143D2B',
      light: '#FFFFFF',
    },
    errorCorrectionLevel: 'H',
  });
}

export async function downloadSingleTableQrCardPng(table: DiningTable): Promise<void> {
  const qrDataUrl = await generateQrDataUrl(table.qrToken, 520);
  const canvas = document.createElement('canvas');
  canvas.width = 700;
  canvas.height = 940;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  // Cream card background
  ctx.fillStyle = '#FAF7F0';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Outer border
  ctx.strokeStyle = '#143D2B';
  ctx.lineWidth = 10;
  ctx.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);

  // Deep forest green header block
  ctx.fillStyle = '#143D2B';
  ctx.fillRect(20, 20, canvas.width - 40, 170);

  ctx.fillStyle = '#FAF7F0';
  ctx.textAlign = 'center';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText('SHAHUJI FOOD', canvas.width / 2, 102);

  ctx.fillStyle = '#C59B4E';
  ctx.font = '600 22px sans-serif';
  ctx.fillText('SMART QR DINING · SCAN TO ORDER', canvas.width / 2, 152);

  // Table badge
  ctx.fillStyle = '#E6F0EB';
  ctx.fillRect(140, 225, 420, 74);
  ctx.strokeStyle = '#2E7D5B';
  ctx.lineWidth = 2;
  ctx.strokeRect(140, 225, 420, 74);

  ctx.fillStyle = '#143D2B';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(`TABLE NO. ${table.tableNumber}`, canvas.width / 2, 274);

  // White QR container
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(120, 330, 460, 460);
  ctx.strokeStyle = '#D6E7DD';
  ctx.lineWidth = 3;
  ctx.strokeRect(120, 330, 460, 460);

  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Failed to load QR image'));
    img.src = qrDataUrl;
  });
  ctx.drawImage(img, 145, 355, 410, 410);

  // Footer instructions
  ctx.fillStyle = '#1F2421';
  ctx.font = '600 22px sans-serif';
  ctx.fillText('Scan with your phone camera to view menu & order', canvas.width / 2, 845);

  ctx.fillStyle = '#525B56';
  ctx.font = '16px monospace';
  ctx.fillText(`${table.label} · ID: ${table.qrToken}`, canvas.width / 2, 888);

  const link = document.createElement('a');
  link.download = `SHAHUJI-FOOD-Table-${table.tableNumber}-QR.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export async function downloadAllTablesQrPdf(tables: DiningTable[]): Promise<void> {
  if (tables.length === 0) {
    throw new Error('No tables available to export.');
  }

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const cardWidth = 88;
  const cardHeight = 122;
  const marginX = 12;
  const marginY = 16;
  const gapX = 10;
  const gapY = 14;

  for (let i = 0; i < tables.length; i++) {
    if (i > 0 && i % 4 === 0) {
      doc.addPage();
    }
    const slot = i % 4;
    const col = slot % 2;
    const row = Math.floor(slot / 2);
    const x = marginX + col * (cardWidth + gapX);
    const y = marginY + row * (cardHeight + gapY);

    const table = tables[i];
    const qrDataUrl = await generateQrDataUrl(table.qrToken, 360);

    // Cream background
    doc.setFillColor(250, 247, 240);
    doc.setDrawColor(20, 61, 43);
    doc.setLineWidth(0.9);
    doc.rect(x, y, cardWidth, cardHeight, 'FD');

    // Green header
    doc.setFillColor(20, 61, 43);
    doc.rect(x, y, cardWidth, 22, 'F');

    doc.setTextColor(250, 247, 240);
    doc.setFont('times', 'bold');
    doc.setFontSize(15);
    doc.text('SHAHUJI FOOD', x + cardWidth / 2, y + 10, { align: 'center' });

    doc.setTextColor(197, 155, 78);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text('SCAN TO VIEW MENU & ORDER', x + cardWidth / 2, y + 17, { align: 'center' });

    // Table badge
    doc.setFillColor(230, 240, 235);
    doc.setDrawColor(46, 125, 91);
    doc.setLineWidth(0.4);
    doc.roundedRect(x + 14, y + 26, cardWidth - 28, 10, 2, 2, 'FD');

    doc.setTextColor(20, 61, 43);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(`TABLE NO. ${table.tableNumber}`, x + cardWidth / 2, y + 32.8, { align: 'center' });

    // QR Code white frame
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(214, 231, 221);
    doc.rect(x + 14, y + 40, 60, 60, 'FD');
    doc.addImage(qrDataUrl, 'PNG', x + 16, y + 42, 56, 56);

    // Footer text
    doc.setTextColor(31, 36, 33);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text(table.label, x + cardWidth / 2, y + 107, { align: 'center' });

    doc.setTextColor(82, 91, 86);
    doc.setFont('courier', 'normal');
    doc.setFontSize(7);
    doc.text(`ID: ${table.qrToken}`, x + cardWidth / 2, y + 113, { align: 'center' });
    doc.text(table.active ? 'STATUS: ACTIVE' : 'STATUS: INACTIVE', x + cardWidth / 2, y + 118, { align: 'center' });
  }

  // Page footer
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setTextColor(118, 128, 122);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(
      `SHAHUJI FOOD · Printable Table QR Cards · Page ${p} of ${totalPages}`,
      pageWidth / 2,
      290,
      { align: 'center' }
    );
  }

  doc.save(`SHAHUJI-FOOD-All-Table-QR-Cards.pdf`);
}
