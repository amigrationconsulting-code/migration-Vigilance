import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import jsQR from 'jsqr';
import { auth } from '../firebase';
import { PageContentItem } from '../types/domain';
import { extractDeterministicEntities } from '../utils/entityExtractor';

export interface ParsedFileResult {
  fileName: string;
  fileFormat: string;
  fileSize: number;
  extractedText: string;
  pages: PageContentItem[];
  qrDecodedValues: string[];
  anomalies: string[];
  inlineFile?: { mimeType: string; base64Data: string };
  ocrUsed: boolean;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || '');
      const idx = res.indexOf(',');
      resolve(idx >= 0 ? res.slice(idx + 1) : res);
    };
    reader.onerror = () => reject(new Error('Impossible de lire le fichier sélectionné.'));
    reader.readAsDataURL(file);
  });
}

export async function decodeQrFromImageFile(file: File): Promise<string[]> {
  if (!file.type.startsWith('image/')) return [];
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const maxDim = 1600;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(url);
          resolve([]);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height);
        URL.revokeObjectURL(url);
        resolve(code?.data ? [code.data] : []);
      } catch {
        URL.revokeObjectURL(url);
        resolve([]);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve([]);
    };
    img.src = url;
  });
}

function splitTextIntoPages(text: string, charsPerPage = 2400): PageContentItem[] {
  const clean = text.trim();
  if (!clean) return [];
  if (clean.includes('\f')) {
    return clean
      .split('\f')
      .map((chunk, i) => ({ pageNumber: i + 1, text: chunk.trim() }))
      .filter((p) => p.text.length > 0);
  }
  const pages: PageContentItem[] = [];
  let cursor = 0;
  let pageNum = 1;
  while (cursor < clean.length) {
    pages.push({ pageNumber: pageNum, text: clean.slice(cursor, cursor + charsPerPage).trim() });
    cursor += charsPerPage;
    pageNum += 1;
  }
  return pages;
}

export async function parseUploadedDocumentFile(
  file: File,
  runServerOcr = true
): Promise<ParsedFileResult> {
  const ext = (file.name.split('.').pop() || '').toUpperCase();
  const qrDecodedValues = await decodeQrFromImageFile(file);

  // 1. TXT / CSV / EML
  if (ext === 'TXT' || ext === 'EML' || ext === 'CSV' || file.type === 'text/plain') {
    const text = await file.text();
    const pages = splitTextIntoPages(text);
    return {
      fileName: file.name,
      fileFormat: ext || 'TXT',
      fileSize: file.size,
      extractedText: text,
      pages,
      qrDecodedValues,
      anomalies: [],
      ocrUsed: false,
    };
  }

  // 2. XLS / XLSX
  if (ext === 'XLSX' || ext === 'XLS') {
    const buffer = await file.arrayBuffer();
    const wb = XLSX.read(buffer, { type: 'array' });
    const pages: PageContentItem[] = wb.SheetNames.map((sheetName, idx) => {
      const csv = XLSX.utils.sheet_to_csv(wb.Sheets[sheetName]);
      return {
        pageNumber: idx + 1,
        text: `[Feuille ${idx + 1} : ${sheetName}]\n${csv}`.trim(),
      };
    });
    const extractedText = pages.map((p) => `--- Page ${p.pageNumber} ---\n${p.text}`).join('\n\n');
    return {
      fileName: file.name,
      fileFormat: ext,
      fileSize: file.size,
      extractedText,
      pages,
      qrDecodedValues,
      anomalies: [],
      ocrUsed: false,
    };
  }

  // 3. DOCX via mammoth
  if (ext === 'DOCX') {
    const buffer = await file.arrayBuffer();
    const res = await mammoth.extractRawText({ arrayBuffer: buffer });
    const text = res.value || '';
    const pages = splitTextIntoPages(text);
    return {
      fileName: file.name,
      fileFormat: 'DOCX',
      fileSize: file.size,
      extractedText: text,
      pages,
      qrDecodedValues,
      anomalies: [],
      ocrUsed: false,
    };
  }

  // 4. PDF / JPG / JPEG / PNG (OCR + Multi-page pagination via /api/ai/document-extract)
  if (['PDF', 'JPG', 'JPEG', 'PNG'].includes(ext)) {
    const mimeType =
      ext === 'PDF' ? 'application/pdf' : ext === 'PNG' ? 'image/png' : 'image/jpeg';
    const base64Data = file.size <= 6 * 1024 * 1024 ? await fileToBase64(file) : undefined;

    if (runServerOcr && base64Data) {
      try {
        const token = await auth.currentUser?.getIdToken();
        if (token) {
          const resp = await fetch('/api/ai/document-extract', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              base64Data,
              mimeType,
              externalAnalysisAuthorized: true,
              fileName: file.name,
            }),
          });
          const data = await resp.json();
          if (resp.ok && data.extractedText !== undefined) {
            const pages: PageContentItem[] = Array.isArray(data.pages)
              ? data.pages
              : splitTextIntoPages(data.extractedText);
            return {
              fileName: file.name,
              fileFormat: ext,
              fileSize: file.size,
              extractedText: data.extractedText,
              pages,
              qrDecodedValues,
              anomalies: Array.isArray(data.anomalies) ? data.anomalies : [],
              inlineFile: { mimeType, base64Data },
              ocrUsed: true,
            };
          }
        }
      } catch (err) {
        console.warn('OCR serveur indisponible pour ce fichier:', err);
      }
    }

    return {
      fileName: file.name,
      fileFormat: ext,
      fileSize: file.size,
      extractedText: qrDecodedValues.length ? `QR Code(s) décodé(s) : ${qrDecodedValues.join(' ; ')}` : '',
      pages: qrDecodedValues.length ? [{ pageNumber: 1, text: `QR Code(s) : ${qrDecodedValues.join(' ; ')}` }] : [],
      qrDecodedValues,
      anomalies: [],
      inlineFile: base64Data ? { mimeType, base64Data } : undefined,
      ocrUsed: false,
    };
  }

  // 5. Fallback for DOC, PPT, PPTX or other office files: extract readable UTF-8 segments if any
  const fallbackBuffer = await file.arrayBuffer();
  const decoded = new TextDecoder('utf-8', { fatal: false }).decode(fallbackBuffer);
  // Extract XML text tokens if PPTX/ZIP-XML or readable printable lines
  const xmlTextTokens = decoded.match(/<a:t[^>]*>([^<]+)<\/a:t>/g)?.map((t) => t.replace(/<[^>]+>/g, '')) || [];
  const extractedText =
    xmlTextTokens.length > 0
      ? xmlTextTokens.join(' ')
      : decoded.replace(/[^\x20-\x7E\u00C0-\u017F\n\r\t]/g, ' ').replace(/\s{3,}/g, '\n').trim().slice(0, 12000);

  const pages = splitTextIntoPages(extractedText);
  // Check deterministic entities just to confirm readability
  extractDeterministicEntities(extractedText);

  return {
    fileName: file.name,
    fileFormat: ext || 'DOC',
    fileSize: file.size,
    extractedText,
    pages,
    qrDecodedValues,
    anomalies: extractedText.length < 20 ? ['Extraction partielle depuis un format binaire ancien (.doc/.ppt) — complétez par copier-coller ou PDF si nécessaire.'] : [],
    ocrUsed: false,
  };
}
