import { AuthService } from '../services/AuthService.js';
import { ProfessorService } from '../services/ProfessorService.js';
import { MatriculaService } from '../services/MatriculaService.js';
import {
  initTheme,
  formatDateTime,
  escapeHtml,
  statusTagDisciplina,
  showToast,
} from './theme.js';

initTheme();

let professorAtual = null;
let turmasLista = [];
let turmaSelecionadaId = null;
let termoBusca = '';

const DIAS_SEMANA = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex'];
const FAIXAS_HORARIO = [
  { faixa: '07:00–08:40', aulas: '1ª–2ª aulas', intervaloApos: '08:40–08:50' },
  { faixa: '08:50–10:30', aulas: '3ª–4ª aulas', intervaloApos: '10:30–10:40' },
  { faixa: '10:40–12:20', aulas: '5ª–6ª aulas', intervaloApos: null },
];

function switchProfView(view) {
  document.getElementById('viewProfGrade').classList.toggle('d-none', view !== 'grade');
  document.getElementById('viewProfTurmas').classList.toggle('d-none', view !== 'turmas');

  document.querySelectorAll('.sga-nav-btn[data-prof-view]').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-prof-view') === view);
  });
  document.querySelectorAll('.d-md-none [data-prof-view]').forEach((btn) => {
    const isActive = btn.getAttribute('data-prof-view') === view;
    btn.classList.toggle('btn-accent', isActive);
    btn.classList.toggle('btn-outline-editorial', !isActive);
  });
}

async function boot() {
  professorAtual = await AuthService.exigirPerfil('professor');
  if (!professorAtual) return;

  document.getElementById('userNameDisplay').textContent = professorAtual.nome;
  document.getElementById('userRegDisplay').textContent =
    professorAtual.registroAcademico || professorAtual.email;

  document.getElementById('btnLogout').addEventListener('click', async () => {
    await AuthService.logout();
    window.location.href = 'index.html';
  });

  document.querySelectorAll('[data-prof-view]').forEach((btn) => {
    btn.addEventListener('click', () => switchProfView(btn.getAttribute('data-prof-view')));
  });

  await carregar();
}

async function carregar() {
  try {
    const { curriculoAtivo, turmas } = await ProfessorService.carregarPortalProfessor(
      professorAtual.id
    );
    turmasLista = turmas;
    turmaSelecionadaId = turmas[0]?.disciplina.id || null;

    const totalAlunos = turmas.reduce((acc, t) => acc + t.alunos.length, 0);
    const comQuorum = turmas.filter((t) =>
      t.disciplina.atingirQuorumMinimo(t.alunos.length)
    ).length;

    document.getElementById('metricSemestreProf').textContent = curriculoAtivo?.semestre || '—';
    document.getElementById('metricQtdTurmas').textContent = String(turmas.length).padStart(2, '0');
    document.getElementById('metricTotalAlunosProf').textContent = String(totalAlunos).padStart(2, '0');
    document.getElementById('metricQuorumProf').textContent = `${comQuorum} / ${turmas.length}`;

    renderGradeProfessor();
    renderSeletor();
    renderTurmaAtiva();
  } catch (err) {
    showToast(err.message || 'Erro ao carregar disciplinas do professor.', 'error');
  }
}

