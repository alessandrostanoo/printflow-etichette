/**
 * PrintFlow 4x6 - Thermal Label Cropper Engine (v2.2)
 * Ultra-robust, carrier-agnostic vector & raster label cropper.
 * Supports PDF (single & multi-page, encrypted/owner-protected, non-zero CropBox),
 * PNG and JPEG shipping labels with multi-strategy detection, CTM operator-list
 * tracking, WinAnsi-safe SKU overlays, and 300 DPI thermal contrast rendering.
 */

// Target dimensions in PostScript Points (72 points = 1 inch)
export const DIMENSIONS = {
  '4x6': {
    widthPt: 288,   // 4 inches * 72 pt
    heightPt: 432,  // 6 inches * 72 pt
    name: '4×6" (100×150 mm)',
    shortName: '4×6',
    aspectRatio: 432 / 288 // 1.5
  },
  'A6': {
    widthPt: 297.64, // 105 mm
    heightPt: 419.53, // 148 mm
    name: 'A6 (105×148 mm)',
    shortName: 'A6',
    aspectRatio: 419.53 / 297.64 // ~1.41
  }
};

// Courier profiles and calibrated coordinates (in 72 DPI PDF points, top-left origin)
export const COURIER_PROFILES = {
  'auto': {
    id: 'auto',
    name: 'Rilevamento Intelligente (Auto)',
    shortName: 'Auto Smart',
    category: 'auto',
    badge: 'Consigliato',
    color: '#0071e3',
    description: 'Riconosce corriere, barcode, margini e ruota automaticamente',
    autoDetect: true
  },
  'auto-margins': {
    id: 'auto-margins',
    name: 'Rimuovi Margini Bianchi',
    shortName: 'Trim Margini',
    category: 'auto',
    badge: 'Auto',
    color: '#34c759',
    description: 'Ritaglia automaticamente il contenuto eliminando lo spazio bianco',
    autoTrim: true
  },
  'poste': {
    id: 'poste',
    name: 'Poste Italiane / SDA / Crono',
    shortName: 'Poste Italiane',
    category: 'it',
    badge: 'Italia',
    color: '#005ea6',
    x: 58,
    y: 48.96,
    width: 318,
    height: 289,
    description: 'Lettere di vettura standard Poste Italiane & SDA'
  },
  'inpost-nat': {
    id: 'inpost-nat',
    name: 'InPost Nazionale (Locker / Point)',
    shortName: 'InPost Naz.',
    category: 'it',
    badge: 'Locker',
    color: '#ffc107',
    x: 2,
    y: 2.29,
    width: 293,
    height: 416,
    description: 'Etichetta InPost spedizioni nazionali'
  },
  'inpost-int': {
    id: 'inpost-int',
    name: 'InPost Internazionale',
    shortName: 'InPost Int.',
    category: 'it',
    badge: 'Cross-Border',
    color: '#ff9800',
    x: 84,
    y: 520.29,
    width: 428,
    height: 288,
    rotation: 270, // 270 deg CCW = 90 deg CW to stand horizontal label upright
    description: 'Etichette InPost internazionali (Mondial / InPost)'
  },
  'brt': {
    id: 'brt',
    name: 'BRT (Bartolini Standard)',
    shortName: 'BRT Standard',
    category: 'it',
    badge: 'Italia',
    color: '#d6001c',
    x: 44,
    y: 123.96,
    width: 265,
    height: 186,
    description: 'Layout standard Bartolini / BRT'
  },
  'brt2': {
    id: 'brt2',
    name: 'BRT 2 (Nuovo Layout Vinted)',
    shortName: 'BRT 2',
    category: 'it',
    badge: 'Nuovo',
    color: '#1a936f',
    x: 54.89,
    y: 131.46,
    width: 273,
    height: 192,
    description: 'Nuovo formato etichetta BRT Bartolini'
  },
  'ups': {
    id: 'ups',
    name: 'UPS Standard / Express',
    shortName: 'UPS',
    category: 'intl',
    badge: 'Express',
    color: '#351c15',
    x: 18,
    y: 14.63,
    width: 298,
    height: 423,
    description: 'Etichetta standard UPS'
  },
  'dhl': {
    id: 'dhl',
    name: 'DHL Express & Paket',
    shortName: 'DHL',
    category: 'intl',
    badge: 'Global',
    color: '#d40511',
    smartMatch: ['dhl', 'paket'],
    x: 30,
    y: 40,
    width: 320,
    height: 440,
    description: 'Etichette DHL Express e DHL Parcel'
  },
  'gls': {
    id: 'gls',
    name: 'GLS Italy / Parcel',
    shortName: 'GLS',
    category: 'it',
    badge: 'Express',
    color: '#002060',
    smartMatch: ['gls'],
    x: 20,
    y: 30,
    width: 310,
    height: 430,
    description: 'Etichette GLS'
  },
  'mondial-relay': {
    id: 'mondial-relay',
    name: 'Mondial Relay / Punto Pack',
    shortName: 'Mondial Relay',
    category: 'intl',
    badge: 'Punto Pack',
    color: '#be1622',
    smartMatch: ['mondial relay', 'mondialrelay', 'punto pack'],
    x: 15,
    y: 25,
    width: 300,
    height: 420,
    description: 'Spedizioni Mondial Relay Vinted e Leboncoin'
  },
  'evri': {
    id: 'evri',
    name: 'Evri / Hermes',
    shortName: 'Evri',
    category: 'intl',
    badge: 'UK/EU',
    color: '#00a3e0',
    smartMatch: ['evri', 'hermes'],
    x: 20,
    y: 20,
    width: 290,
    height: 420,
    description: 'Etichette Evri / Hermes'
  },
  'dpd': {
    id: 'dpd',
    name: 'DPD / SEUR / Chronopost',
    shortName: 'DPD / SEUR',
    category: 'intl',
    badge: 'EU',
    color: '#dc0032',
    smartMatch: ['dpd', 'seur', 'chronopost'],
    x: 25,
    y: 35,
    width: 300,
    height: 425,
    description: 'Gruppo DPD / Chronopost / SEUR'
  },
  'etichetta': {
    id: 'etichetta',
    name: 'Etichetta Digitale / QR Locker',
    shortName: 'Etichetta QR',
    category: 'digital',
    badge: 'Digitale',
    color: '#0284c7',
    x: 22,
    y: 20.96,
    width: 551,
    height: 300,
    description: 'Codici QR e ricevute per consegna Locker o Punto Ritiro'
  },
  'custom': {
    id: 'custom',
    name: 'Coordinate Manuali',
    shortName: 'Manuale',
    category: 'custom',
    badge: 'Custom',
    color: '#8e8e93',
    description: 'Regola manualmente i margini al punto'
  }
};

