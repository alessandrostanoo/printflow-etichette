import {
  ThermalCropperEngine,
  COURIER_PROFILES,
  DIMENSIONS,
  ensurePdfBytes
} from '../core/cropper-engine.js';

if (window.pdfjsLib) {
  window.pdfjsLib.GlobalWorkerOptions.workerSrc = chrome.runtime.getURL('libs/pdf.worker.min.js');
}

// State
let fileQueue = [];
let activeIndex = -1;
let currentZoom = 1.0;
let defaultCourier = 'auto';
let studioSettings = {
  targetFormat: '4x6',
  contrastBoost: true,
  autoprint: true,
  overlaySku: false,
  skuText: ''
};
let renderRequestId = 0;
let toastTimer = null;

const cropper = new ThermalCropperEngine({
  targetFormat: '4x6',
  contrastBoost: true
});

// DOM Elements
const queueList = document.getElementById('queue-list');
const queueCount = document.getElementById('queue-count');
const miniDropZone = document.getElementById('mini-drop-zone');
const workspaceFileInput = document.getElementById('workspace-file-input');
const canvasViewport = document.getElementById('canvas-viewport');

const emptyState = document.getElementById('w-empty-state');
const sheetContainer = document.getElementById('w-sheet-container');
const sheetFrame = document.getElementById('w-sheet-frame');
const previewImg = document.getElementById('w-preview-img');

const selCourier = document.getElementById('sel-courier');
const customCoordsBox = document.getElementById('w-custom-coords');
const wCoordX = document.getElementById('w-coord-x');
const wCoordY = document.getElementById('w-coord-y');
const wCoordW = document.getElementById('w-coord-w');
const wCoordH = document.getElementById('w-coord-h');

const slPadL = document.getElementById('sl-pad-l');
const slPadT = document.getElementById('sl-pad-t');
const slPadW = document.getElementById('sl-pad-w');
const slPadH = document.getElementById('sl-pad-h');
const valPadL = document.getElementById('val-pad-l');
const valPadT = document.getElementById('val-pad-t');
const valPadW = document.getElementById('val-pad-w');
const valPadH = document.getElementById('val-pad-h');
const btnResetSliders = document.getElementById('btn-reset-sliders');

const chkStudioContrast = document.getElementById('chk-studio-contrast');
const formatSegButtons = document.querySelectorAll('.mac-seg-btn');
const titlebarFormatBadge = document.getElementById('titlebar-format-badge');
const lblBatchPrint = document.getElementById('lbl-batch-print');
const lblPrintCurrent = document.getElementById('lbl-print-current');

const btnZoomIn = document.getElementById('btn-zoom-in');
const btnZoomOut = document.getElementById('btn-zoom-out');
const btnZoomFit = document.getElementById('btn-zoom-fit');
const zoomLabel = document.getElementById('zoom-label');

const btnWRotCW = document.getElementById('btn-w-rot-cw');
const btnWRotCCW = document.getElementById('btn-w-rot-ccw');
const wRotLabel = document.getElementById('w-rot-label');

const btnBatchPrint = document.getElementById('btn-batch-print');
const btnBatchDownload = document.getElementById('btn-batch-download');
const btnPrintCurrent = document.getElementById('btn-print-current');
const btnDownloadCurrent = document.getElementById('btn-download-current');

const wLoadingOverlay = document.getElementById('w-loading-overlay');
const wLoadingText = document.getElementById('w-loading-text');
const wToast = document.getElementById('w-toast');
const wToastIcon = document.getElementById('w-toast-icon');
const wToastMsg = document.getElementById('w-toast-msg');

document.addEventListener('DOMContentLoaded', async () => {
  await loadStudioSettings();
  setupWorkspaceEvents();
  setupKeyboardShortcuts();
  await checkPendingInputs();
});

