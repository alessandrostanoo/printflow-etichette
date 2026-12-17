/**
 * PrintFlow 4x6 - Background Service Worker (v2.2)
 * Handles extension lifecycle, context menus, tab notifications,
 * download capture for Vinted dynamic labels, and popup/workspace routing.
 */

chrome.runtime.onInstalled.addListener(() => {
  // Ensure default settings exist
  chrome.storage.local.get('printflow_settings', (data) => {
    if (!data.printflow_settings) {
      chrome.storage.local.set({
        printflow_settings: {
          targetFormat: '4x6',
          contrastBoost: true,
          vintedIntegration: true,
          autoprint: true,
          overlaySku: false,
          skuText: '',
          activeCourier: 'auto'
        }
      });
    }
  });

  // Recreate Context Menu safely (prevents duplicate-id runtime.lastError on reload/update)
  if (chrome.contextMenus) {
    chrome.contextMenus.removeAll(() => {
      void chrome.runtime.lastError;
      chrome.contextMenus.create({
        id: 'printflow-crop-link',
        title: 'PrintFlow: Ritaglia & Stampa 4×6',
        contexts: ['link', 'page']
      }, () => {
        void chrome.runtime.lastError;
      });
    });
  }
});

// Handle Context Menu clicks safely with popup or Studio fallback
if (chrome.contextMenus && chrome.contextMenus.onClicked) {
  chrome.contextMenus.onClicked.addListener(async (info) => {
    if (info.menuItemId === 'printflow-crop-link') {
      const targetUrl = info.linkUrl || info.pageUrl;
      if (targetUrl) {
        await queueLabelAndOpenUI(targetUrl, extractFilenameFromUrl(targetUrl, 'etichetta.pdf'));
      }
    }
  });
}

// Listen to messages from content scripts & popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || !message.type) return false;

  if (message.type === 'PROCESS_AND_PRINT') {
    queueLabelAndOpenUI(message.url, message.filename || 'etichetta_vinted.pdf')
      .then(() => sendResponse({ success: true }))
      .catch((err) => sendResponse({ success: false, error: err?.message || 'Errore apertura PrintFlow' }));
    return true;
  }

  if (message.type === 'ARM_DOWNLOAD_CAPTURE') {
    chrome.storage.local.set({
      downloadCaptureUntil: Date.now() + 30000
    })
      .then(() => sendResponse({ success: true }))
      .catch((err) => sendResponse({ success: false, error: err?.message }));
    return true;
  }

  if (message.type === 'CLEAR_GLOBAL_BADGE') {
    chrome.action.setBadgeText({ text: '' }).catch(() => {});
    sendResponse({ success: true });
    return false;
  }

  return false;
});

async function queueLabelAndOpenUI(url, filename) {
  await chrome.storage.local.set({
    pendingCroppedLabel: {
      url,
      filename: filename || 'etichetta.pdf',
      timestamp: Date.now()
    }
  });

  try {
    if (chrome.action && typeof chrome.action.openPopup === 'function') {
      await chrome.action.openPopup();
    } else {
      await chrome.tabs.create({ url: chrome.runtime.getURL('workspace/workspace.html') });
    }
  } catch (_) {
    await chrome.tabs.create({ url: chrome.runtime.getURL('workspace/workspace.html') });
  }
}

function extractFilenameFromUrl(url, fallback = 'etichetta.pdf') {
  try {
    const parsed = new URL(url);
    const seg = parsed.pathname.split('/').filter(Boolean).pop();
    if (seg && seg.length > 2 && seg.length < 120) {
      return decodeURIComponent(seg);
    }
  } catch (_) {}
  return fallback;
}

// Detect PDFs in active tab and show badge
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab && tab.url) {
    const url = tab.url.toLowerCase();
    const isPdf = url.endsWith('.pdf') ||
                  url.includes('.pdf?') ||
                  url.includes('/shipping_label') ||
                  url.includes('/labels/');

    if (isPdf) {
      chrome.action.setBadgeText({ text: '4×6', tabId }).catch(() => {});
      chrome.action.setBadgeBackgroundColor({ color: '#0071E3', tabId }).catch(() => {});
    } else {
      chrome.action.setBadgeText({ text: '', tabId }).catch(() => {});
    }
  }
});

// Watch downloads for PDF shipping labels (supports armed 1-click capture from Vinted SPA buttons)
if (chrome.downloads && chrome.downloads.onCreated) {
  chrome.downloads.onCreated.addListener(async (downloadItem) => {
    const rawUrl = downloadItem.finalUrl || downloadItem.url || '';
    const lowerUrl = rawUrl.toLowerCase();
    const mime = (downloadItem.mime || '').toLowerCase();
    const fname = (downloadItem.filename || '').toLowerCase();

    const isPdfDownload =
      mime.includes('pdf') ||
      lowerUrl.includes('/shipping_labels/') ||
      lowerUrl.includes('/shipping_label') ||
      lowerUrl.endsWith('.pdf') ||
      lowerUrl.includes('.pdf?') ||
      fname.endsWith('.pdf');

    if (!isPdfDownload || !rawUrl || rawUrl.startsWith('blob:')) return;

    try {
      const { downloadCaptureUntil = 0 } = await chrome.storage.local.get('downloadCaptureUntil');
      const isArmed = downloadCaptureUntil > Date.now();

      if (isArmed) {
        await chrome.storage.local.remove('downloadCaptureUntil');
        const labelName = extractFilenameFromUrl(rawUrl, 'etichetta_vinted.pdf');
        await queueLabelAndOpenUI(rawUrl, labelName);
        return;
      }

      // Passive shipping label detection: show subtle green badge without interrupting user
      const isLikelyShipping =
        lowerUrl.includes('vinted') ||
        lowerUrl.includes('wallapop') ||
        lowerUrl.includes('leboncoin') ||
        lowerUrl.includes('shipping_label') ||
        lowerUrl.includes('amazonaws.com') ||
        lowerUrl.includes('cloudfront.net');

      if (isLikelyShipping) {
        chrome.action.setBadgeText({ text: 'NEW' }).catch(() => {});
        chrome.action.setBadgeBackgroundColor({ color: '#34C759' }).catch(() => {});
      }
    } catch (e) {
      console.warn('[PrintFlow BG] Download listener error:', e);
    }
  });
}
