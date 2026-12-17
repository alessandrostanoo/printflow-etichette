document.addEventListener('DOMContentLoaded', async () => {
  const container = document.getElementById('print-container');
  const btnPrint = document.getElementById('btn-print');
  const btnClose = document.getElementById('btn-close');
  const dynamicStyle = document.getElementById('dynamic-print-style');
  const formatHint = document.getElementById('lbl-format-hint');
  const countBadge = document.getElementById('lbl-count-badge');

  btnPrint.addEventListener('click', () => window.print());
  btnClose.addEventListener('click', () => window.close());

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      window.close();
    }
  });

  // Load print job from storage
  const { pendingPrintJob } = await chrome.storage.local.get('pendingPrintJob');
  const validLabels = (pendingPrintJob && Array.isArray(pendingPrintJob.labels))
    ? pendingPrintJob.labels.filter((url) => typeof url === 'string' && url.startsWith('data:image/'))
    : [];

  if (validLabels.length === 0) {
    const msg = document.createElement('p');
    msg.style.cssText = 'color: #94A3B8; text-align: center; margin-top: 40px; font-size: 14px;';
    msg.textContent = 'Nessuna etichetta da stampare.';
    container.appendChild(msg);
    if (countBadge) countBadge.textContent = '0 etichette';
    return;
  }

  if (countBadge) {
    countBadge.textContent = `${validLabels.length} ${validLabels.length === 1 ? 'etichetta' : 'etichette'}`;
  }

  // Handle format (4x6" vs A6) cleanly overriding BOTH @media print and @media screen
  if (pendingPrintJob.format === 'A6') {
    document.title = 'Stampa Etichetta Termica A6';
    dynamicStyle.textContent = `
      @page {
        size: 105mm 148mm;
        margin: 0;
      }
      @media print {
        .thermal-print-page {
          width: 105mm !important;
          height: 148mm !important;
        }
        .thermal-print-page img {
          width: 105mm !important;
          height: 148mm !important;
        }
      }
      @media screen {
        .thermal-print-page {
          width: 397px;
          height: 559px;
        }
      }
    `;
    if (formatHint) {
      formatHint.textContent = 'Imposta la stampante con formato A6 (105×148 mm) e margini a zero.';
    }
  }

  // Render each label page using safe DOM creation (zero innerHTML interpolation)
  const images = [];
  validLabels.forEach((url, idx) => {
    const pageDiv = document.createElement('div');
    pageDiv.className = 'thermal-print-page';

    const img = document.createElement('img');
    img.src = url;
    img.alt = `Etichetta Termica ${idx + 1}`;

    pageDiv.appendChild(img);
    container.appendChild(pageDiv);
    images.push(img);
  });

  // Wait for all images to decode/load, then trigger native print dialog once
  let loadedCount = 0;
  let printTriggered = false;

  function onAllImagesLoaded() {
    if (printTriggered) return;
    printTriggered = true;
    if (pendingPrintJob.autoprint !== false) {
      setTimeout(() => {
        window.focus();
        window.print();
      }, 300);
    }
  }

  function markLoaded() {
    loadedCount++;
    if (loadedCount >= images.length) {
      onAllImagesLoaded();
    }
  }

  images.forEach((img) => {
    if (img.complete && img.naturalWidth > 0) {
      markLoaded();
    } else {
      img.addEventListener('load', markLoaded, { once: true });
      img.addEventListener('error', markLoaded, { once: true });
    }
  });
});