async function loadStudioSettings() {
  try {
    const { printflow_settings } = await chrome.storage.local.get('printflow_settings');
    if (printflow_settings) {
      studioSettings = { ...studioSettings, ...printflow_settings };
      if (COURIER_PROFILES[printflow_settings.activeCourier]) {
        defaultCourier = printflow_settings.activeCourier;
      }
    }
    if (!DIMENSIONS[studioSettings.targetFormat]) {
      studioSettings.targetFormat = '4x6';
    }
    cropper.setFormat(studioSettings.targetFormat);
    cropper.contrastBoost = studioSettings.contrastBoost !== false;
    chkStudioContrast.checked = cropper.contrastBoost;
    updateStudioFormatUI();
  } catch (e) {
    console.warn('Studio settings load:', e);
  }
}

async function persistStudioSettings() {
  try {
    const { printflow_settings = {} } = await chrome.storage.local.get('printflow_settings');
    await chrome.storage.local.set({
      printflow_settings: {
        ...printflow_settings,
        targetFormat: cropper.targetFormat,
        contrastBoost: cropper.contrastBoost
      }
    });
  } catch (e) {
    console.warn('Studio settings save:', e);
  }
}

function updateStudioFormatUI() {
  const fmt = cropper.targetFormat;
  const dim = DIMENSIONS[fmt] || DIMENSIONS['4x6'];

  formatSegButtons.forEach(btn => {
    btn.classList.toggle('active', btn.dataset.fmt === fmt);
  });

  if (titlebarFormatBadge) titlebarFormatBadge.textContent = `${dim.shortName} Thermal Pro`;
  if (lblBatchPrint) lblBatchPrint.textContent = `Stampa Tutti (${dim.shortName})`;
  if (lblPrintCurrent) lblPrintCurrent.textContent = `Stampa Questa (${dim.shortName})`;

  applyZoomDimensions();
}