// Map common non-WinAnsi Unicode characters to safe WinAnsi equivalents
const WINANSI_REPLACEMENTS = {
  'ł': 'l', 'Ł': 'L', 'ą': 'a', 'Ą': 'A', 'ć': 'c', 'Ć': 'C',
  'ę': 'e', 'Ę': 'E', 'ń': 'n', 'Ń': 'N', 'ś': 's', 'Ś': 'S',
  'ź': 'z', 'Ź': 'Z', 'ż': 'z', 'Ż': 'Z', 'č': 'c', 'Č': 'C',
  'ď': 'd', 'Ď': 'D', 'ě': 'e', 'Ě': 'E', 'ň': 'n', 'Ň': 'N',
  'ř': 'r', 'Ř': 'R', 'ť': 't', 'Ť': 'T', 'ů': 'u', 'Ů': 'U',
  'ă': 'a', 'Ă': 'A', 'ș': 's', 'Ș': 'S', 'ț': 't', 'Ț': 'T',
  'ő': 'o', 'Ő': 'O', 'ű': 'u', 'Ű': 'U', 'ğ': 'g', 'Ğ': 'G',
  'ı': 'i', 'İ': 'I', 'ş': 's', 'Ş': 'S',
  '’': "'", '‘': "'", '“': '"', '”': '"', '–': '-', '—': '-',
  '…': '...', '×': 'x', '\u00A0': ' '
};

/**
 * Sanitizes arbitrary Unicode text so pdf-lib StandardFonts (WinAnsi / Windows-1252)
 * never throw encoding errors on emojis or extended glyphs.
 */
export function sanitizeWinAnsi(input) {
  if (!input) return '';
  let out = '';
  for (const ch of String(input)) {
    if (WINANSI_REPLACEMENTS[ch]) {
      out += WINANSI_REPLACEMENTS[ch];
      continue;
    }
    const code = ch.charCodeAt(0);
    // Standard printable ASCII + Latin-1 supplement (supported by WinAnsi) + Euro sign
    if ((code >= 0x20 && code <= 0x7E) || (code >= 0xA0 && code <= 0xFF) || code === 0x20AC) {
      out += ch;
    }
  }
  return out.replace(/\s+/g, ' ').trim();
}

/**
 * Detects file format from magic bytes ('pdf' | 'png' | 'jpeg' | 'unknown')
 */
export function detectBinaryFormat(bytes) {
  if (!bytes || bytes.length < 4) return 'unknown';
  // Look for %PDF within first 1024 bytes (some PDFs have leading BOM/whitespace)
  const headerLen = Math.min(bytes.length - 3, 1024);
  for (let i = 0; i < headerLen; i++) {
    if (bytes[i] === 0x25 && bytes[i + 1] === 0x50 && bytes[i + 2] === 0x44 && bytes[i + 3] === 0x46) {
      return 'pdf';
    }
  }
  // PNG: 89 50 4E 47
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47) {
    return 'png';
  }
  // JPEG: FF D8 FF
  if (bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF) {
    return 'jpeg';
  }
  return 'unknown';
}

/**
 * Wraps PNG/JPEG/raster image bytes into a valid 1-page PDF document via pdf-lib
 * so the full thermal cropping/printing pipeline supports both PDF and images.
 */
export async function ensurePdfBytes(inputData, mimeType = '') {
  const uint8 = inputData instanceof Uint8Array ? inputData : new Uint8Array(inputData);
  const fmt = detectBinaryFormat(uint8);
  if (fmt === 'pdf') return uint8;

  const PDFLib = window.PDFLib;
  if (!PDFLib) throw new Error('Libreria PDF-Lib non trovata.');

  let pngOrJpgBytes = uint8;
  let embedMode = fmt; // 'png' | 'jpeg' | 'unknown'

  // If browser-supported image other than PNG/JPEG (e.g. WebP, GIF, BMP), convert via Canvas to PNG
  if (embedMode === 'unknown') {
    if (mimeType && mimeType.startsWith('image/') && typeof document !== 'undefined') {
      pngOrJpgBytes = await convertRasterToPngBytes(uint8, mimeType);
      embedMode = 'png';
    } else {
      throw new Error('Formato file non valido. Seleziona un file PDF, PNG o JPEG.');
    }
  }

  const { PDFDocument } = PDFLib;
  const doc = await PDFDocument.create();
  const embeddedImg = embedMode === 'png'
    ? await doc.embedPng(pngOrJpgBytes)
    : await doc.embedJpg(pngOrJpgBytes);

  // Convert pixel dimensions to PDF points (~200 DPI baseline, clamped to sane range)
  const scaleFactor = 72 / 150;
  const pageW = Math.max(100, embeddedImg.width * scaleFactor);
  const pageH = Math.max(100, embeddedImg.height * scaleFactor);

  const page = doc.addPage();
  page.setSize(pageW, pageH);
  page.drawImage(embeddedImg, {
    x: 0,
    y: 0,
    width: pageW,
    height: pageH
  });

  return await doc.save();
}

async function convertRasterToPngBytes(bytes, mimeType) {
  const blob = new Blob([bytes], { type: mimeType });
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Impossibile decodificare l\'immagine.'));
      el.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0);
    const pngBlob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    return new Uint8Array(await pngBlob.arrayBuffer());
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Multiplies two 2D affine PDF transform matrices [a, b, c, d, e, f].
 * Computes m1 * m2 (applying m2 first, then m1).
 */
