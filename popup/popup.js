import {
  ThermalCropperEngine,
  COURIER_PROFILES,
  DIMENSIONS,
  ensurePdfBytes
} from '../core/cropper-engine.js';

// Setup PDF.js worker
if (window.pdfjsLib) {
  window.pdfjsLib.GlobalWorkerOptions.workerSrc = chrome.runtime.getURL('libs/pdf.worker.min.js');
}

// Global State
let rawPdfBytes = null;
let currentFileName = 'etichetta.pdf';
let activeCourier = 'auto';
let currentPage = 1;
let totalPages = 1;
let manualRotation = 0; // Clockwise degrees (0, 90, 180, 270)
let processedResult = null;
let detectedActiveTab = null;
let renderRequestId = 0;
let toastTimer = null;

// Settings State
let settings = {
  targetFormat: '4x6',
  contrastBoost: true,
  vintedIntegration: true,
  autoprint: true,
  overlaySku: false,
  skuText: '',
  activeCourier: 'auto'
};

const cropper = new ThermalCropperEngine(settings);

// DOM Elements
const dropZone = document.getElementById('drop-zone');
const fileInput = document.getElementById('file-input');
const loadedFileBadge = document.getElementById('loaded-file-badge');
const loadedFileName = document.getElementById('loaded-file-name');
const previewImage = document.getElementById('preview-image');
const previewPlaceholder = document.getElementById('preview-placeholder');
const pageIndicator = document.getElementById('page-indicator');
const btnPrevPage = document.getElementById('btn-prev-page');
const btnNextPage = document.getElementById('btn-next-page');
const btnRotateCW = document.getElementById('btn-rotate-cw');
const btnRotateCCW = document.getElementById('btn-rotate-ccw');
const btnAutoTrim = document.getElementById('btn-auto-trim');
const btnPrint = document.getElementById('btn-print');
const btnPrintLabel = document.getElementById('btn-print-label');
const btnDownload = document.getElementById('btn-download');
const btnReset = document.getElementById('btn-reset');
const btnOpenWorkspace = document.getElementById('btn-open-workspace');
const btnApplyCustom = document.getElementById('btn-apply-custom');

const cqsCurrentName = document.getElementById('cqs-current-name');
const cqsDot = document.getElementById('cqs-dot');
const cqsChangeBtn = document.getElementById('cqs-change-btn');

const activeTabBanner = document.getElementById('active-tab-banner');
const activeTabName = document.getElementById('active-tab-name');
const btnCropActiveTab = document.getElementById('btn-crop-active-tab');

const lblFormat = document.getElementById('lbl-format');
const lblRotation = document.getElementById('lbl-rotation');
const appVersionEl = document.getElementById('app-version');

const couriersGrid = document.getElementById('couriers-grid');
const courierSearch = document.getElementById('courier-search');
const manualCoordsCard = document.getElementById('manual-coords-card');
const inpCoordX = document.getElementById('inp-coord-x');
const inpCoordY = document.getElementById('inp-coord-y');
const inpCoordW = document.getElementById('inp-coord-w');
const inpCoordH = document.getElementById('inp-coord-h');

const loadingOverlay = document.getElementById('loading-overlay');
const loadingText = document.getElementById('loading-text');
const appleToast = document.getElementById('apple-toast');
const toastIcon = document.getElementById('toast-icon');
const toastMessage = document.getElementById('toast-message');

// Segmented Navigation
const segButtons = document.querySelectorAll('.segmented-control .seg-btn');
const tabPanes = document.querySelectorAll('.tab-pane');

// Settings Elements
const chkContrastBoost = document.getElementById('chk-contrast-boost');
const chkVintedIntegration = document.getElementById('chk-vinted-integration');
const chkAutoprint = document.getElementById('chk-autoprint');
const chkOverlaySku = document.getElementById('chk-overlay-sku');
const skuInputRow = document.getElementById('sku-input-row');
const inpSkuText = document.getElementById('inp-sku-text');
const formatButtons = document.querySelectorAll('.mini-seg-btn');