function base64ToUint8Array(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

// Check if labels were queued from Vinted, context menu, or multi-file drop in popup
async function checkPendingInputs() {
  try {
    const stored = await chrome.storage.local.get(['pendingCroppedLabel', 'pendingWorkspaceFiles']);

    // 1. Multiple files transferred from popup drag-and-drop / file picker
    if (Array.isArray(stored.pendingWorkspaceFiles) && stored.pendingWorkspaceFiles.length > 0) {
      const incoming = stored.pendingWorkspaceFiles;
      await chrome.storage.local.remove('pendingWorkspaceFiles');
      showLoading('Importazione coda etichette...');
      try {
        for (const f of incoming) {
          const raw = base64ToUint8Array(f.base64);
          await appendBinaryDocumentToQueue(raw, f.name || 'etichetta.pdf', f.type || '');
        }
        updateQueueUI();
        if (activeIndex === -1 && fileQueue.length > 0) {
          await selectQueueItem(0);
        }
        showToast(`${fileQueue.length} ${fileQueue.length === 1 ? 'etichetta caricata' : 'etichette caricate'}!`);
      } finally {
        hideLoading();
      }
    }

    // 2. Single label URL queued from Vinted / context menu
    if (stored.pendingCroppedLabel && stored.pendingCroppedLabel.url) {
      const { url, filename = 'etichetta_vinted.pdf' } = stored.pendingCroppedLabel;
      await chrome.storage.local.remove('pendingCroppedLabel');
      showLoading('Scaricamento etichetta...');
      try {
        const res = await fetch(url, { credentials: 'include' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const buf = new Uint8Array(await res.arrayBuffer());
        await appendBinaryDocumentToQueue(buf, filename, res.headers.get('content-type') || '');
        updateQueueUI();
        if (fileQueue.length > 0) {
          await selectQueueItem(fileQueue.length - 1);
        }
        showToast('Etichetta importata nello Studio!');
      } catch (fetchErr) {
        console.warn('Pending label fetch failed:', fetchErr);
        showToast('Impossibile scaricare l\'etichetta automaticamente', true);
      } finally {
        hideLoading();
      }
    }
  } catch (err) {
    console.warn('Pending input check:', err);
  }
}

function setupWorkspaceEvents() {
  // File addition
  miniDropZone.addEventListener('click', () => workspaceFileInput.click());
  workspaceFileInput.addEventListener('change', (e) => {
    if (e.target.files && e.target.files.length > 0) {
      const files = Array.from(e.target.files);
      workspaceFileInput.value = ''; // Allow re-selecting the same file after removal
      handleFilesAdd(files);
    }
  });

  // Drag and drop onto entire canvas viewport or mini drop zone
  [canvasViewport, miniDropZone].forEach(elem => {
    elem.addEventListener('dragover', (e) => {
      e.preventDefault();
      elem.classList.add('dragover');
    });
    elem.addEventListener('dragleave', () => {
      elem.classList.remove('dragover');
    });
    elem.addEventListener('drop', (e) => {
      e.preventDefault();
      elem.classList.remove('dragover');
      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        handleFilesAdd(Array.from(e.dataTransfer.files));
      }
    });
  });

  // Zoom controls
  btnZoomIn.addEventListener('click', () => setZoom(currentZoom + 0.15));
  btnZoomOut.addEventListener('click', () => setZoom(currentZoom - 0.15));
  btnZoomFit.addEventListener('click', () => setZoom(1.0));

  // Rotation controls (Clockwise degrees)
  btnWRotCW.addEventListener('click', () => {
    if (activeIndex >= 0 && fileQueue[activeIndex]) {
      const item = fileQueue[activeIndex];
      item.rotation = (item.rotation + 90) % 360;
      item.result = null;
      wRotLabel.textContent = `${item.rotation}°`;
      reprocessItem(activeIndex);
    }
  });

  btnWRotCCW.addEventListener('click', () => {
    if (activeIndex >= 0 && fileQueue[activeIndex]) {
      const item = fileQueue[activeIndex];
      item.rotation = (item.rotation - 90 + 360) % 360;
      item.result = null;
      wRotLabel.textContent = `${item.rotation}°`;
      reprocessItem(activeIndex);
    }
  });

  // Courier selector
  selCourier.addEventListener('change', (e) => {
    if (activeIndex >= 0 && fileQueue[activeIndex]) {
      const item = fileQueue[activeIndex];
      item.courier = e.target.value;
      item.result = null;

      if (item.courier === 'custom') {
        if (!item.customCrop && item.lastCropBox) {
          item.customCrop = {
            x: Math.round(item.lastCropBox.x * 10) / 10,
            y: Math.round(item.lastCropBox.y * 10) / 10,
            width: Math.round(item.lastCropBox.width),
            height: Math.round(item.lastCropBox.height)
          };
        }
        syncCustomCoordInputs(item);
        customCoordsBox.classList.remove('hidden');
      } else {
        customCoordsBox.classList.add('hidden');
      }

      reprocessItem(activeIndex);
    }
  });

  // Custom coordinate inputs (debounced)
  const onCustomCoordInput = () => {
    if (activeIndex >= 0 && fileQueue[activeIndex]) {
      const item = fileQueue[activeIndex];
      const cx = parseFloat(wCoordX.value);
      const cy = parseFloat(wCoordY.value);
      const cw = parseFloat(wCoordW.value);
      const ch = parseFloat(wCoordH.value);
      item.customCrop = {
        x: Number.isFinite(cx) && cx >= 0 ? cx : 0,
        y: Number.isFinite(cy) && cy >= 0 ? cy : 0,
        width: Number.isFinite(cw) && cw >= 20 ? cw : 288,
        height: Number.isFinite(ch) && ch >= 20 ? ch : 432
      };
      item.result = null;
      debounceReprocess(activeIndex);
    }
  };
  [wCoordX, wCoordY, wCoordW, wCoordH].forEach(inp => inp.addEventListener('input', onCustomCoordInput));

  // Sliders fine tuning
  const onSliderChange = () => {
    if (activeIndex >= 0 && fileQueue[activeIndex]) {
      const item = fileQueue[activeIndex];
      item.padL = parseInt(slPadL.value, 10) || 0;
      item.padT = parseInt(slPadT.value, 10) || 0;
      item.padW = parseInt(slPadW.value, 10) || 0;
      item.padH = parseInt(slPadH.value, 10) || 0;
      item.result = null;

      valPadL.textContent = item.padL;
      valPadT.textContent = item.padT;
      valPadW.textContent = item.padW;
      valPadH.textContent = item.padH;

      debounceReprocess(activeIndex);
    }
  };

  [slPadL, slPadT, slPadW, slPadH].forEach(sl => {
    sl.addEventListener('input', onSliderChange);
  });

  if (btnResetSliders) {
    btnResetSliders.addEventListener('click', () => {
      if (activeIndex >= 0 && fileQueue[activeIndex]) {
        const item = fileQueue[activeIndex];
        item.padL = 0; item.padT = 0; item.padW = 0; item.padH = 0;
        item.result = null;
        syncSliderInputs(item);
        reprocessItem(activeIndex);
        showToast('Margini azzerati');
      }
    });
  }

  // Thermal contrast (invalidates cached results on ALL queued items!)
  chkStudioContrast.addEventListener('change', (e) => {
    cropper.contrastBoost = e.target.checked;
    studioSettings.contrastBoost = cropper.contrastBoost;
    persistStudioSettings();
    fileQueue.forEach(item => { item.result = null; });
    if (activeIndex >= 0) reprocessItem(activeIndex);
  });

  // Format segmented control (invalidates cached results on ALL queued items!)
  formatSegButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const fmt = btn.dataset.fmt;
      if (!DIMENSIONS[fmt] || fmt === cropper.targetFormat) return;
      cropper.setFormat(fmt);
      studioSettings.targetFormat = fmt;
      persistStudioSettings();
      updateStudioFormatUI();
      fileQueue.forEach(item => { item.result = null; });
      if (activeIndex >= 0) reprocessItem(activeIndex);
    });
  });

  // Actions
  btnPrintCurrent.addEventListener('click', () => {
    if (activeIndex >= 0 && fileQueue[activeIndex]?.result) {
      triggerPrint([fileQueue[activeIndex].result.previewDataUrl]);
    }
  });

  btnDownloadCurrent.addEventListener('click', () => {
    if (activeIndex >= 0 && fileQueue[activeIndex]?.result) {
      downloadPdf(fileQueue[activeIndex].result.croppedPdfBytes, fileQueue[activeIndex].name);
    }
  });

  btnBatchPrint.addEventListener('click', handleBatchPrint);
  btnBatchDownload.addEventListener('click', handleBatchDownload);
}

