import { DataStore } from '../services/DataStore.js';

const THEME_KEY = 'pucminas_diw_lab03_theme';

export function initTheme() {
  const saved = localStorage.getItem(THEME_KEY) || 'light';
  applyTheme(saved);

  const btn = document.getElementById('btnThemeToggle');
  if (btn) {
    btn.addEventListener('click', () => {
      const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      applyTheme(next);
    });
  }
}

export function applyTheme(theme) {
  const normalized = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', normalized);
  document.documentElement.setAttribute('data-bs-theme', normalized);
  localStorage.setItem(THEME_KEY, normalized);
  const label = document.getElementById('themeToggleLabel');
  if (label) {
    label.textContent = normalized === 'dark' ? 'Claro' : 'Escuro';
  }
}

export function renderConnectionTag() {
  const el = document.getElementById('connectionStatusTag');
  if (!el) return;
  if (DataStore.isRemote()) {
    el.className = 'tech-tag tech-tag--ok';
    el.textContent = 'Supabase Conectado';
  } else {
    el.className = 'tech-tag tech-tag--warn';
    el.textContent = 'Modo Local';
  }
}

export function formatCurrency(value) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(Number(value || 0));
}

export function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d);
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function statusTagDisciplina(status) {
  const map = {
    ABERTA: { cls: 'tech-tag--ok', label: 'Aberta' },
    ENCERRADA: { cls: 'tech-tag--warn', label: 'Lotada (60)' },
    ATIVA: { cls: 'tech-tag--ok', label: 'Ativa' },
    CANCELADA: { cls: 'tech-tag--danger', label: 'Cancelada' },
  };
  const info = map[status] || { cls: '', label: status || '—' };
  return `<span class="tech-tag ${info.cls}">${info.label}</span>`;
}

export function showToast(message, type = 'ok') {
  let container = document.getElementById('toastContainer');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toastContainer';
    container.className = 'position-fixed bottom-0 end-0 p-3 no-print';
    container.style.zIndex = '1090';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  const mod = type === 'error' ? 'toast-editorial--error' : 'toast-editorial--ok';
  toast.className = `toast-editorial ${mod} px-3 py-2 mb-2 shadow-sm d-flex align-items-center justify-content-between gap-3`;
  toast.innerHTML = `
    <span>${escapeHtml(message)}</span>
    <button type="button" class="btn-close btn-close-sm" aria-label="Fechar"></button>
  `;
  toast.querySelector('button').addEventListener('click', () => toast.remove());
  container.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 4200);
}

/**
 * Modal de confirmação Bootstrap 5 reutilizável para ações críticas.
 */
export function confirmAction({
  title = 'Confirmar ação',
  message = 'Deseja continuar?',
  confirmLabel = 'Confirmar',
  danger = false,
}) {
  return new Promise((resolve) => {
    let modalEl = document.getElementById('globalConfirmModal');
    if (!modalEl) {
      modalEl = document.createElement('div');
      modalEl.id = 'globalConfirmModal';
      modalEl.className = 'modal fade';
      modalEl.tabIndex = -1;
      modalEl.innerHTML = `
        <div class="modal-dialog modal-dialog-centered">
          <div class="modal-content">
            <div class="modal-header">
              <h5 class="modal-title fw-semibold" id="globalConfirmTitle"></h5>
              <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Fechar"></button>
            </div>
            <div class="modal-body small text-secondary" id="globalConfirmMessage"></div>
            <div class="modal-footer">
              <button type="button" class="btn btn-sm btn-outline-editorial" data-bs-dismiss="modal">Voltar</button>
              <button type="button" class="btn btn-sm" id="globalConfirmBtn"></button>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(modalEl);
    }

    modalEl.querySelector('#globalConfirmTitle').textContent = title;
    modalEl.querySelector('#globalConfirmMessage').textContent = message;
    const confirmBtn = modalEl.querySelector('#globalConfirmBtn');
    confirmBtn.textContent = confirmLabel;
    confirmBtn.className = danger ? 'btn btn-sm btn-danger' : 'btn btn-sm btn-accent';

    let resolved = false;
    const finish = (val) => {
      if (resolved) return;
      resolved = true;
      resolve(val);
    };

    const modal = window.bootstrap?.Modal?.getOrCreateInstance(modalEl);
    if (!modal) {
      finish(window.confirm(message));
      return;
    }

    const onConfirm = () => {
      confirmBtn.removeEventListener('click', onConfirm);
      modal.hide();
      finish(true);
    };
    const onHidden = () => {
      modalEl.removeEventListener('hidden.bs.modal', onHidden);
      confirmBtn.removeEventListener('click', onConfirm);
      finish(false);
    };

    confirmBtn.addEventListener('click', onConfirm);
    modalEl.addEventListener('hidden.bs.modal', onHidden);
    modal.show();
  });
}