// Initialize
document.addEventListener('DOMContentLoaded', async () => {
  // Sync version from manifest.json
  if (appVersionEl && chrome.runtime && chrome.runtime.getManifest) {
    appVersionEl.textContent = chrome.runtime.getManifest().version;
  }

  // Clear global NEW badge when user opens popup
  try {
    chrome.runtime.sendMessage({ type: 'CLEAR_GLOBAL_BADGE' }, () => {
      void chrome.runtime.lastError;
    });
  } catch (_) {}

  await loadSettings();
  initSegmentedTabs();
  renderCouriersGrid();
  setupEventListeners();
  setupKeyboardShortcuts();
  await checkActiveTabForPdf();
});

// Load Settings from chrome.storage
async function loadSettings() {
  try {
    const stored = await chrome.storage.local.get(['printflow_settings', 'pendingCroppedLabel']);
    if (stored.printflow_settings) {
      settings = { ...settings, ...stored.printflow_settings };
    }

    if (!DIMENSIONS[settings.targetFormat]) {
      settings.targetFormat = '4x6';
    }
    if (!COURIER_PROFILES[settings.activeCourier]) {
      settings.activeCourier = 'auto';
    }

    activeCourier = settings.activeCourier;
    cropper.setFormat(settings.targetFormat);
    cropper.contrastBoost = settings.contrastBoost;
    cropper.overlaySku = settings.overlaySku;

    chkContrastBoost.checked = settings.contrastBoost;
    chkVintedIntegration.checked = settings.vintedIntegration;
    chkAutoprint.checked = settings.autoprint;
    chkOverlaySku.checked = settings.overlaySku;
    inpSkuText.value = settings.skuText || '';
    skuInputRow.classList.toggle('hidden', !settings.overlaySku);

    formatButtons.forEach(btn => {
      btn.classList.toggle('active', btn.dataset.fmt === settings.targetFormat);
    });

    updateFormatUI();
    updateCourierPillUI();

    if (activeCourier === 'custom') {
      manualCoordsCard.classList.remove('hidden');
    }

    // If a label was queued from content script or context menu
    if (stored.pendingCroppedLabel) {
      const pending = stored.pendingCroppedLabel;
      await chrome.storage.local.remove('pendingCroppedLabel');
      await handlePendingLabel(pending);
    }
  } catch (err) {
    console.warn('Error loading settings:', err);
  }
}

// Save Settings
async function saveSettings() {
  try {
    await chrome.storage.local.set({ printflow_settings: settings });
  } catch (e) {
    console.warn('Error saving settings:', e);
  }
}

function updateFormatUI() {
  const dim = DIMENSIONS[settings.targetFormat] || DIMENSIONS['4x6'];
  lblFormat.textContent = dim.name;
  if (btnPrintLabel) {
    btnPrintLabel.textContent = `Stampa ${dim.shortName}`;
  }
}

function updateCourierPillUI(detectedName = null) {
  const profile = COURIER_PROFILES[activeCourier] || COURIER_PROFILES['auto'];
  cqsDot.style.backgroundColor = profile.color;
  if (activeCourier === 'auto' && detectedName) {
    cqsCurrentName.textContent = `Auto (${detectedName})`;
  } else {
    cqsCurrentName.textContent = profile.name;
  }
}

// Segmented Control Tabs
function initSegmentedTabs() {
  segButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      segButtons.forEach(b => b.classList.remove('active'));
      tabPanes.forEach(p => p.classList.remove('active'));

      btn.classList.add('active');
      const targetPane = document.getElementById(btn.dataset.tab);
      if (targetPane) targetPane.classList.add('active');
    });
  });

  cqsChangeBtn.addEventListener('click', () => {
    const courierTabBtn = document.querySelector('.seg-btn[data-tab="tab-couriers"]');
    if (courierTabBtn) courierTabBtn.click();
  });

  if (btnApplyCustom) {
    btnApplyCustom.addEventListener('click', () => {
      const quickTab = document.querySelector('.seg-btn[data-tab="tab-quick"]');
      if (quickTab) quickTab.click();
      if (rawPdfBytes) processCurrentDocument();
    });
  }
}