// Keyboard shortcuts for Studio
function setupKeyboardShortcuts() {
  window.addEventListener('keydown', (e) => {
    const isCmdOrCtrl = e.metaKey || e.ctrlKey;
    const isTyping = e.target && e.target.matches('input, textarea, select, [contenteditable]');

    if (isCmdOrCtrl && e.key.toLowerCase() === 'p') {
      e.preventDefault();
      if (!btnBatchPrint.disabled) handleBatchPrint();
    } else if (isCmdOrCtrl && e.key.toLowerCase() === 's') {
      e.preventDefault();
      if (!btnBatchDownload.disabled) handleBatchDownload();
    } else if (!isCmdOrCtrl && !e.altKey && !isTyping && e.key.toLowerCase() === 'r') {
      if (activeIndex >= 0) {
        e.preventDefault();
        btnWRotCW.click();
      }
    } else if (!isTyping && e.key === 'ArrowUp' && activeIndex > 0) {
      e.preventDefault();
      selectQueueItem(activeIndex - 1);
    } else if (!isTyping && e.key === 'ArrowDown' && activeIndex < fileQueue.length - 1) {
      e.preventDefault();
      selectQueueItem(activeIndex + 1);
    } else if (!isTyping && (e.key === 'Delete' || e.key === 'Backspace')) {
      if (activeIndex >= 0) {
        e.preventDefault();
        removeQueueItem(activeIndex);
      }
    }
  });
}