function multiplyMatrix(m1, m2) {
  return [
    m1[0] * m2[0] + m1[2] * m2[1],
    m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3],
    m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
    m1[1] * m2[4] + m1[3] * m2[5] + m1[5]
  ];
}

function applyMatrixToPoint(m, x, y) {
  return {
    x: m[0] * x + m[2] * y + m[4],
    y: m[1] * x + m[3] * y + m[5]
  };
}

/**
 * Safely destroys a PDF.js document without throwing.
 */
async function safeDestroyPdfDoc(pdfDoc) {
  if (pdfDoc && typeof pdfDoc.destroy === 'function') {
    try {
      await pdfDoc.destroy();
    } catch (_) {}
  }
}

export class ThermalCropperEngine {
  constructor(options = {}) {
    this.targetFormat = DIMENSIONS[options.targetFormat] ? options.targetFormat : '4x6';
    this.contrastBoost = options.contrastBoost !== false;
    this.overlaySku = options.overlaySku || false;
  }

  getTargetDimensions() {
    return DIMENSIONS[this.targetFormat] || DIMENSIONS['4x6'];
  }

  setFormat(format) {
    if (DIMENSIONS[format]) {
      this.targetFormat = format;
    }
  }

  /**
   * Returns total page count of a PDF (or 1 for images) safely destroying worker resources.
   */
  async getPageCount(data, mimeType = '') {
    const pdfBytes = await ensurePdfBytes(data, mimeType);
    const pdfJs = window.pdfjsLib;
    if (!pdfJs) throw new Error('Libreria PDF.js non trovata.');

    const loadingTask = pdfJs.getDocument({ data: pdfBytes.slice(0) });
    const pdfDoc = await loadingTask.promise;
    try {
      return pdfDoc.numPages;
    } finally {
      await safeDestroyPdfDoc(pdfDoc);
    }
  }

  /**
   * Process a single page of a PDF/Image document.
   * @param {Uint8Array|ArrayBuffer} inputData
   * @param {Object} options { courierId, pageIndex, customCrop, customOffset, manualRotation, skuText, buyerText, mimeType }
   * Note: manualRotation is in CLOCKWISE degrees (0, 90, 180, 270) as shown in the UI.
   */
  async processPdf(inputData, options = {}) {
    const uint8 = await ensurePdfBytes(inputData, options.mimeType || '');
    const pdfJs = window.pdfjsLib;
    if (!pdfJs) throw new Error('Libreria PDF.js non trovata.');

    const loadingTask = pdfJs.getDocument({ data: uint8.slice(0) });
    const pdfDoc = await loadingTask.promise;

    try {
      return await this._processSingleLoadedPage(uint8, pdfDoc, null, options);
    } finally {
      await safeDestroyPdfDoc(pdfDoc);
    }
  }

  /**
   * Process all pages in a PDF document and return a combined multi-page vector PDF
   * and an array of high-res preview data URLs. Loads PDF.js and pdf-lib once.
   */
  async processAllPages(inputData, options = {}) {
    const uint8 = await ensurePdfBytes(inputData, options.mimeType || '');
    const pdfJs = window.pdfjsLib;
    if (!pdfJs) throw new Error('Libreria PDF.js non trovata.');

    const { PDFDocument } = window.PDFLib;
    const loadingTask = pdfJs.getDocument({ data: uint8.slice(0) });
    const pdfDoc = await loadingTask.promise;
    const srcDoc = await PDFDocument.load(uint8, { ignoreEncryption: true });

    try {
      const numPages = pdfDoc.numPages;
      const mergedDoc = await PDFDocument.create();
      const previews = [];
      let detectedMainCarrier = null;

      for (let p = 1; p <= numPages; p++) {
        const singleRes = await this._processSingleLoadedPage(uint8, pdfDoc, srcDoc, {
          ...options,
          pageIndex: p
        });
        if (!detectedMainCarrier && singleRes.carrier) {
          detectedMainCarrier = singleRes.carrier;
        }
        previews.push(singleRes.previewDataUrl);

        const singleDoc = await PDFDocument.load(singleRes.croppedPdfBytes, { ignoreEncryption: true });
        const [copiedPage] = await mergedDoc.copyPages(singleDoc, [0]);
        mergedDoc.addPage(copiedPage);
      }

      const multiPagePdfBytes = await mergedDoc.save();

      return {
        success: true,
        totalPages: numPages,
        carrier: detectedMainCarrier || 'Documento Multipagina',
        multiPagePdfBytes,
        previewDataUrls: previews
      };
    } finally {
      await safeDestroyPdfDoc(pdfDoc);
    }
  }