// Render Courier Cards safely without innerHTML interpolation
function renderCouriersGrid(filter = '') {
  couriersGrid.innerHTML = '';
  const term = filter.trim().toLowerCase();
  let matchCount = 0;

  Object.values(COURIER_PROFILES).forEach(profile => {
    if (
      term &&
      !profile.name.toLowerCase().includes(term) &&
      !profile.shortName.toLowerCase().includes(term) &&
      !profile.description.toLowerCase().includes(term)
    ) {
      return;
    }
    matchCount++;

    const card = document.createElement('div');
    card.className = `courier-card ${profile.id === activeCourier ? 'active' : ''}`;
    card.dataset.id = profile.id;

    const top = document.createElement('div');
    top.className = 'courier-card-top';

    const dot = document.createElement('span');
    dot.className = 'courier-brand-dot';
    dot.style.backgroundColor = profile.color;

    const badge = document.createElement('span');
    badge.className = 'courier-card-badge';
    badge.textContent = profile.badge;

    top.append(dot, badge);

    const nameEl = document.createElement('div');
    nameEl.className = 'courier-card-name';
    nameEl.textContent = profile.name;

    const descEl = document.createElement('div');
    descEl.className = 'courier-card-desc';
    descEl.textContent = profile.description;

    card.append(top, nameEl, descEl);

    card.addEventListener('click', () => {
      selectCourier(profile.id);
      showToast(`Corriere selezionato: ${profile.shortName}`);
      // Keep user in tab-couriers when choosing Manual Coordinates so they can edit X/Y/W/H immediately
      if (profile.id === 'custom') {
        manualCoordsCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      } else {
        const quickTab = document.querySelector('.seg-btn[data-tab="tab-quick"]');
        if (quickTab) quickTab.click();
      }
    });

    couriersGrid.appendChild(card);
  });

  if (matchCount === 0) {
    const empty = document.createElement('div');
    empty.style.gridColumn = '1 / -1';
    empty.style.textAlign = 'center';
    empty.style.padding = '30px 10px';
    empty.style.color = 'var(--apple-text-secondary)';
    empty.style.fontSize = '12px';
    empty.textContent = 'Nessun corriere corrisponde alla ricerca.';
    couriersGrid.appendChild(empty);
  }
}

function selectCourier(courierId) {
  activeCourier = COURIER_PROFILES[courierId] ? courierId : 'auto';
  settings.activeCourier = activeCourier;
  saveSettings();

  updateCourierPillUI();

  document.querySelectorAll('.courier-card').forEach(c => {
    c.classList.toggle('active', c.dataset.id === activeCourier);
  });

  if (activeCourier === 'custom') {
    // Pre-fill manual coordinates from last detected cropBox if available
    if (processedResult && processedResult.cropBox) {
      inpCoordX.value = Math.round(processedResult.cropBox.x * 10) / 10;
      inpCoordY.value = Math.round(processedResult.cropBox.y * 10) / 10;
      inpCoordW.value = Math.round(processedResult.cropBox.width);
      inpCoordH.value = Math.round(processedResult.cropBox.height);
    }
    manualCoordsCard.classList.remove('hidden');
  } else {
    manualCoordsCard.classList.add('hidden');
  }

  if (rawPdfBytes) {
    processCurrentDocument();
  }
}

// Active Tab Check
async function checkActiveTabForPdf() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.url) return;

    const url = tab.url.toLowerCase();
    const isExtensionPage = url.startsWith('chrome-extension://') || url.startsWith('chrome://') || url.startsWith('edge://');
    if (isExtensionPage) return;

    const isPdf = url.endsWith('.pdf') ||
                  url.includes('.pdf?') ||
                  url.includes('/shipping_label') ||
                  url.includes('/labels/') ||
                  url.startsWith('blob:');

    if (isPdf) {
      detectedActiveTab = tab;
      let title = tab.title || 'Etichetta rilevata';
      if (title.length > 32) title = title.substring(0, 32) + '...';
      activeTabName.textContent = title;
      activeTabBanner.classList.remove('hidden');
    }
  } catch (e) {
    console.warn('Tab check:', e);
  }
}

