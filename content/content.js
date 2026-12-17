/**
 * PrintFlow 4x6 - Marketplace Content Script (v2.2)
 * Automatically detects shipping labels on Vinted, Wallapop, Leboncoin, Vestiaire
 * and adds an Apple-style 1-click "Stampa 4×6" thermal button.
 * Preserves case-sensitive signed S3/CloudFront URLs and reacts live to settings changes.
 */

(function () {
  'use strict';

  const INJECTED_ATTR = 'data-printflow-injected';
  const BUTTON_CLASS = 'printflow-vinted-pill';

  let observer = null;
  let isEnabled = true;

  // Initialize based on stored settings
  chrome.storage.local.get('printflow_settings', (data) => {
    const settings = data.printflow_settings || {};
    isEnabled = settings.vintedIntegration !== false;
    if (isEnabled) {
      startObserver();
    }
  });

  // React live when user toggles integration in popup settings
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'local' || !changes.printflow_settings) return;
    const newSettings = changes.printflow_settings.newValue || {};
    const nextEnabled = newSettings.vintedIntegration !== false;

    if (nextEnabled && !isEnabled) {
      isEnabled = true;
      startObserver();
    } else if (!nextEnabled && isEnabled) {
      isEnabled = false;
      stopObserverAndCleanup();
    }
  });

  function startObserver() {
    if (!document.body) {
      window.addEventListener('DOMContentLoaded', startObserver, { once: true });
      return;
    }
    scanAndInject();
    if (!observer) {
      observer = new MutationObserver(debounce(scanAndInject, 350));
      observer.observe(document.body, { childList: true, subtree: true });
    }
  }

  function stopObserverAndCleanup() {
    if (observer) {
      observer.disconnect();
      observer = null;
    }
    document.querySelectorAll(`.${BUTTON_CLASS}`).forEach((el) => el.remove());
    document.querySelectorAll(`[${INJECTED_ATTR}]`).forEach((el) => el.removeAttribute(INJECTED_ATTR));
  }

  function resolveAbsoluteUrl(rawHref) {
    if (!rawHref) return '';
    const trimmed = rawHref.trim();
    if (!trimmed || trimmed.startsWith('#') || trimmed.toLowerCase().startsWith('javascript:')) {
      return '';
    }
    try {
      return new URL(trimmed, window.location.href).href;
    } catch (_) {
      return '';
    }
  }

  function isExcludedUrl(hrefLower) {
    if (!hrefLower) return false;
    return (
      hrefLower.includes('/help') ||
      hrefLower.includes('/faq') ||
      hrefLower.includes('/hc/') ||
      hrefLower.includes('/support') ||
      hrefLower.includes('/how_it_works') ||
      hrefLower.includes('/terms') ||
      hrefLower.includes('/privacy')
    );
  }

  function scanAndInject() {
    if (!isEnabled || !document.body) return;

    const candidates = document.querySelectorAll('a, button, [role="button"]');

    for (const el of candidates) {
      if (el.hasAttribute(INJECTED_ATTR) || el.classList.contains(BUTTON_CLASS)) continue;
      if (el.offsetParent === null) continue; // Ignore hidden elements

      const text = (el.textContent || '').trim().toLowerCase();
      // IMPORTANT: Keep rawHref case-sensitive for signed S3/CloudFront tokens!
      const rawHref = el.getAttribute('href') || '';
      const resolvedHref = resolveAbsoluteUrl(rawHref);
      const hrefLower = resolvedHref.toLowerCase();
      const testId = (el.getAttribute('data-testid') || '').toLowerCase();

      if (isExcludedUrl(hrefLower)) continue;

      const isLabelElement =
        testId.includes('shipping-label') ||
        testId.includes('get-shipping-label') ||
        text.includes('scarica etichetta') ||
        text.includes('scarica l’etichetta') ||
        text.includes("scarica l'etichetta") ||
        text.includes('stampa etichetta') ||
        text.includes("stampa l'etichetta") ||
        text.includes('stampa l’etichetta') ||
        text.includes('download label') ||
        text.includes('download shipping label') ||
        text.includes('get shipping label') ||
        text.includes('get label') ||
        text.includes('print shipping label') ||
        text.includes('print label') ||
        text.includes('bordereau') ||
        text.includes("bon d'envoi") ||
        text.includes('versandschein') ||
        text.includes('versandetikett') ||
        text.includes('etykiet') ||
        text.includes('etiqueta') ||
        text.includes('verzendlabel') ||
        hrefLower.includes('/shipping_labels/') ||
        hrefLower.includes('/labels/') ||
        (hrefLower.endsWith('.pdf') && (
          hrefLower.includes('vinted') ||
          hrefLower.includes('wallapop') ||
          hrefLower.includes('leboncoin') ||
          hrefLower.includes('amazonaws') ||
          hrefLower.includes('cloudfront')
        ));

      if (isLabelElement) {
        el.setAttribute(INJECTED_ATTR, 'true');
        injectThermalButton(el, resolvedHref);
      }
    }
  }

  function injectThermalButton(targetEl, exactResolvedUrl) {
    const btn = document.createElement('button');
    btn.className = BUTTON_CLASS;
    btn.type = 'button';
    btn.title = 'Ritaglia e Stampa istantaneamente per stampante termica 4×6" (PrintFlow)';

    const iconSvg =
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3">' +
      '<polyline points="6 9 6 2 18 2 18 9"></polyline>' +
      '<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path>' +
      '<rect x="6" y="14" width="12" height="8"></rect>' +
      '</svg>' +
      '<span>Stampa 4×6</span>';
    btn.innerHTML = iconSvg;

    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();

      // Prevent duplicate clicks while processing
      if (btn.classList.contains('loading')) return;

      btn.classList.add('loading');
      btn.innerHTML = '<span class="printflow-vinted-spinner"></span> Elaborazione...';

      const resetBtn = () => {
        btn.classList.remove('loading');
        btn.innerHTML = iconSvg;
      };

      try {
        // Re-check target href dynamically in case React updated it after injection
        const liveHref = resolveAbsoluteUrl(targetEl.getAttribute('href') || '');
        const labelUrl = liveHref || exactResolvedUrl;

        // If target is a dynamic SPA action button without a direct URL, arm download capture and trigger click
        if (!labelUrl) {
          chrome.runtime.sendMessage({ type: 'ARM_DOWNLOAD_CAPTURE' }, () => {
            void chrome.runtime.lastError;
            targetEl.click();
          });
          showPageToast('Generazione etichetta in corso... PrintFlow è in ascolto');
          setTimeout(resetBtn, 1600);
          return;
        }

        // Send exact case-sensitive URL to extension background service worker
        chrome.runtime.sendMessage({
          type: 'PROCESS_AND_PRINT',
          url: labelUrl,
          filename: 'etichetta_vinted.pdf'
        }, () => {
          if (chrome.runtime.lastError) {
            console.warn('[PrintFlow]', chrome.runtime.lastError.message);
            showPageToast('Impossibile contattare PrintFlow: ricarica la pagina', true);
          } else {
            showPageToast('Etichetta inviata a PrintFlow 4×6!');
          }
          setTimeout(resetBtn, 1200);
        });
      } catch (err) {
        console.error('[PrintFlow] Click error:', err);
        showPageToast('Errore durante l\'apertura dell\'etichetta', true);
        setTimeout(resetBtn, 1200);
      }
    });

    if (targetEl.parentNode) {
      targetEl.parentNode.insertBefore(btn, targetEl.nextSibling);
    }
  }

  function showPageToast(msg, isError = false) {
    const existing = document.querySelector('.printflow-page-toast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.className = 'printflow-page-toast';

    const svgNs = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNs, 'svg');
    svg.setAttribute('width', '15');
    svg.setAttribute('height', '15');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', isError ? '#FF3B30' : '#34C759');
    svg.setAttribute('stroke-width', '2.5');

    if (isError) {
      const circle = document.createElementNS(svgNs, 'circle');
      circle.setAttribute('cx', '12');
      circle.setAttribute('cy', '12');
      circle.setAttribute('r', '10');
      const l1 = document.createElementNS(svgNs, 'line');
      l1.setAttribute('x1', '12'); l1.setAttribute('y1', '8'); l1.setAttribute('x2', '12'); l1.setAttribute('y2', '12');
      const l2 = document.createElementNS(svgNs, 'line');
      l2.setAttribute('x1', '12'); l2.setAttribute('y1', '16'); l2.setAttribute('x2', '12.01'); l2.setAttribute('y2', '16');
      svg.append(circle, l1, l2);
    } else {
      const poly = document.createElementNS(svgNs, 'polyline');
      poly.setAttribute('points', '20 6 9 17 4 12');
      svg.appendChild(poly);
    }

    const span = document.createElement('span');
    span.textContent = msg; // Safe against XSS

    toast.append(svg, span);
    document.body.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(-10px)';
      toast.style.transition = 'all 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, 3200);
  }

  function debounce(func, wait) {
    let timeout;
    return function (...args) {
      clearTimeout(timeout);
      timeout = setTimeout(() => func.apply(this, args), wait);
    };
  }
})();
