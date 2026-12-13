import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

function sanitizeFilePart(input: string): string {
  return (
    input
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 50) || 'Document'
  );
}

export async function downloadCertificatePdf(
  element: HTMLElement,
  studentName: string,
  courseName: string
): Promise<void> {
  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    backgroundColor: '#ffffff',
    width: 1122,
    height: 794,
    windowWidth: 1122,
    windowHeight: 794,
  });

  const imgData = canvas.toDataURL('image/png', 1.0);
  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = pdf.internal.pageSize.getWidth(); // 297mm
  const pageHeight = pdf.internal.pageSize.getHeight(); // 210mm
  pdf.addImage(imgData, 'PNG', 0, 0, pageWidth, pageHeight, undefined, 'FAST');

  const fileName = `Certificate-${sanitizeFilePart(studentName)}-${sanitizeFilePart(
    courseName
  )}.pdf`;
  pdf.save(fileName);
}