// Setup Event Listeners
function setupEventListeners() {
  // Drag & drop
  dropZone.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', handleFileInput);

  dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('dragover');
  });

  dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('dragover');
  });

  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('dragover');
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const files = Array.from(e.dataTransfer.files);
      if (files.length > 1) {
        sendMultipleFilesToWorkspace(files);
      } else {
        loadFileData(files[0]);
      }
    }
  });

  // Active Tab crop button (supports both standard authenticated URLs and blob: URLs via scripting API)
  btnCropActiveTab.addEventListener('click', async () => {
    if (!detectedActiveTab) return;
    showLoading('Importazione etichetta dalla scheda...');
    try {
      const bytes = await fetchBytesFromTabOrUrl(detectedActiveTab.url, detectedActiveTab.id);
      const pdfBytes = await ensurePdfBytes(bytes);

      currentFileName = sanitizeDownloadBaseName(detectedActiveTab.title || 'scheda_etichetta') + '.pdf';
      rawPdfBytes = pdfBytes;
      loadedFileName.textContent = currentFileName;
      loadedFileBadge.classList.remove('hidden');
      activeTabBanner.classList.add('hidden');
      currentPage = 1;
      manualRotation = 0;
      lblRotation.textContent = '0°';

      await processCurrentDocument();
      showToast('Etichetta importata con successo!');
    } catch (err) {
      console.error(err);
      showToast(err.message || 'Errore nel download del PDF dalla scheda', true);
    } finally {
      hideLoading();
    }
  });

  // Page Controls
  btnPrevPage.addEventListener('click', () => {
    if (currentPage > 1) {
      currentPage--;
      processCurrentDocument();
    }
  });

  btnNextPage.addEventListener('click', () => {
    if (currentPage < totalPages) {
      currentPage++;
      processCurrentDocument();
    }
  });

  // Rotation Controls (Clockwise degrees)
  btnRotateCW.addEventListener('click', () => {
    if (!rawPdfBytes) return;
    manualRotation = (manualRotation + 90) % 360;
    lblRotation.textContent = `${manualRotation}°`;
    processCurrentDocument();
  });

  btnRotateCCW.addEventListener('click', () => {
    if (!rawPdfBytes) return;
    manualRotation = (manualRotation - 90 + 360) % 360;
    lblRotation.textContent = `${manualRotation}°`;
    processCurrentDocument();
  });

  btnAutoTrim.addEventListener('click', () => {
    selectCourier('auto-margins');
    showToast('Margini bianchi rimossi');
  });

  // Print & Download
  btnPrint.addEventListener('click', handlePrint);
  btnDownload.addEventListener('click', handleDownload);
  btnReset.addEventListener('click', handleReset);
  btnOpenWorkspace.addEventListener('click', () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('workspace/workspace.html') });
  });

  // Courier search
  courierSearch.addEventListener('input', (e) => {
    renderCouriersGrid(e.target.value);
  });

  // Settings Toggles
  chkContrastBoost.addEventListener('change', (e) => {
    settings.contrastBoost = e.target.checked;
    cropper.contrastBoost = settings.contrastBoost;
    saveSettings();
    if (rawPdfBytes) processCurrentDocument();
  });

  chkVintedIntegration.addEventListener('change', (e) => {
    settings.vintedIntegration = e.target.checked;
    saveSettings();
  });

  chkAutoprint.addEventListener('change', (e) => {
    settings.autoprint = e.target.checked;
    saveSettings();
  });

  chkOverlaySku.addEventListener('change', (e) => {
    settings.overlaySku = e.target.checked;
    cropper.overlaySku = settings.overlaySku;
    skuInputRow.classList.toggle('hidden', !settings.overlaySku);
    saveSettings();
    if (rawPdfBytes) processCurrentDocument();
  });

  // Debounced SKU text
  let skuDebounce = null;
  inpSkuText.addEventListener('input', (e) => {
    settings.skuText = e.target.value;
    saveSettings();
    clearTimeout(skuDebounce);
    skuDebounce = setTimeout(() => {
      if (rawPdfBytes && settings.overlaySku) processCurrentDocument();
    }, 250);
  });

  formatButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      formatButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      settings.targetFormat = btn.dataset.fmt;
      cropper.setFormat(settings.targetFormat);
      updateFormatUI();
      saveSettings();
      if (rawPdfBytes) processCurrentDocument();
    });
  });

  // Debounced Manual Coordinates
  let coordDebounce = null;
  [inpCoordX, inpCoordY, inpCoordW, inpCoordH].forEach(input => {
    input.addEventListener('input', () => {
      if (activeCourier === 'custom' && rawPdfBytes) {
        clearTimeout(coordDebounce);
        coordDebounce = setTimeout(() => processCurrentDocument(), 250);
      }
    });
  });
}