// Add files (PDF, PNG, JPEG) to queue, automatically expanding multi-page PDFs into individual labels
async function handleFilesAdd(files) {
  const validFiles = files.filter(f => {
    const lower = f.name.toLowerCase();
    return (
      f.type === 'application/pdf' ||
      f.type.startsWith('image/') ||
      lower.endsWith('.pdf') ||
      lower.endsWith('.png') ||
      lower.endsWith('.jpg') ||
      lower.endsWith('.jpeg')
    );
  });

  if (validFiles.length === 0) {
    showToast('Seleziona file PDF, PNG o JPEG validi', true);
    return;
  }

  showLoading('Caricamento etichette nella coda...');
  let addedCount = 0;
  try {
    for (const file of validFiles) {
      try {
        const buf = new Uint8Array(await file.arrayBuffer());
        const count = await appendBinaryDocumentToQueue(buf, file.name, file.type || '');
        addedCount += count;
      } catch (err) {
        console.error('File load error:', file.name, err);
        showToast(`Errore su "${file.name}": ${err.message}`, true);
      }
    }

    updateQueueUI();
    if (activeIndex === -1 && fileQueue.length > 0) {
      await selectQueueItem(0);
    } else if (addedCount > 0) {
      showToast(`${addedCount} ${addedCount === 1 ? 'etichetta aggiunta' : 'etichette aggiunte'}`);
    }
  } finally {
    hideLoading();
  }
}

/**
 * Converts PDF/Image bytes to normalized PDF bytes and expands multi-page PDFs
 * into separate editable queue entries (one per label page).
 */