function renderGradeProfessor() {
  const tbody = document.getElementById('tbodyGradeProfessor');
  if (!tbody) return;

  const mapaSlots = new Map();
  turmasLista.forEach((t) => {
    MatriculaService.extrairSlotsHorario(t.disciplina.horario).forEach((slot) => {
      mapaSlots.set(slot, t);
    });
  });

  tbody.innerHTML = FAIXAS_HORARIO.map(({ faixa, aulas, intervaloApos }) => {
    const celulas = DIAS_SEMANA.map((dia) => {
      const turma = mapaSlots.get(`${dia} ${faixa}`);
      if (!turma) {
        return '<td class="timetable-empty"></td>';
      }
      const d = turma.disciplina;
      const semQuorum = !d.atingirQuorumMinimo(turma.alunos.length);
      const optCls = semQuorum ? 'timetable-event--opt' : '';
      return `
        <td>
          <div class="timetable-event ${optCls}" style="cursor:pointer;" data-grade-turma="${d.id}" title="Clique para ver os alunos de ${escapeHtml(d.codigo)}">
            <div class="timetable-event-name">${escapeHtml(d.nome)}</div>
            <div class="timetable-event-room">${escapeHtml(d.sala)} · ${turma.alunos.length}/${d.maxAlunos}</div>
          </div>
        </td>
      `;
    }).join('');

    const breakRow = intervaloApos
      ? `<tr class="timetable-break-row"><td colspan="6"><span>Intervalo · ${intervaloApos}</span></td></tr>`
      : '';

    return `
      <tr>
        <td class="timetable-slot-time">
          <div>${faixa}</div>
          <div class="text-secondary fw-normal" style="font-size:0.7rem;">${aulas}</div>
        </td>
        ${celulas}
      </tr>
      ${breakRow}
    `;
  }).join('');

  tbody.querySelectorAll('[data-grade-turma]').forEach((card) => {
    card.addEventListener('click', () => {
      turmaSelecionadaId = card.getAttribute('data-grade-turma');
      termoBusca = '';
      renderSeletor();
      renderTurmaAtiva();
      switchProfView('turmas');
    });
  });
}

function renderSeletor() {
  const el = document.getElementById('turmaSelector');
  if (!turmasLista.length) {
    el.innerHTML = '';
    return;
  }

  el.innerHTML = turmasLista
    .map((t) => {
      const ativo = t.disciplina.id === turmaSelecionadaId ? 'active' : '';
      return `
        <button type="button" class="turma-tab-btn ${ativo}" data-select-turma="${t.disciplina.id}">
          <div class="font-mono-tabular fw-semibold small">${escapeHtml(t.disciplina.codigo)}</div>
          <div class="small text-secondary">${t.alunos.length} aluno(s)</div>
        </button>
      `;
    })
    .join('');

  el.querySelectorAll('[data-select-turma]').forEach((btn) => {
    btn.addEventListener('click', () => {
      turmaSelecionadaId = btn.getAttribute('data-select-turma');
      termoBusca = '';
      renderSeletor();
      renderTurmaAtiva();
    });
  });
}