  /**
   * Internal single-page pipeline using already-loaded pdfDoc (and optional cached pdf-lib srcDoc).
   */
  async _processSingleLoadedPage(uint8, pdfDoc, cachedSrcDoc, options = {}) {
    const courierId = options.courierId || 'auto';
    const numPages = pdfDoc.numPages;
    const requestedPage = Number.isFinite(options.pageIndex) ? options.pageIndex : 1;
    const safePageIndex = Math.max(1, Math.min(requestedPage, numPages));
    const page = await pdfDoc.getPage(safePageIndex);

    // Use rotation: 0 so viewport coordinates align directly with unrotated page content stream
    const viewport = page.getViewport({ scale: 1.0, rotation: 0 });
    const pageWidth = viewport.width;
    const pageHeight = viewport.height;

    // page.view is [viewX0, viewY0, viewX1, viewY1] in raw PDF user-space coordinates
    const viewBox = Array.isArray(page.view) && page.view.length === 4
      ? page.view
      : [0, 0, pageWidth, pageHeight];

    const intrinsicCwAngle = typeof page.rotate === 'number' ? ((page.rotate % 360) + 360) % 360 : 0;

    // 2. Identify Carrier & Text content
    const textContent = await page.getTextContent();
    const allText = (textContent && textContent.items)
      ? textContent.items.map(item => item.str).join(' ')
      : '';
    const detectedCarrier = this.detectCarrierFromText(allText);

    // 3. Determine crop bounding box & base CCW rotation
    let cropBox;
    const profile = COURIER_PROFILES[courierId] || COURIER_PROFILES['auto'];

    if (courierId === 'custom' && options.customCrop) {
      cropBox = {
        x: Number.isFinite(options.customCrop.x) ? options.customCrop.x : 0,
        y: Number.isFinite(options.customCrop.y) ? options.customCrop.y : 0,
        width: Number.isFinite(options.customCrop.width) ? options.customCrop.width : pageWidth,
        height: Number.isFinite(options.customCrop.height) ? options.customCrop.height : pageHeight,
        rotation: Number.isFinite(options.rotation) ? options.rotation : 0
      };
    } else if (courierId === 'auto-margins') {
      cropBox = await this.detectWhitespaceTrim(page, pageWidth, pageHeight, intrinsicCwAngle);
    } else if (profile.autoDetect) {
      cropBox = await this.detectSmartBoundingBox(page, textContent, pageWidth, pageHeight, viewBox, intrinsicCwAngle);
    } else if (profile.x !== undefined) {
      cropBox = {
        x: profile.x,
        y: profile.y,
        width: profile.width,
        height: profile.height,
        rotation: profile.rotation || 0
      };
    } else {
      cropBox = await this.detectSmartBoundingBox(page, textContent, pageWidth, pageHeight, viewBox, intrinsicCwAngle);
    }

    // Apply custom offset adjustments (from fine-tuning sliders in workspace)
    if (options.customOffset) {
      const padL = Number.isFinite(options.customOffset.padL) ? options.customOffset.padL : 0;
      const padT = Number.isFinite(options.customOffset.padT) ? options.customOffset.padT : 0;
      const padW = Number.isFinite(options.customOffset.padW) ? options.customOffset.padW : 0;
      const padH = Number.isFinite(options.customOffset.padH) ? options.customOffset.padH : 0;
      cropBox.x += padL;
      cropBox.y += padT;
      cropBox.width += padW;
      cropBox.height += padH;
    }

    // Strict validation & clamping so scale can never be NaN, negative or Infinity
    cropBox.x = Number.isFinite(cropBox.x) ? Math.max(0, Math.min(pageWidth - 20, cropBox.x)) : 0;
    cropBox.y = Number.isFinite(cropBox.y) ? Math.max(0, Math.min(pageHeight - 20, cropBox.y)) : 0;
    cropBox.width = Number.isFinite(cropBox.width)
      ? Math.max(20, Math.min(pageWidth - cropBox.x, cropBox.width))
      : Math.max(20, pageWidth - cropBox.x);
    cropBox.height = Number.isFinite(cropBox.height)
      ? Math.max(20, Math.min(pageHeight - cropBox.y, cropBox.height))
      : Math.max(20, pageHeight - cropBox.y);

    // Apply manual rotation override (UI manualRotation is CLOCKWISE; pdf-lib rotate is CCW!)
    let finalRotationCcw = Number.isFinite(cropBox.rotation) ? cropBox.rotation : 0;
    if (typeof options.manualRotation === 'number' && Number.isFinite(options.manualRotation)) {
      finalRotationCcw = finalRotationCcw - options.manualRotation;
    }
    cropBox.rotation = ((Math.round(finalRotationCcw / 90) * 90) % 360 + 360) % 360;

    // 4. Generate Clean Thermal Vector PDF (with raster fallback for encrypted/empty-content PDFs)
    const croppedPdfBytes = await this.generateCleanPdf(uint8, {
      ...cropBox,
      pageIndex: safePageIndex - 1, // 0-based for pdf-lib
      pageWidth,
      pageHeight,
      viewBox,
      skuText: options.skuText,
      buyerText: options.buyerText
    }, cachedSrcDoc, page);

    // 5. Generate high-res 300 DPI preview image
    const previewDataUrl = await this.renderPreviewImage(croppedPdfBytes);

    return {
      success: true,
      totalPages: numPages,
      currentPage: safePageIndex,
      carrier: detectedCarrier || profile.name,
      profileUsed: profile,
      cropBox,
      croppedPdfBytes,
      previewDataUrl,
      pageWidth,
      pageHeight
    };
  }

  /**
   * Identifies courier from extracted text using precise boundary-aware patterns
   */
  detectCarrierFromText(text) {
    if (!text) return null;
    const lower = text.toLowerCase();

    if (
      lower.includes('poste italiane') ||
      lower.includes('poste.it') ||
      lower.includes('crono express') ||
      lower.includes('crono reverse') ||
      lower.includes('sda express') ||
      /\bsda\b/.test(lower)
    ) {
      return 'Poste Italiane';
    }
    if (lower.includes('bartolini') || /\bbrt\b/.test(lower)) {
      if (lower.includes('dpdgroup') || lower.includes('fermo point') || lower.includes('fermopoint')) {
        return 'BRT 2';
      }
      return 'BRT Bartolini';
    }
    if (lower.includes('inpost') || lower.includes('paczkomat')) {
      if (
        lower.includes('mondial relay') ||
        lower.includes('mondialrelay') ||
        lower.includes('international') ||
        lower.includes('punto pack') ||
        lower.includes('point relais')
      ) {
        return 'InPost Internazionale';
      }
      return 'InPost Nazionale';
    }
    if (lower.includes('mondial relay') || lower.includes('mondialrelay') || lower.includes('punto pack')) {
      return 'Mondial Relay';
    }
    if (lower.includes('united parcel service') || /\bups\b/.test(lower)) return 'UPS';
    if (lower.includes('deutsche post') || /\bdhl\b/.test(lower)) return 'DHL';
    if (/\bgls\b/.test(lower)) return 'GLS';
    if (lower.includes('colissimo') || lower.includes('la poste') || lower.includes('laposte')) return 'Colissimo';
    if (lower.includes('chronopost') || lower.includes('shop2shop')) return 'Chronopost';
    if (/\bevri\b/.test(lower) || /\bhermes\b/.test(lower)) return 'Evri';
    if (/\bdpd\b/.test(lower)) return 'DPD';
    if (lower.includes('correos express') || lower.includes('correosexpress')) return 'Correos Express';
    if (/\bcorreos\b/.test(lower)) return 'Correos';
    if (/\bseur\b/.test(lower)) return 'SEUR';
    if (lower.includes('fedex')) return 'FedEx';
    if (lower.includes('royal mail')) return 'Royal Mail';
    if (lower.includes('yodel')) return 'Yodel';
    if (lower.includes('vinted')) return 'Vinted Shipping';
    if (lower.includes('wallapop')) return 'Wallapop Envío';
    if (lower.includes('leboncoin')) return 'Leboncoin';
    return null;
  }