async function appendBinaryDocumentToQueue(rawBytes, filename, mimeType = '') {
  const pdfBytes = await ensurePdfBytes(rawBytes, mimeType);
  const numPages = await cropper.getPageCount(pdfBytes);

  for (let p = 1; p <= numPages; p++) {
    const displayName = numPages > 1 ? `${filename} (Pag. ${p}/${numPages})` : filename;
    fileQueue.push({
      id: `${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
      name: displayName,
      rawBytes: pdfBytes,
      pageIndex: p,
      courier: defaultCourier,
      rotation: 0,
      padL: 0,
      padT: 0,
      padW: 0,
      padH: 0,
      customCrop: null,
      lastCropBox: null,
      result: null
    });
  }
  return numPages;
}

// Update Queue UI list safely without innerHTML (prevents filename XSS)
function updateQueueUI() {
  queueList.innerHTML = '';
  queueCount.textContent = `${fileQueue.length} ${fileQueue.length === 1 ? 'etichetta' : 'etichette'}`;

  const hasItems = fileQueue.length > 0;
  btnBatchPrint.disabled = !hasItems;
  btnBatchDownload.disabled = !hasItems;

  fileQueue.forEach((item, idx) => {
    const el = document.createElement('div');
    el.className = `queue-item ${idx === activeIndex ? 'active' : ''}`;

    const infoWrap = document.createElement('div');
    infoWrap.style.cssText = 'flex: 1; min-width: 0;';

    const nameEl = document.createElement('div');
    nameEl.className = 'queue-item-name';
    nameEl.textContent = item.name;
    nameEl.title = item.name;

    const metaEl = document.createElement('div');
    metaEl.className = 'queue-item-meta';
    metaEl.textContent = item.result?.carrier || 'In attesa...';

    infoWrap.append(nameEl, metaEl);

    const delBtn = document.createElement('button');
    delBtn.className = 'queue-item-del';
    delBtn.type = 'button';
    delBtn.title = 'Rimuovi';
    delBtn.textContent = '×';
    delBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      removeQueueItem(idx);
    });

    el.append(infoWrap, delBtn);
    el.addEventListener('click', () => selectQueueItem(idx));
    queueList.appendChild(el);
  });
}

function removeQueueItem(index) {
  fileQueue.splice(index, 1);
  if (index < activeIndex) {
    activeIndex--;
  } else if (index === activeIndex) {
    if (activeIndex >= fileQueue.length) {
      activeIndex = fileQueue.length - 1;
    }
  }

  updateQueueUI();
  if (activeIndex >= 0) {
    selectQueueItem(activeIndex);
  } else {
    showEmptyState();
  }
}

function syncSliderInputs(item) {
  slPadL.value = item.padL;
  slPadT.value = item.padT;
  slPadW.value = item.padW;
  slPadH.value = item.padH;
  valPadL.textContent = item.padL;
  valPadT.textContent = item.padT;
  valPadW.textContent = item.padW;
  valPadH.textContent = item.padH;
}

function syncCustomCoordInputs(item) {
  const c = item.customCrop || { x: 0, y: 0, width: 288, height: 432 };
  wCoordX.value = c.x;
  wCoordY.value = c.y;
  wCoordW.value = c.width;
  wCoordH.value = c.height;
}

// Select Item
async function selectQueueItem(index) {
  if (index < 0 || index >= fileQueue.length) return;
  activeIndex = index;
  updateQueueUI();

  const item = fileQueue[activeIndex];
  selCourier.value = item.courier;
  wRotLabel.textContent = `${item.rotation}°`;
  syncSliderInputs(item);

  if (item.courier === 'custom') {
    syncCustomCoordInputs(item);
    customCoordsBox.classList.remove('hidden');
  } else {
    customCoordsBox.classList.add('hidden');
  }

  if (item.result) {
    displayResultInStage(item.result);
  } else {
    await reprocessItem(activeIndex);
  }
}

let debounceTimer = null;
function debounceReprocess(idx) {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => reprocessItem(idx), 180);
}

// Pure processing helper (does NOT mutate stage DOM -> safe for batch loops!)
async function computeItemResult(item) {
  const customOffset = (item.padL !== 0 || item.padT !== 0 || item.padW !== 0 || item.padH !== 0) ? {
    padL: item.padL,
    padT: item.padT,
    padW: item.padW,
    padH: item.padH
  } : null;

  const res = await cropper.processPdf(item.rawBytes, {
    courierId: item.courier,
    pageIndex: item.pageIndex || 1,
    manualRotation: item.rotation,
    customCrop: item.courier === 'custom' ? item.customCrop : null,
    customOffset,
    skuText: studioSettings.overlaySku ? (studioSettings.skuText || '') : ''
  });

  item.result = res;
  item.lastCropBox = res.cropBox;
  return res;
}

// Process currently selected item and update canvas stage (race-condition protected)
async function reprocessItem(index) {
  if (index < 0 || index >= fileQueue.length) return;
  const item = fileQueue[index];
  const myReqId = ++renderRequestId;

  showLoading('Elaborazione etichetta...');
  try {
    const res = await computeItemResult(item);
    if (myReqId !== renderRequestId || index !== activeIndex) return;

    displayResultInStage(res);
    updateQueueUI();
  } catch (err) {
    if (myReqId !== renderRequestId) return;
    console.error('Workspace process error:', err);
    showToast(`Errore elaborazione: ${err.message}`, true);
  } finally {
    if (myReqId === renderRequestId) {
      hideLoading();
    }
  }
}

function displayResultInStage(res) {
  previewImg.src = res.previewDataUrl;
  emptyState.classList.add('hidden');
  sheetContainer.classList.remove('hidden');
  btnPrintCurrent.disabled = false;
  btnDownloadCurrent.disabled = false;
  applyZoomDimensions();
}

function showEmptyState() {
  renderRequestId++;
  emptyState.classList.remove('hidden');
  sheetContainer.classList.add('hidden');
  previewImg.src = '';
  btnPrintCurrent.disabled = true;
  btnDownloadCurrent.disabled = true;
  customCoordsBox.classList.add('hidden');
}

// Real-dimension Zoom (prevents overflow clipping at zoom > 100%)
function setZoom(val) {
  currentZoom = Math.min(2.5, Math.max(0.4, val));
  zoomLabel.textContent = `${Math.round(currentZoom * 100)}%`;
  applyZoomDimensions();
}

function applyZoomDimensions() {
  if (!sheetFrame) return;
  // Screen 96 DPI base dimensions: 4x6" = 384x576px, A6 = 397x559px
  const isA6 = cropper.targetFormat === 'A6';
  const baseW = isA6 ? 397 : 384;
  const baseH = isA6 ? 559 : 576;
  sheetFrame.style.width = `${Math.round(baseW * currentZoom)}px`;
  sheetFrame.style.height = `${Math.round(baseH * currentZoom)}px`;
}

// Batch Print (computes missing items silently without flickering stage preview)
async function handleBatchPrint() {
  if (fileQueue.length === 0) return;

  showLoading(`Preparazione stampa (${fileQueue.length} etichette)...`);
  try {
    const previewUrls = [];
    for (let i = 0; i < fileQueue.length; i++) {
      if (!fileQueue[i].result) {
        showLoading(`Elaborazione etichetta ${i + 1} di ${fileQueue.length}...`);
        await computeItemResult(fileQueue[i]);
      }
      if (fileQueue[i].result?.previewDataUrl) {
        previewUrls.push(fileQueue[i].result.previewDataUrl);
      }
    }

    updateQueueUI();
    if (previewUrls.length > 0) {
      await triggerPrint(previewUrls);
    }
  } catch (err) {
    console.error('Batch print error:', err);
    showToast(`Errore stampa batch: ${err.message}`, true);
  } finally {
    hideLoading();
  }
}

async function triggerPrint(urls) {
  const printData = {
    labels: urls,
    autoprint: studioSettings.autoprint !== false,
    format: cropper.targetFormat,
    timestamp: Date.now()
  };

  await chrome.storage.local.set({ pendingPrintJob: printData });
  chrome.tabs.create({ url: chrome.runtime.getURL('print/print.html') });
}

// Batch Download Merged PDF
async function handleBatchDownload() {
  if (fileQueue.length === 0) return;

  showLoading(`Creazione PDF unificato (${fileQueue.length} etichette)...`);
  try {
    const { PDFDocument } = window.PDFLib;
    const mergedDoc = await PDFDocument.create();

    for (let i = 0; i < fileQueue.length; i++) {
      if (!fileQueue[i].result) {
        showLoading(`Elaborazione etichetta ${i + 1} di ${fileQueue.length}...`);
        await computeItemResult(fileQueue[i]);
      }
      const pdfBytes = fileQueue[i].result?.croppedPdfBytes;
      if (pdfBytes) {
        const doc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
        const copiedPages = await mergedDoc.copyPages(doc, doc.getPageIndices());
        copiedPages.forEach(p => mergedDoc.addPage(p));
      }
    }

    updateQueueUI();
    const mergedBytes = await mergedDoc.save();
    const fmtSuffix = cropper.targetFormat === 'A6' ? 'A6' : '4x6';
    downloadPdf(mergedBytes, `printflow_batch_${fmtSuffix}`, true);
    showToast('PDF unificato scaricato con successo!');
  } catch (err) {
    console.error('Batch download error:', err);
    showToast(`Errore download batch: ${err.message}`, true);
  } finally {
    hideLoading();
  }
}

function downloadPdf(bytes, filename, alreadyTagged = false) {
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);

  const safeBase = String(filename || 'etichetta')
    .replace(/\.(pdf|png|jpe?g|webp)$/i, '')
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(/\s+/g, '_')
    .slice(0, 80) || 'etichetta';

  const fmtSuffix = cropper.targetFormat === 'A6' ? 'A6' : '4x6';
  const finalName = alreadyTagged ? `${safeBase}.pdf` : `${safeBase}_${fmtSuffix}_termico.pdf`;

  const a = document.createElement('a');
  a.href = url;
  a.download = finalName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

function showLoading(text) {
  if (wLoadingText) wLoadingText.textContent = text || 'Elaborazione...';
  if (wLoadingOverlay) wLoadingOverlay.classList.remove('hidden');
}

function hideLoading() {
  if (wLoadingOverlay) wLoadingOverlay.classList.add('hidden');
}

function showToast(msg, isError = false) {
  clearTimeout(toastTimer);
  if (!wToast || !wToastMsg || !wToastIcon) return;
  wToastMsg.textContent = msg;
  wToastIcon.style.color = isError ? 'var(--mac-red)' : 'var(--mac-green)';
  wToastIcon.innerHTML = isError
    ? '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>'
    : '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>';

  wToast.classList.remove('hidden');
  toastTimer = setTimeout(() => {
    wToast.classList.add('hidden');
  }, 2800);
}