function exportarCsv(turma) {
  const cabecalho = ['Ordem', 'Registro', 'Nome', 'Email', 'Modalidade', 'Data Matricula'];
  const linhas = turma.alunos.map((a, i) => [
    i + 1,
    a.registroAcademico,
    a.nome,
    a.email,
    a.tipo,
    formatDateTime(a.dataMatricula),
  ]);
  const csv = [cabecalho, ...linhas]
    .map((row) =>
      row
        .map((v) => `"${String(v ?? '').replace(/^([\s]*[=+@-]|[\t\r\n])/, "'$1").replaceAll('"', '""')}"`)
        .join(';')
    )
    .join('\n');

  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `chamada-${turma.disciplina.codigo.toLowerCase()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  showToast(`Lista de chamada ${turma.disciplina.codigo} exportada em CSV.`);
}

function renderTurmaAtiva() {
  const panel = document.getElementById('turmaAtivaPanel');
  const turma = turmasLista.find((t) => t.disciplina.id === turmaSelecionadaId);

  if (!turma) {
    panel.innerHTML =
      '<div class="p-4 text-center text-secondary">Nenhuma disciplina atribuída a você no currículo atual.</div>';
    return;
  }

  const d = turma.disciplina;
  const quorumOk = d.atingirQuorumMinimo(turma.alunos.length);
  const quorumTag = quorumOk
    ? '<span class="tech-tag tech-tag--ok">Quórum atingido (&ge;3)</span>'
    : `<span class="tech-tag tech-tag--warn">Abaixo do mínimo (${turma.alunos.length}/3)</span>`;

  const filtrados = turma.alunos.filter(
    (a) =>
      !termoBusca ||
      a.nome.toLowerCase().includes(termoBusca) ||
      a.registroAcademico.toLowerCase().includes(termoBusca)
  );

  const linhas = filtrados.length
    ? filtrados
        .map(
          (a, i) => `
            <tr>
              <td class="font-mono-tabular text-secondary">${String(i + 1).padStart(2, '0')}</td>
              <td class="font-mono-tabular">${escapeHtml(a.registroAcademico)}</td>
              <td class="fw-medium">${escapeHtml(a.nome)}</td>
              <td class="font-mono-tabular small">${escapeHtml(a.email)}</td>
              <td>
                <span class="tech-tag ${a.tipo === 'OBRIGATORIA' ? 'tech-tag--accent' : ''}">
                  ${a.tipo === 'OBRIGATORIA' ? 'Obrigatória' : 'Optativa'}
                </span>
              </td>
              <td class="font-mono-tabular small text-end">${formatDateTime(a.dataMatricula)}</td>
              <td class="print-only-col">______________________</td>
            </tr>
          `
        )
        .join('')
    : '<tr><td colspan="6" class="text-center py-4 text-secondary">Nenhum aluno encontrado nesta turma.</td></tr>';

  panel.innerHTML = `
    <div class="panel-head">
      <div>
        <h2 class="panel-title">${escapeHtml(d.codigo)} — ${escapeHtml(d.nome)}</h2>
        <p class="panel-subtitle">${escapeHtml(turma.cursoNome)} · ${d.periodo}º Período · ${d.cargaHoraria}h · ${escapeHtml(d.horario)} · ${escapeHtml(d.sala)}</p>
      </div>
      <div class="d-flex flex-wrap align-items-center gap-2">
        <span class="tech-tag font-mono-tabular">${turma.alunos.length} / ${d.maxAlunos} alunos</span>
        ${quorumTag}
        ${statusTagDisciplina(d.status)}
      </div>
    </div>
    <div class="px-3 py-2 border-bottom d-flex flex-wrap align-items-center justify-content-between gap-2 no-print" style="background:var(--bg-subtle);">
      <input type="search" id="buscaAlunoTurma" class="form-control form-control-sm" value="${escapeHtml(termoBusca)}" placeholder="Buscar aluno por nome ou RA..." style="max-width:260px;" />
      <div class="d-flex gap-2">
        <button type="button" id="btnExportarCsv" class="btn btn-sm btn-outline-editorial">Exportar CSV</button>
        <button type="button" id="btnImprimirTurma" class="btn btn-sm btn-outline-editorial">Imprimir chamada</button>
      </div>
    </div>
    <div class="table-responsive">
      <table class="table table-editorial table-hover">
        <thead>
          <tr>
            <th>#</th>
            <th>Registro</th>
            <th>Aluno matriculado</th>
            <th>E-mail</th>
            <th>Modalidade</th>
            <th class="text-end">Data da matrícula</th>
            <th class="print-only-col" style="width:160px;">Assinatura</th>
          </tr>
        </thead>
        <tbody>${linhas}</tbody>
      </table>
    </div>
  `;

  document.getElementById('buscaAlunoTurma').addEventListener('input', (e) => {
    termoBusca = e.target.value.trim().toLowerCase();
    renderTurmaAtiva();
    const inp = document.getElementById('buscaAlunoTurma');
    inp.focus();
    inp.setSelectionRange(inp.value.length, inp.value.length);
  });

  document.getElementById('btnExportarCsv').addEventListener('click', () => exportarCsv(turma));
  document.getElementById('btnImprimirTurma').addEventListener('click', () => window.print());
}

boot();