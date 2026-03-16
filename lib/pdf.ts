import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Paths, File, Directory } from 'expo-file-system';
import { markdownToHtml } from './markdown-to-html';

function buildHtmlDocument(title: string, date: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <style>
    @page { margin: 0; }
    * { box-sizing: border-box; }
    body {
      font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
      font-size: 13px;
      line-height: 1.65;
      color: #1a1a1a;
      margin: 0;
      padding: 0;
    }
    .page-content {
      padding: 50pt 40pt 50pt 40pt;
    }
    h1 { font-size: 22px; margin-bottom: 6px; margin-top: 0; color: #111; }
    h2 { font-size: 17px; margin-top: 28px; margin-bottom: 8px; color: #333; border-bottom: 1px solid #ddd; padding-bottom: 6px; }
    h3 { font-size: 14px; margin-top: 20px; margin-bottom: 6px; color: #444; }
    p { margin: 8px 0; }
    ul { margin: 8px 0 8px 24px; padding: 0; }
    li { margin: 4px 0; }
    strong { color: #111; }
    hr { border: none; border-top: 1px solid #ddd; margin: 24px 0; }
    .header { border-bottom: 2px solid #4F46E5; padding-bottom: 12px; margin-bottom: 24px; }
    .date { color: #666; font-size: 12px; }
  </style>
</head>
<body>
  <div class="page-content">
    <div class="header">
      <h1>${escapeForHtml(title)}</h1>
      <div class="date">${escapeForHtml(date)}</div>
    </div>
    ${bodyHtml}
  </div>
</body>
</html>`;
}

function escapeForHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export async function generatePdf(
  lectureId: string,
  title: string,
  date: string,
  markdownNotes: string
): Promise<string> {
  const bodyHtml = markdownToHtml(markdownNotes);
  const fullHtml = buildHtmlDocument(title, date, bodyHtml);

  // Delete old PDF if it exists so we always get a fresh one
  const pdfDir = new Directory(Paths.document, 'pdfs');
  if (!pdfDir.exists) {
    const parentDir = new Directory(Paths.document, 'pdfs');
    parentDir.create();
  }
  const destFile = new File(pdfDir, `${lectureId}.pdf`);
  if (destFile.exists) destFile.delete();

  const { uri } = await Print.printToFileAsync({
    html: fullHtml,
    width: 612,
    height: 792,
    margins: { top: 30, right: 30, bottom: 30, left: 30 },
  });

  const srcFile = new File(uri);
  srcFile.move(destFile);

  return destFile.uri;
}

export async function sharePdf(pdfUri: string): Promise<void> {
  const isAvailable = await Sharing.isAvailableAsync();
  if (!isAvailable) {
    throw new Error('Sharing is not available on this device');
  }
  await Sharing.shareAsync(pdfUri, {
    mimeType: 'application/pdf',
    UTI: 'com.adobe.pdf',
  });
}

export function deleteLecturePdf(lectureId: string): void {
  const file = new File(Paths.document, 'pdfs', `${lectureId}.pdf`);
  if (file.exists) file.delete();
}
