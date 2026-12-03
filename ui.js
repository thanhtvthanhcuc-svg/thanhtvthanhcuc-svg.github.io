// Shared Modal & Toast UI controllers
import { escapeHtml } from './utils.js';

const backdrop = () => document.getElementById('modalBackdrop');
const dialog = () => document.getElementById('modalDialog');
const titleEl = () => document.getElementById('modalTitle');
const bodyEl = () => document.getElementById('modalBody');
const footerEl = () => document.getElementById('modalFooter');

export function initModalEvents() {
  const closeBtn = document.getElementById('modalCloseBtn');
  closeBtn?.addEventListener('click', closeModal);
  backdrop()?.addEventListener('click', (e) => {
    if (e.target === backdrop()) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !backdrop()?.hidden) closeModal();
  });
}

export function openModal({ title, bodyHtml, footerHtml = '', large = false, onOpen = null }) {
  titleEl().textContent = title;
  bodyEl().innerHTML = bodyHtml;
  const f = footerEl();
  if (footerHtml) {
    f.innerHTML = footerHtml;
    f.hidden = false;
  } else {
    f.innerHTML = '';
    f.hidden = true;
  }
  dialog().classList.toggle('modal-lg', Boolean(large));
  backdrop().hidden = false;
  backdrop().setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  if (typeof onOpen === 'function') {
    onOpen(bodyEl(), f);
  }
}

export function closeModal() {
  backdrop().hidden = true;
  backdrop().setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
}

export function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `<span>${escapeHtml(message)}</span>`;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(8px)';
    el.style.transition = 'all 200ms ease';
    setTimeout(() => el.remove(), 220);
  }, 3000);
}