// Keyboard shortcuts for power users (macOS / Windows)
function setupKeyboardShortcuts() {
  window.addEventListener('keydown', (e) => {
    const isCmdOrCtrl = e.metaKey || e.ctrlKey;
    const isTyping = e.target && e.target.matches('input, textarea, select, [contenteditable]');

    if (isCmdOrCtrl && e.key.toLowerCase() === 'p') {
      e.preventDefault();
      if (!btnPrint.disabled) handlePrint();
    } else if (isCmdOrCtrl && e.key.toLowerCase() === 's') {
      e.preventDefault();
      if (!btnDownload.disabled) handleDownload();
    } else if (!isCmdOrCtrl && !e.altKey && !isTyping && e.key.toLowerCase() === 'r') {
      if (rawPdfBytes) {
        e.preventDefault();
        btnRotateCW.click();
      }
    }
  });
}

// Fetch bytes reliably for standard URLs (with cookies) AND blob: URLs (via scripting inside tab)
async function fetchBytesFromTabOrUrl(url, tabId = null) {
  if (url.startsWith('blob:') && tabId !== null && chrome.scripting) {
    const results = await chrome.scripting.executeScript({
      target: { tabId },
      func: async (blobUrl) => {
        const res = await fetch(blobUrl);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const buf = await res.arrayBuffer();
        const bytes = new Uint8Array(buf);
        let binary = '';
        const chunkSize = 0x8000;
        for (let i = 0; i < bytes.length; i += chunkSize) {
          binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
        }
        return btoa(binary);
      },
      args: [url]
    });
    const base64 = results && results[0] && results[0].result;
    if (!base64) throw new Error('Impossibile leggere il PDF dalla scheda blob');
    return base64ToUint8Array(base64);
  }

  const response = await fetch(url, { credentials: 'include' });
  if (!response.ok) {
    throw new Error(`Download non riuscito (HTTP ${response.status})`);
  }
  const buffer = await response.arrayBuffer();
  return new Uint8Array(buffer);
}

