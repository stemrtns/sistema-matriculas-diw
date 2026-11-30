import { AuthService } from '../services/AuthService.js';
import { DataStore } from '../services/DataStore.js';
import { initTheme, showToast } from './theme.js';

initTheme();

const loginForm = document.getElementById('loginForm');
const emailInput = document.getElementById('loginEmail');
const senhaInput = document.getElementById('loginSenha');
const errorBox = document.getElementById('loginError');
const demoBlock = document.getElementById('demoQuickAccess');
const btnResetDemo = document.getElementById('btnResetDemo');

AuthService.getSessaoAtual().then((usuario) => {
  if (usuario) {
    window.location.href = AuthService.rotaPorPerfil(usuario);
  }
});

if (DataStore.isRemote() && demoBlock) {
  demoBlock.classList.add('d-none');
}

document.querySelectorAll('[data-toggle-pass]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const input = document.getElementById(btn.getAttribute('data-toggle-pass'));
    if (!input) return;
    input.type = input.type === 'password' ? 'text' : 'password';
  });
});

async function realizarLogin(email, senha) {
  errorBox.classList.add('d-none');
  try {
    const usuario = await AuthService.login(email, senha);
    window.location.href = AuthService.rotaPorPerfil(usuario);
  } catch (err) {
    errorBox.textContent = err.message || 'Falha ao autenticar.';
    errorBox.classList.remove('d-none');
  }
}

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  await realizarLogin(emailInput.value, senhaInput.value);
});

document.querySelectorAll('[data-demo-email]').forEach((btn) => {
  btn.addEventListener('click', async () => {
    const email = btn.getAttribute('data-demo-email');
    const senha = btn.getAttribute('data-demo-pass');
    emailInput.value = email;
    senhaInput.value = senha;
    await realizarLogin(email, senha);
  });
});

if (btnResetDemo) {
  btnResetDemo.addEventListener('click', () => {
    DataStore.resetDemoState();
    showToast('Base de dados restaurada para o estado inicial.');
  });
}

const campusBgImg = document.getElementById('campusBgImg');
const campusCaption = document.getElementById('campusCaption');
document.querySelectorAll('[data-campus-img]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const src = btn.getAttribute('data-campus-img');
    const cap = btn.getAttribute('data-campus-caption');
    const fb = btn.getAttribute('data-campus-fallback') || 'assets/img/campus-pucminas.jpg';
    if (campusBgImg && src) {
      campusBgImg.onerror = () => {
        campusBgImg.onerror = null;
        campusBgImg.src = fb;
      };
      campusBgImg.src = src;
      campusBgImg.alt = btn.textContent.trim();
    }
    if (campusCaption && cap) campusCaption.textContent = cap;
    document.querySelectorAll('[data-campus-img]').forEach((b) => b.classList.toggle('active', b === btn));
  });
});