  /**
   * Multi-Strategy Smart Bounding Box Detection
   */
  async detectSmartBoundingBox(page, textContent, pageWidth, pageHeight, viewBox, intrinsicCwAngle = 0) {
    const [viewX0, viewY0, viewX1, viewY1] = viewBox || [0, 0, pageWidth, pageHeight];

    // Strategy 1: Full CTM stack operator-list inspection for embedded 4x6 / A6 raster images
    try {
      const ops = await page.getOperatorList();
      const OPS = window.pdfjsLib.OPS;
      const ctmStack = [];
      let ctm = [1, 0, 0, 1, 0, 0];
      let bestCandidate = null;
      let bestArea = 0;

      for (let i = 0; i < ops.fnArray.length; i++) {
        const fn = ops.fnArray[i];
        if (fn === OPS.save) {
          ctmStack.push(ctm.slice());
        } else if (fn === OPS.restore) {
          if (ctmStack.length > 0) ctm = ctmStack.pop();
        } else if (fn === OPS.transform) {
          const args = ops.argsArray[i];
          if (Array.isArray(args) && args.length === 6) {
            ctm = multiplyMatrix(ctm, args);
          }
        } else if (fn === OPS.paintImageXObject || fn === OPS.paintInlineImageXObject) {
          // Project unit square [0,0]..[1,1] through the current affine CTM
          const p0 = applyMatrixToPoint(ctm, 0, 0);
          const p1 = applyMatrixToPoint(ctm, 1, 0);
          const p2 = applyMatrixToPoint(ctm, 0, 1);
          const p3 = applyMatrixToPoint(ctm, 1, 1);

          const minX = Math.min(p0.x, p1.x, p2.x, p3.x);
          const maxX = Math.max(p0.x, p1.x, p2.x, p3.x);
          const minY = Math.min(p0.y, p1.y, p2.y, p3.y);
          const maxY = Math.max(p0.y, p1.y, p2.y, p3.y);

          // Clip against visible viewBox
          const cMinX = Math.max(viewX0, minX);
          const cMaxX = Math.min(viewX1, maxX);
          const cMinY = Math.max(viewY0, minY);
          const cMaxY = Math.min(viewY1, maxY);

          const boxW = cMaxX - cMinX;
          const boxH = cMaxY - cMinY;

          if (boxW >= 180 && boxH >= 180) {
            const ratio = Math.max(boxW, boxH) / Math.min(boxW, boxH);
            const area = boxW * boxH;
            // Standard 4x6 / A6 label aspect ratio range (~1.25 to 1.75)
            if (ratio >= 1.25 && ratio <= 1.75 && area > bestArea) {
              bestArea = area;
              let rotation = 0;
              if (boxW > boxH * 1.15) {
                rotation = 270; // 90 deg CW to orient landscape label upright
              } else if (intrinsicCwAngle !== 0) {
                rotation = (360 - intrinsicCwAngle) % 360;
              }
              bestCandidate = {
                x: Math.max(0, cMinX - viewX0),
                y: Math.max(0, viewY1 - cMaxY),
                width: boxW,
                height: boxH,
                rotation
              };
            }
          }
        }
      }

      if (bestCandidate) {
        return bestCandidate;
      }
    } catch (e) {
      console.warn('[Cropper] Image operator check skipped:', e);
    }

    // Strategy 2: Text Item Analysis with accurate item.width projection and multilingual instruction filtering
    if (textContent && textContent.items && textContent.items.length > 0) {
      const validItems = [];
      let rotatedCwCount = 0;
      let rotatedCcwCount = 0;
      let uprightCount = 0;

      const getItemBbox = (item) => {
        const [a, b, c, d, e, f] = item.transform;
        const fontSizeX = Math.hypot(a, b);
        const fontSizeY = Math.hypot(c, d);

        // Actual text advance vector using item.width along baseline direction (a, b)
        const strWidth = (typeof item.width === 'number' && item.width > 0)
          ? item.width
          : (fontSizeX || 8);

        let dx, dy;
        if (fontSizeX > 0.001) {
          dx = (a / fontSizeX) * strWidth;
          dy = (b / fontSizeX) * strWidth;
        } else {
          dx = strWidth;
          dy = 0;
        }

        // Ascender vector perpendicular to baseline
        let hx = c;
        let hy = d;
        if (fontSizeY < 0.001) {
          const h = (typeof item.height === 'number' && item.height > 0) ? item.height : (fontSizeX || 10);
          hx = 0;
          hy = h;
        }

        const corners = [
          { x: e, y: f },
          { x: e + dx, y: f + dy },
          { x: e + hx, y: f + hy },
          { x: e + dx + hx, y: f + dy + hy }
        ];
        const xs = corners.map(p => p.x);
        const ys = corners.map(p => p.y);
        return {
          x0: Math.min(...xs),
          x1: Math.max(...xs),
          y0: Math.min(...ys),
          y1: Math.max(...ys)
        };
      };

      for (const item of textContent.items) {
        const str = (item.str || '').trim().toLowerCase();
        if (!str) continue;

        // Multilingual exclusion of seller instructions, cut lines, receipts, notices
        const isInstruction =
          // IT
          str.includes('istruzioni per il venditore') ||
          str.includes('ritagliare lungo la linea') ||
          str.includes('consegna il pacco') ||
          str.includes('ricevuta mittente') ||
          str.includes('piegare qui') ||
          // EN
          str.includes('seller instructions') ||
          str.includes('cut here') ||
          str.includes('fold here') ||
          str.includes('do not cut') ||
          str.includes('seller copy') ||
          str.includes('sender receipt') ||
          str.includes('parcel will be lost') ||
          str.includes("won't be paid") ||
          // FR
          str.includes('instructions pour le vendeur') ||
          str.includes('instructions vendeur') ||
          str.includes('découpez selon les pointillés') ||
          str.includes('bordereau à découper') ||
          str.includes('preuve de dépôt') ||
          str.includes('volet à coller') ||
          str.includes('volet à conserver') ||
          str.includes('feuillet d’émargement') ||
          str.includes("feuillet d'émargement") ||
          str.includes('conserver ce feuillet') ||
          // ES
          str.includes('instrucciones para el vendedor') ||
          str.includes('cortar por la línea') ||
          str.includes('resguardo para el remitente') ||
          // DE
          str.includes('anweisungen für verkäufer') ||
          str.includes('hier abschneiden') ||
          str.includes('einlieferungsbeleg') ||
          str.includes('absenderbeleg') ||
          // PL
          str.includes('instrukcja dla sprzedającego') ||
          str.includes('wytnij wzdłuż linii') ||
          str.includes('potwierdzenie nadania');

        if (isInstruction) continue;

        // Count text orientation ONLY on valid label items (after filtering instructions)
        const [a, b] = item.transform;
        if (Math.abs(b) > Math.abs(a)) {
          if (b < 0) rotatedCwCount++;
          else rotatedCcwCount++;
        } else {
          uprightCount++;
        }

        validItems.push(getItemBbox(item));
      }

      if (validItems.length > 5) {
        const minX = Math.max(viewX0, Math.min(...validItems.map(i => i.x0)));
        const maxX = Math.min(viewX1, Math.max(...validItems.map(i => i.x1)));
        const minY = Math.max(viewY0, Math.min(...validItems.map(i => i.y0)));
        const maxY = Math.min(viewY1, Math.max(...validItems.map(i => i.y1)));

        const rawW = maxX - minX;
        const rawH = maxY - minY;

        if (rawW > 40 && rawH > 40) {
          let rotation = 0;
          if (rotatedCwCount > uprightCount && rotatedCwCount > rotatedCcwCount) {
            rotation = 90; // Text is 90° CW -> rotate 90° CCW to stand upright
          } else if (rotatedCcwCount > uprightCount && rotatedCcwCount > rotatedCwCount) {
            rotation = 270; // Text is 90° CCW -> rotate 90° CW (270° CCW) to stand upright
          } else if (rawW > rawH * 1.25 && rawW >= 300) {
            rotation = 270;
          }

          const padX = 8;
          let padBottom = 14;
          const padTop = 10;

          // If barcode below text is pure vector/image, expand bottom safely within page bounds
          if (rotation === 0 && rawH < rawW * 1.20 && pageHeight >= 450) {
            const expectedH = Math.min(pageHeight - 20, rawW * 1.45);
            if (expectedH > rawH) {
              padBottom = Math.max(padBottom, expectedH - rawH);
            }
          }

          const left = Math.max(0, (minX - viewX0) - padX);
          const right = Math.min(pageWidth, (maxX - viewX0) + padX);
          const top = Math.max(0, (viewY1 - maxY) - padTop);
          const bottom = Math.min(pageHeight, (viewY1 - minY) + padBottom);

          return {
            x: left,
            y: top,
            width: Math.max(20, right - left),
            height: Math.max(20, bottom - top),
            rotation
          };
        }
      }
    }

    // Strategy 3: Visual Ink-density / Whitespace analysis fallback
    return await this.detectWhitespaceTrim(page, pageWidth, pageHeight, intrinsicCwAngle);
  }