function uint8ArrayToBase64(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToUint8Array(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

// Forward multiple dropped/selected files to Studio Workspace seamlessly
async function sendMultipleFilesToWorkspace(files) {
  showLoading('Trasferimento file a PrintFlow Studio...');
  try {
    const serialized = [];
    for (const f of files) {
      const buf = new Uint8Array(await f.arrayBuffer());
      serialized.push({
        name: f.name,
        type: f.type || '',
        base64: uint8ArrayToBase64(buf)
      });
    }
    await chrome.storage.local.set({ pendingWorkspaceFiles: serialized });
    await chrome.tabs.create({ url: chrome.runtime.getURL('workspace/workspace.html') });
    showToast(`${serialized.length} file inviati a Studio Workspace!`);
  } catch (err) {
    console.error(err);
    showToast('Errore nel trasferimento dei file a Studio', true);
  } finally {
    hideLoading();
  }
}

// Handle File Input
function handleFileInput(e) {
  if (e.target.files && e.target.files.length > 0) {
    const files = Array.from(e.target.files);
    // Reset value immediately so selecting the exact same file again triggers 'change'
    fileInput.value = '';
    if (files.length > 1) {
      sendMultipleFilesToWorkspace(files);
    } else {
      loadFileData(files[0]);
    }
  }
}

// Load File Buffer (supports PDF, PNG, JPEG)
async function loadFileData(file) {
  currentFileName = file.name;
  showLoading('Caricamento documento...');

  try {
    const arrayBuffer = await file.arrayBuffer();
    const pdfBytes = await ensurePdfBytes(new Uint8Array(arrayBuffer), file.type || '');
    rawPdfBytes = pdfBytes;

    loadedFileName.textContent = file.name;
    loadedFileBadge.classList.remove('hidden');

    currentPage = 1;
    manualRotation = 0;
    lblRotation.textContent = '0°';

    await processCurrentDocument();
    showToast('Documento caricato con successo!');
  } catch (err) {
    console.error(err);
    showToast(err.message || 'Errore durante il caricamento del file', true);
  } finally {
    hideLoading();
  }
}

// Build unified cropper options (shared by preview, print, and download)
function buildProcessOptions() {
  const customX = parseFloat(inpCoordX.value);
  const customY = parseFloat(inpCoordY.value);
  const customW = parseFloat(inpCoordW.value);
  const customH = parseFloat(inpCoordH.value);

  return {
    courierId: activeCourier,
    pageIndex: currentPage,
    manualRotation,
    skuText: settings.overlaySku ? (settings.skuText || '') : '',
    customCrop: activeCourier === 'custom' ? {
      x: Number.isFinite(customX) && customX >= 0 ? customX : 0,
      y: Number.isFinite(customY) && customY >= 0 ? customY : 0,
      width: Number.isFinite(customW) && customW >= 20 ? customW : 288,
      height: Number.isFinite(customH) && customH >= 20 ? customH : 432
    } : null
  };
}

// Process Document through Cropper Engine (with generation guard against race conditions)
async function processCurrentDocument() {
  if (!rawPdfBytes) return;

  const myReqId = ++renderRequestId;
  const dim = DIMENSIONS[settings.targetFormat] || DIMENSIONS['4x6'];
  showLoading(`Ottimizzazione per stampante termica ${dim.shortName}...`);

  try {
    const res = await cropper.processPdf(rawPdfBytes, buildProcessOptions());

    // Discard stale results if a newer render request started while awaiting
    if (myReqId !== renderRequestId) return;

    processedResult = res;
    totalPages = res.totalPages;
    currentPage = res.currentPage;

    // Update Preview
    previewImage.src = res.previewDataUrl;
    previewImage.classList.remove('hidden');
    previewPlaceholder.classList.add('hidden');

    // Update Pages
    pageIndicator.textContent = `${currentPage} / ${totalPages}`;
    btnPrevPage.disabled = currentPage <= 1;
    btnNextPage.disabled = currentPage >= totalPages;

    // Update Courier Display if Auto
    updateCourierPillUI(res.carrier);

    // Enable Actions
    btnPrint.disabled = false;
    btnDownload.disabled = false;
  } catch (err) {
    if (myReqId !== renderRequestId) return;
    console.error('Cropper error:', err);
    showToast(`Errore: ${err.message}`, true);
  } finally {
    if (myReqId === renderRequestId) {
      hideLoading();
    }
  }
}

// Handle Print - supports single and multi-page (preserving customCrop & rotation)
async function handlePrint() {
  if (!rawPdfBytes) return;

  showLoading('Preparazione stampa per tutti i fogli...');
  try {
    let printUrls = [];

    if (totalPages > 1) {
      const allRes = await cropper.processAllPages(rawPdfBytes, buildProcessOptions());
      printUrls = allRes.previewDataUrls;
    } else if (processedResult) {
      printUrls = [processedResult.previewDataUrl];
    }

    if (printUrls.length === 0) throw new Error('Nessuna etichetta pronta per la stampa');

    const printData = {
      labels: printUrls,
      autoprint: settings.autoprint,
      format: settings.targetFormat,
      timestamp: Date.now()
    };

    await chrome.storage.local.set({ pendingPrintJob: printData });
    chrome.tabs.create({ url: chrome.runtime.getURL('print/print.html') });
  } catch (e) {
    console.error(e);
    showToast('Errore durante l\'avvio della stampa', true);
  } finally {
    hideLoading();
  }
}

// Handle Download - supports single and multi-page (preserving customCrop & format suffix)
async function handleDownload() {
  if (!rawPdfBytes) return;

  const dim = DIMENSIONS[settings.targetFormat] || DIMENSIONS['4x6'];
  showLoading(`Generazione PDF ${dim.shortName} vettoriale...`);
  try {
    let outputPdfBytes;

    if (totalPages > 1) {
      const allRes = await cropper.processAllPages(rawPdfBytes, buildProcessOptions());
      outputPdfBytes = allRes.multiPagePdfBytes;
    } else if (processedResult) {
      outputPdfBytes = processedResult.croppedPdfBytes;
    }

    if (!outputPdfBytes) throw new Error('Nessun dato PDF generato');

    const blob = new Blob([outputPdfBytes], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);

    const safeName = sanitizeDownloadBaseName(currentFileName);
    const fmtSuffix = settings.targetFormat === 'A6' ? 'A6' : '4x6';
    const filename = `${safeName}_${fmtSuffix}_termico.pdf`;

    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 10000);

    showToast('Download completato!');
  } catch (e) {
    console.error(e);
    showToast('Errore durante il download', true);
  } finally {
    hideLoading();
  }
}

function sanitizeDownloadBaseName(name) {
  return String(name || 'etichetta')
    .replace(/\.(pdf|png|jpe?g|webp)$/i, '')
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(/\s+/g, '_')
    .slice(0, 80) || 'etichetta';
}

// Handle Reset
function handleReset() {
  renderRequestId++;
  rawPdfBytes = null;
  processedResult = null;
  currentPage = 1;
  totalPages = 1;
  manualRotation = 0;

  fileInput.value = '';
  loadedFileBadge.classList.add('hidden');
  previewImage.classList.add('hidden');
  previewImage.src = '';
  previewPlaceholder.classList.remove('hidden');

  btnPrint.disabled = true;
  btnDownload.disabled = true;
  btnPrevPage.disabled = true;
  btnNextPage.disabled = true;
  pageIndicator.textContent = '1 / 1';
  lblRotation.textContent = '0°';
  updateCourierPillUI();

  showToast('Reimpostato');
}

// Handle Pending Label from Content Script / Context Menu
async function handlePendingLabel(labelInfo) {
  if (labelInfo && labelInfo.url) {
    showLoading('Caricamento etichetta...');
    try {
      const bytes = await fetchBytesFromTabOrUrl(labelInfo.url);
      const pdfBytes = await ensurePdfBytes(bytes);

      currentFileName = labelInfo.filename || 'etichetta_vinted.pdf';
      rawPdfBytes = pdfBytes;
      loadedFileName.textContent = currentFileName;
      loadedFileBadge.classList.remove('hidden');
      currentPage = 1;
      manualRotation = 0;
      lblRotation.textContent = '0°';

      await processCurrentDocument();
      showToast('Etichetta pronta per la stampa!');
    } catch (e) {
      console.warn('Pending label fetch:', e);
      showToast('Impossibile scaricare l\'etichetta: verifica il login o carica il PDF', true);
    } finally {
      hideLoading();
    }
  }
}

// Toast Notification (with timer cancellation and error/success SVG icons)
function showToast(msg, isError = false) {
  clearTimeout(toastTimer);
  toastMessage.textContent = msg;
  toastIcon.style.color = isError ? 'var(--apple-red)' : 'var(--apple-green)';
  toastIcon.innerHTML = isError
    ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>'
    : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>';

  appleToast.classList.remove('hidden');
  toastTimer = setTimeout(() => {
    appleToast.classList.add('hidden');
  }, 2800);
}

// Loading Spinner Overlay
function showLoading(text) {
  loadingText.textContent = text || 'Elaborazione...';
  loadingOverlay.classList.remove('hidden');
}

function hideLoading() {
  loadingOverlay.classList.add('hidden');
}