  /**
   * Scans rendered page pixels to trim off outer whitespace safely (handling transparent backgrounds)
   */
  async detectWhitespaceTrim(page, pageWidth, pageHeight, intrinsicCwAngle = 0) {
    const scale = 1.5;
    const viewport = page.getViewport({ scale, rotation: 0 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const ctx = canvas.getContext('2d');

    // Fill white background first so transparent PDF areas aren't misread as black (0,0,0,0)
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: ctx, viewport }).promise;

    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imgData.data;

    let minX = canvas.width;
    let minY = canvas.height;
    let maxX = 0;
    let maxY = 0;
    const threshold = 238;

    for (let y = 0; y < canvas.height; y++) {
      for (let x = 0; x < canvas.width; x++) {
        const idx = (y * canvas.width + x) * 4;
        const a = data[idx + 3];
        if (a < 20) continue;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];

        if (r < threshold || g < threshold || b < threshold) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    // Fallback if page is blank
    if (minX >= maxX || minY >= maxY) {
      const target = this.getTargetDimensions();
      return {
        x: Math.min(30, Math.max(0, pageWidth - 40)),
        y: Math.min(30, Math.max(0, pageHeight - 40)),
        width: Math.max(20, Math.min(pageWidth - 60, target.widthPt)),
        height: Math.max(20, Math.min(pageHeight - 60, target.heightPt)),
        rotation: intrinsicCwAngle !== 0 ? (360 - intrinsicCwAngle) % 360 : 0
      };
    }

    // Add 10pt safety margins
    const marginPx = 10 * scale;
    minX = Math.max(0, minX - marginPx);
    minY = Math.max(0, minY - marginPx);
    maxX = Math.min(canvas.width, maxX + marginPx);
    maxY = Math.min(canvas.height, maxY + marginPx);

    const detectedW = (maxX - minX) / scale;
    const detectedH = (maxY - minY) / scale;

    let rotation = 0;
    if (detectedW > detectedH * 1.25 && detectedW >= 250) {
      rotation = 270;
    } else if (intrinsicCwAngle !== 0) {
      rotation = (360 - intrinsicCwAngle) % 360;
    }

    return {
      x: minX / scale,
      y: minY / scale,
      width: detectedW,
      height: detectedH,
      rotation
    };
  }

  /**
   * Generates a clean vector PDF via pdf-lib perfectly cropped to 4x6" or A6.
   * Uses embedPage boundingBox for exact MediaBox/CropBox alignment and falls back
   * to high-res 300 DPI PDF.js rasterization if the input PDF is encrypted or has empty Contents.
   */
  async generateCleanPdf(pdfBytes, crop, cachedSrcDoc = null, pdfJsPage = null) {
    const {
      PDFDocument, rgb, degrees,
      pushGraphicsState, popGraphicsState, clip, endPath, rectangle,
      StandardFonts
    } = window.PDFLib;

    const srcDoc = cachedSrcDoc || await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
    const outDoc = await PDFDocument.create();

    const target = this.getTargetDimensions();
    const targetW = target.widthPt;
    const targetH = target.heightPt;

    const outPage = outDoc.addPage();
    outPage.setSize(targetW, targetH);

    // Prepare WinAnsi-safe SKU/Buyer overlay string BEFORE computing layout so we reserve bottom space cleanly
    const safeBuyer = sanitizeWinAnsi(crop.buyerText);
    const safeSku = sanitizeWinAnsi(crop.skuText);
    const textParts = [];
    if (safeBuyer) textParts.push(`DEST: ${safeBuyer}`);
    if (safeSku) textParts.push(`SKU: ${safeSku}`);
    const overlayText = textParts.join('  |  ');
    const bottomReserve = overlayText ? 22 : 0;

    // Safety edge margin (4pt)
    const margin = 4;
    const availW = targetW - margin * 2;
    const availH = targetH - margin * 2 - bottomReserve;

    const rotation = ((crop.rotation || 0) % 360 + 360) % 360;
    const effCropW = (rotation === 90 || rotation === 270) ? crop.height : crop.width;
    const effCropH = (rotation === 90 || rotation === 270) ? crop.width : crop.height;

    const scale = Math.min(availW / Math.max(1, effCropW), availH / Math.max(1, effCropH));
    const labelW = effCropW * scale;
    const labelH = effCropH * scale;

    const labelX = (targetW - labelW) / 2;
    const labelY = bottomReserve + ((targetH - bottomReserve) - labelH) / 2;

    const pageIndex = crop.pageIndex || 0;
    const srcPages = srcDoc.getPages();
    const srcPage = srcPages[Math.min(pageIndex, srcPages.length - 1)];

    // Convert top-down viewport crop coordinates to raw PDF user-space BBox [left, bottom, right, top]
    const [viewX0, , , viewY1] = Array.isArray(crop.viewBox) && crop.viewBox.length === 4
      ? crop.viewBox
      : [0, 0, crop.pageWidth, crop.pageHeight];

    const bboxLeft = viewX0 + crop.x;
    const bboxRight = bboxLeft + crop.width;
    const bboxTop = viewY1 - crop.y;
    const bboxBottom = bboxTop - crop.height;

    // Try lossless vector embedding first (skip if encrypted or page has no Contents stream,
    // since pdf-lib throws lazily inside outDoc.save() on pages with missing Contents)
    let vectorSuccess = false;
    const hasContents = Boolean(
      srcPage &&
      srcPage.node &&
      typeof srcPage.node.Contents === 'function' &&
      srcPage.node.Contents()
    );

    if (!srcDoc.isEncrypted && srcPage && hasContents) {
      try {
        const embeddedPage = await outDoc.embedPage(srcPage, {
          left: bboxLeft,
          bottom: bboxBottom,
          right: bboxRight,
          top: bboxTop
        });
        // Trigger eager validation/embedding so any stream error is caught before outDoc.save()
        if (typeof embeddedPage.embed === 'function') {
          await embeddedPage.embed();
        }

        // Because embedPage sets /Matrix [1 0 0 1 -bboxLeft -bboxBottom],
        // the cropped area in embeddedPage local space is strictly [0..crop.width] x [0..crop.height]
        let drawX, drawY, rotateObj;
        if (rotation === 270) {
          drawX = labelX;
          drawY = labelY + labelH;
          rotateObj = degrees(270);
        } else if (rotation === 90) {
          drawX = labelX + labelW;
          drawY = labelY;
          rotateObj = degrees(90);
        } else if (rotation === 180) {
          drawX = labelX + labelW;
          drawY = labelY + labelH;
          rotateObj = degrees(180);
        } else {
          drawX = labelX;
          drawY = labelY;
          rotateObj = undefined;
        }

        if (pushGraphicsState && rectangle && clip && endPath) {
          outPage.pushOperators(
            pushGraphicsState(),
            rectangle(labelX, labelY, labelW, labelH),
            clip(),
            endPath()
          );
        }

        const drawOptions = {
          x: drawX,
          y: drawY,
          xScale: scale,
          yScale: scale
        };
        if (rotateObj) drawOptions.rotate = rotateObj;

        outPage.drawPage(embeddedPage, drawOptions);

        if (popGraphicsState) {
          outPage.pushOperators(popGraphicsState());
        }

        vectorSuccess = true;
      } catch (embedErr) {
        console.warn('[Cropper] Vector embed fallback to 300 DPI raster:', embedErr.message);
      }
    }

    // High-resolution 300 DPI raster fallback (handles encrypted carrier PDFs & pages with missing Contents)
    if (!vectorSuccess && pdfJsPage && typeof document !== 'undefined') {
      await this._drawRasterFallbackPage(outDoc, outPage, pdfJsPage, crop, {
        labelX, labelY, labelW, labelH, rotation
      });
    }

    // White border masks for crisp thermal edges
    const topMaskY = labelY + labelH;
    if (topMaskY < targetH) {
      outPage.drawRectangle({
        x: 0,
        y: topMaskY,
        width: targetW,
        height: targetH - topMaskY,
        color: rgb(1, 1, 1)
      });
    }
    if (labelY > 0) {
      outPage.drawRectangle({
        x: 0,
        y: 0,
        width: targetW,
        height: labelY,
        color: rgb(1, 1, 1)
      });
    }
    if (labelX > 0) {
      outPage.drawRectangle({
        x: 0,
        y: 0,
        width: labelX,
        height: targetH,
        color: rgb(1, 1, 1)
      });
    }
    const rightMaskX = labelX + labelW;
    if (rightMaskX < targetW) {
      outPage.drawRectangle({
        x: rightMaskX,
        y: 0,
        width: targetW - rightMaskX,
        height: targetH,
        color: rgb(1, 1, 1)
      });
    }

    // WinAnsi-safe SKU / Buyer picklist overlay in reserved bottom band
    if (overlayText && outDoc.embedFont) {
      try {
        const font = await outDoc.embedFont(StandardFonts.HelveticaBold);
        const fontSize = 9;
        const maxTextWidth = targetW - 20;
        let finalStr = overlayText;

        while (finalStr.length > 4 && font.widthOfTextAtSize(finalStr, fontSize) > maxTextWidth) {
          finalStr = finalStr.slice(0, -4).trimEnd() + '...';
        }

        // Draw subtle top separator line & clean white footer band
        outPage.drawRectangle({
          x: 0,
          y: 0,
          width: targetW,
          height: bottomReserve,
          color: rgb(1, 1, 1)
        });
        outPage.drawRectangle({
          x: 8,
          y: bottomReserve - 1,
          width: targetW - 16,
          height: 0.6,
          color: rgb(0.75, 0.75, 0.75)
        });
        outPage.drawText(finalStr, {
          x: 10,
          y: 6,
          size: fontSize,
          font,
          color: rgb(0.05, 0.05, 0.05)
        });
      } catch (e) {
        console.warn('[Cropper] SKU overlay failed:', e);
      }
    }

    return await outDoc.save();
  }

  /**
   * Renders the cropped region at 300 DPI via PDF.js and embeds it as a crisp PNG
   * when vector embedding cannot be used (e.g. encrypted carrier PDFs).
   */
  async _drawRasterFallbackPage(outDoc, outPage, pdfJsPage, crop, layout) {
    const dpiScale = 300 / 72;
    const viewport = pdfJsPage.getViewport({ scale: dpiScale, rotation: 0 });

    const srcCanvas = document.createElement('canvas');
    srcCanvas.width = Math.ceil(viewport.width);
    srcCanvas.height = Math.ceil(viewport.height);
    const srcCtx = srcCanvas.getContext('2d');
    srcCtx.fillStyle = '#FFFFFF';
    srcCtx.fillRect(0, 0, srcCanvas.width, srcCanvas.height);
    await pdfJsPage.render({ canvasContext: srcCtx, viewport }).promise;

    const sx = Math.round(crop.x * dpiScale);
    const sy = Math.round(crop.y * dpiScale);
    const sw = Math.max(1, Math.round(crop.width * dpiScale));
    const sh = Math.max(1, Math.round(crop.height * dpiScale));

    const rot = layout.rotation; // CCW angle: 0, 90, 180, 270
    const dstCanvas = document.createElement('canvas');
    dstCanvas.width = (rot === 90 || rot === 270) ? sh : sw;
    dstCanvas.height = (rot === 90 || rot === 270) ? sw : sh;
    const dstCtx = dstCanvas.getContext('2d');
    dstCtx.fillStyle = '#FFFFFF';
    dstCtx.fillRect(0, 0, dstCanvas.width, dstCanvas.height);

    // Canvas rotate() is CLOCKWISE, while pdf-lib rot is CCW -> negate angle
    dstCtx.save();
    dstCtx.translate(dstCanvas.width / 2, dstCanvas.height / 2);
    dstCtx.rotate((-rot * Math.PI) / 180);
    dstCtx.drawImage(srcCanvas, sx, sy, sw, sh, -sw / 2, -sh / 2, sw, sh);
    dstCtx.restore();

    const pngBlob = await new Promise((resolve) => dstCanvas.toBlob(resolve, 'image/png'));
    if (!pngBlob) return;
    const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
    const embeddedPng = await outDoc.embedPng(pngBytes);
    outPage.drawImage(embeddedPng, {
      x: layout.labelX,
      y: layout.labelY,
      width: layout.labelW,
      height: layout.labelH
    });
  }

  /**
   * Renders high-resolution 300 DPI preview image with thermal contrast enhancement
   */
  async renderPreviewImage(croppedPdfBytes) {
    const pdfJs = window.pdfjsLib;
    const loadingTask = pdfJs.getDocument({ data: croppedPdfBytes.slice(0) });
    const pdfDoc = await loadingTask.promise;

    try {
      const page = await pdfDoc.getPage(1);
      const target = this.getTargetDimensions();
      // 300 DPI rendering (300 / 72 = 4.1667x scale) -> ~1200x1800 px
      const scale = 1200 / target.widthPt;
      const viewport = page.getViewport({ scale, rotation: 0 });

      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const ctx = canvas.getContext('2d');

      // White background prevents transparent PDF regions from turning black under contrastBoost
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({ canvasContext: ctx, viewport }).promise;

      // Thermal contrast boost: eliminate fuzzy halftone dithering on 203/300 DPI thermal heads
      if (this.contrastBoost) {
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const d = imgData.data;
        for (let i = 0; i < d.length; i += 4) {
          const brightness = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
          if (brightness < 165) {
            d[i] = 0;
            d[i + 1] = 0;
            d[i + 2] = 0;
          } else {
            d[i] = 255;
            d[i + 1] = 255;
            d[i + 2] = 255;
          }
          d[i + 3] = 255;
        }
        ctx.putImageData(imgData, 0, 0);
      }

      return canvas.toDataURL('image/png', 0.95);
    } finally {
      await safeDestroyPdfDoc(pdfDoc);
    }
  }
}
