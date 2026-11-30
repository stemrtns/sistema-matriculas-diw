import { AuthService } from '../services/AuthService.js';
import { SecretariaService } from '../services/SecretariaService.js';
import {
  initTheme,
  formatCurrency,
  formatDate,
  formatDateTime,
  escapeHtml,
  statusTagDisciplina,
  showToast,
  confirmAction,
} from './theme.js';

initTheme();

let state = null;
let usuarioLogado = null;

function getModal(id) {
  return window.bootstrap?.Modal?.getOrCreateInstance(document.getElementById(id));
}

async function boot() {
  usuarioLogado = await AuthService.exigirPerfil('secretaria');
  if (!usuarioLogado) return;

  document.getElementById('userNameDisplay').textContent = usuarioLogado.nome;
  document.getElementById('btnLogout').addEventListener('click', async () => {
    await AuthService.logout();
    window.location.href = 'index.html';
  });

  bindEvents();
  await recarregar();
}

async function recarregar() {
  try {
    state = await SecretariaService.carregarPainelCompleto();
    renderMetricas();
    renderCurriculos();
    renderCursos();
    renderDisciplinas();
    renderUsuarios();
    renderMatriculasSec();
    renderCobrancas();
    preencherSelects();
  } catch (err) {
    showToast(err.message || 'Erro ao carregar dados da secretaria.', 'error');
  }
}

function contarInscritos(disciplinaId) {
  return state.matriculas.filter((m) => m.disciplina_id === disciplinaId).length;
}

function renderMetricas() {
  const currAtivo = state.curriculos[0];
  const alunos = state.usuarios.filter((u) => u.perfil === 'aluno').length;
  const professores = state.usuarios.filter((u) => u.perfil === 'professor').length;
  const ativas = state.disciplinas.filter((d) => d.status === 'ABERTA' || d.status === 'ATIVA').length;

  document.getElementById('metricSemestre').textContent = currAtivo ? currAtivo.semestre : '—';
  document.getElementById('metricPeriodoNota').textContent = currAtivo
    ? currAtivo.estaEmPeriodoDeMatricula()
      ? 'Período de matrículas aberto'
      : 'Período encerrado'
    : 'Sem currículo ativo';

  document.getElementById('metricCursos').textContent = String(state.cursos.length).padStart(2, '0');
  document.getElementById('metricDisciplinas').textContent = `${ativas} / ${state.disciplinas.length}`;
  document.getElementById('metricPessoas').textContent = `${alunos} / ${professores}`;
}

function renderQuorumSummary() {
  const bar = document.getElementById('quorumSummaryBar');
  if (!bar) return;
  const comQuorum = state.disciplinas.filter((d) => contarInscritos(d.id) >= d.minAlunos).length;
  const abaixo = state.disciplinas.length - comQuorum;
  bar.innerHTML = `
    <div>
      <strong>Semáforo de quórum em tempo real:</strong>
      <span class="ms-2">${state.disciplinas.length} disciplinas ofertadas</span>
    </div>
    <div class="d-flex flex-wrap gap-2">
      <span class="tech-tag tech-tag--ok">${comQuorum} com quórum (&ge; 3 alunos)</span>
      <span class="tech-tag tech-tag--warn">${abaixo} abaixo do mínimo (&lt; 3)</span>
    </div>
  `;
}

function renderCurriculos() {
  renderQuorumSummary();
  const tbody = document.getElementById('tbodyCurriculos');
  if (!state.curriculos.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="text-center py-4 text-secondary">Nenhum currículo semestral cadastrado.</td></tr>';
    return;
  }

  tbody.innerHTML = state.curriculos
    .map((c) => {
      const curso = state.cursos.find((cr) => cr.id === c.cursoId);
      const aberto = c.estaEmPeriodoDeMatricula();
      const tag = aberto
        ? '<span class="tech-tag tech-tag--ok">Período aberto</span>'
        : '<span class="tech-tag tech-tag--warn">Encerrado</span>';
      const acao = c.periodoAberto
        ? `<button class="btn btn-sm btn-accent" data-action="encerrar-periodo" data-id="${c.id}" data-semestre="${escapeHtml(c.semestre)}">Encerrar e processar quórum</button>`
        : `<button class="btn btn-sm btn-outline-editorial" data-action="reabrir-periodo" data-id="${c.id}">Reabrir período</button>`;

      return `
        <tr>
          <td class="font-mono-tabular fw-semibold">${escapeHtml(c.semestre)}</td>
          <td>${escapeHtml(curso ? curso.nome : 'Todos os cursos')}</td>
          <td class="font-mono-tabular">${formatDate(c.inicioMatriculas)} — ${formatDate(c.fimMatriculas)}</td>
          <td>${tag}</td>
          <td class="text-end">${acao}</td>
        </tr>
      `;
    })
    .join('');

  tbody.querySelectorAll('[data-action="encerrar-periodo"]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-id');
      const semestre = btn.getAttribute('data-semestre');
      const discs = state.disciplinas.filter((d) => d.curriculoId === id);
      const prevAtivas = discs.filter((d) => contarInscritos(d.id) >= d.minAlunos).length;
      const prevCanc = discs.length - prevAtivas;

      const ok = await confirmAction({
        title: `Encerrar período ${semestre}`,
        message: `Com a ocupação atual, ${prevAtivas} disciplina(s) ficarão ATIVAS (>= 3 alunos) e ${prevCanc} serão CANCELADAS (< 3 alunos). Deseja confirmar o fechamento?`,
        confirmLabel: 'Confirmar fechamento',
        danger: true,
      });
      if (!ok) return;

      try {
        const res = await SecretariaService.encerrarPeriodo(id);
        showToast(`Período encerrado: ${res.ativas} ativa(s) e ${res.canceladas} cancelada(s).`);
        await recarregar();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  tbody.querySelectorAll('[data-action="reabrir-periodo"]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await SecretariaService.reabrirPeriodo(btn.getAttribute('data-id'));
        showToast('Período de matrículas reaberto.');
        await recarregar();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

function renderCursos() {
  const tbody = document.getElementById('tbodyCursos');
  tbody.innerHTML = state.cursos
    .map((c) => {
      const qtdDisc = state.disciplinas.filter((d) => d.cursoId === c.id).length;
      return `
        <tr>
          <td class="font-mono-tabular fw-semibold">${escapeHtml(c.codigo)}</td>
          <td class="fw-medium">${escapeHtml(c.nome)}</td>
          <td class="font-mono-tabular text-end">${c.creditosTotais} cr</td>
          <td class="font-mono-tabular text-end">${qtdDisc}</td>
          <td class="text-end">
            <div class="d-inline-flex gap-1">
              <button class="btn btn-sm btn-outline-editorial" data-edit-curso="${c.id}">Editar</button>
              <button class="btn btn-sm btn-outline-editorial text-danger" data-remove-curso="${c.id}" data-nome="${escapeHtml(c.nome)}">Excluir</button>
            </div>
          </td>
        </tr>
      `;
    })
    .join('');

  tbody.querySelectorAll('[data-edit-curso]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const c = state.cursos.find((item) => item.id === btn.getAttribute('data-edit-curso'));
      if (!c) return;
      document.getElementById('cursoId').value = c.id;
      document.getElementById('cursoCodigo').value = c.codigo;
      document.getElementById('cursoNome').value = c.nome;
      document.getElementById('cursoCreditos').value = c.creditosTotais;
      document.getElementById('cursoFormTitle').textContent = `Editar curso · ${c.codigo}`;
      getModal('modalCurso')?.show();
    });
  });

  tbody.querySelectorAll('[data-remove-curso]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await confirmAction({
        title: 'Excluir curso',
        message: `Remover o curso "${btn.getAttribute('data-nome')}" e suas disciplinas vinculadas?`,
        confirmLabel: 'Excluir',
        danger: true,
      });
      if (!ok) return;
      try {
        await SecretariaService.removerCurso(btn.getAttribute('data-remove-curso'));
        showToast('Curso removido.');
        await recarregar();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

function renderDisciplinas() {
  const tbody = document.getElementById('tbodyDisciplinas');
  const termo = (document.getElementById('buscaDiscSec')?.value || '').trim().toLowerCase();
  const periodoF = document.getElementById('filtroPeriodoSec')?.value || 'todos';
  const lista = state.disciplinas.filter((d) => {
    if (periodoF !== 'todos' && String(d.periodo) !== periodoF) return false;
    return !termo || d.codigo.toLowerCase().includes(termo) || d.nome.toLowerCase().includes(termo);
  });

  if (!lista.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="text-center py-4 text-secondary">Nenhuma disciplina encontrada.</td></tr>';
    return;
  }

  tbody.innerHTML = lista
    .map((d) => {
      const curso = state.cursos.find((c) => c.id === d.cursoId);
      const prof = state.usuarios.find((u) => u.id === d.professorId);
      const inscritos = contarInscritos(d.id);
      const pct = Math.min(100, Math.round((inscritos / d.maxAlunos) * 100));
      const fillClass =
        inscritos >= d.maxAlunos ? 'quota-fill--full' : inscritos < d.minAlunos ? 'quota-fill--low' : '';

      return `
        <tr role="row">
          <td data-rotulo="Código" role="cell" class="font-mono-tabular fw-semibold">${escapeHtml(d.codigo)}</td>
          <td data-rotulo="Disciplina" role="cell">
            <div class="fw-medium">${escapeHtml(d.nome)}</div>
            <div class="small text-secondary">${d.periodo}º Período · ${d.cargaHoraria}h · ${escapeHtml(prof?.nome || 'Sem docente')}</div>
          </td>
          <td data-rotulo="Créditos" role="cell" class="font-mono-tabular text-end">${d.creditos} cr</td>
          <td data-rotulo="Mensalidade" role="cell" class="font-mono-tabular text-end">${formatCurrency(d.valorMensalidade)}</td>
          <td data-rotulo="Ocupação" role="cell">
            <div class="d-flex align-items-center gap-2">
              <span class="font-mono-tabular small">${inscritos}/${d.maxAlunos}</span>
              <div class="quota-bar flex-grow-1">
                <div class="quota-fill ${fillClass}" style="width: ${pct}%"></div>
              </div>
            </div>
            <div class="small text-secondary" style="font-size:0.73rem;">${inscritos >= d.minAlunos ? 'Quórum atingido' : `Faltam ${d.minAlunos - inscritos} p/ mínimo`}</div>
          </td>
          <td data-rotulo="Situação" role="cell">${statusTagDisciplina(d.status)}</td>
          <td data-rotulo="Ações" role="cell" class="text-end">
            <div class="d-inline-flex gap-1">
              <button class="btn btn-sm btn-outline-editorial" data-view-disc="${d.id}">Turma</button>
              <button class="btn btn-sm btn-outline-editorial" data-edit-disc="${d.id}">Editar</button>
              <button class="btn btn-sm btn-outline-editorial text-danger" data-remove-disc="${d.id}" data-nome="${escapeHtml(d.codigo + ' — ' + d.nome)}">Excluir</button>
            </div>
          </td>
        </tr>
      `;
    })
    .join('');

  tbody.querySelectorAll('[data-view-disc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const d = state.disciplinas.find((item) => item.id === btn.getAttribute('data-view-disc'));
      if (!d) return;
      const prof = state.usuarios.find((u) => u.id === d.professorId);
      const alunos = state.matriculas
        .filter((m) => m.disciplina_id === d.id)
        .map((m) => ({
          tipo: m.tipo,
          user: state.usuarios.find((u) => u.id === m.aluno_id),
        }));
      document.getElementById('turmaDetalheTitle').textContent = `${d.codigo} — ${d.nome}`;
      const rows = alunos.length
        ? alunos.map((a, i) => `<tr><td class="font-mono-tabular">${String(i + 1).padStart(2, '0')}</td><td class="font-mono-tabular">${escapeHtml(a.user?.registroAcademico || '—')}</td><td>${escapeHtml(a.user?.nome || 'Aluno')}</td><td><span class="tech-tag">${a.tipo === 'OBRIGATORIA' ? 'Obrigatória' : 'Optativa'}</span></td></tr>`).join('')
        : '<tr><td colspan="4" class="text-center py-3 text-secondary">Nenhum aluno matriculado nesta turma.</td></tr>';
      document.getElementById('turmaDetalheBody').innerHTML = `
        <div class="row g-2 mb-3 small">
          <div class="col-md-6"><strong>Docente:</strong> ${escapeHtml(prof?.nome || 'A definir')}</div>
          <div class="col-md-6"><strong>Horário:</strong> <span class="font-mono-tabular">${escapeHtml(d.horario)}</span></div>
          <div class="col-md-6"><strong>Local:</strong> ${escapeHtml(d.sala)}</div>
          <div class="col-md-6"><strong>Ocupação:</strong> ${alunos.length} / ${d.maxAlunos} (mín. ${d.minAlunos})</div>
        </div>
        <table class="table table-sm table-editorial border">
          <thead><tr><th>#</th><th>RA</th><th>Aluno</th><th>Modalidade</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      `;
      getModal('modalTurmaDetalhe')?.show();
    });
  });

  tbody.querySelectorAll('[data-edit-disc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const d = state.disciplinas.find((item) => item.id === btn.getAttribute('data-edit-disc'));
      if (!d) return;
      document.getElementById('discId').value = d.id;
      document.getElementById('discCodigo').value = d.codigo;
      document.getElementById('discNome').value = d.nome;
      document.getElementById('discPeriodo').value = d.periodo;
      document.getElementById('discCargaHoraria').value = d.cargaHoraria;
      document.getElementById('discCreditos').value = d.creditos;
      document.getElementById('discHorario').value = d.horario || '';
      document.getElementById('discSala').value = d.sala || '';
      document.getElementById('discRequisito').value = d.requisito || '—';
      document.getElementById('discValor').value = d.valorMensalidade;
      document.getElementById('discCursoId').value = d.cursoId || '';
      document.getElementById('discCurriculoId').value = d.curriculoId || '';
      document.getElementById('discProfessorId').value = d.professorId || '';
      document.getElementById('discFormTitle').textContent = `Editar disciplina · ${d.codigo}`;
      getModal('modalDisciplina')?.show();
    });
  });

  tbody.querySelectorAll('[data-remove-disc]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await confirmAction({
        title: 'Excluir disciplina',
        message: `Deseja excluir a disciplina ${btn.getAttribute('data-nome')}? As matrículas vinculadas também serão removidas.`,
        confirmLabel: 'Excluir',
        danger: true,
      });
      if (!ok) return;
      try {
        await SecretariaService.removerDisciplina(btn.getAttribute('data-remove-disc'));
        showToast('Disciplina excluída.');
        await recarregar();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

function renderUsuarios() {
  const tbody = document.getElementById('tbodyUsuarios');
  const filtro = document.getElementById('filtroPerfilUsuario')?.value || 'todos';
  const termo = (document.getElementById('buscaUsrSec')?.value || '').trim().toLowerCase();
  const lista = state.usuarios.filter((u) => {
    if (filtro !== 'todos' && u.perfil !== filtro) return false;
    if (termo && !(u.nome.toLowerCase().includes(termo) || u.email.toLowerCase().includes(termo))) return false;
    return true;
  });

  tbody.innerHTML = lista
    .map((u) => {
      const tagClass =
        u.perfil === 'secretaria' ? 'tech-tag--accent' : u.perfil === 'professor' ? 'tech-tag--ok' : '';
      const label = u.perfil === 'secretaria' ? 'Secretaria' : u.perfil === 'professor' ? 'Professor' : 'Aluno';
      const podeExcluir = u.id !== usuarioLogado?.id;
      return `
        <tr>
          <td class="font-mono-tabular">${escapeHtml(u.registroAcademico || '—')}</td>
          <td class="fw-medium">${escapeHtml(u.nome)}</td>
          <td class="font-mono-tabular small">${escapeHtml(u.email)}</td>
          <td><span class="tech-tag ${tagClass}">${label}</span></td>
          <td class="text-end">
            <div class="d-inline-flex gap-1">
              <button class="btn btn-sm btn-outline-editorial" data-edit-user="${u.id}">Editar</button>
              ${
                podeExcluir
                  ? `<button class="btn btn-sm btn-outline-editorial text-danger" data-remove-user="${u.id}" data-nome="${escapeHtml(u.nome)}">Excluir</button>`
                  : ''
              }
            </div>
          </td>
        </tr>
      `;
    })
    .join('');

  tbody.querySelectorAll('[data-edit-user]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const u = state.usuarios.find((item) => item.id === btn.getAttribute('data-edit-user'));
      if (!u) return;
      document.getElementById('usrId').value = u.id;
      document.getElementById('usrPerfil').value = u.perfil;
      const uc = document.getElementById('usrCursoId');
      if (uc && u.cursoId) uc.value = u.cursoId;
      document.getElementById('usrNome').value = u.nome;
      document.getElementById('usrEmail').value = u.email;
      document.getElementById('usrRegistro').value = u.registroAcademico || '';
      document.getElementById('usrSenha').value = '';
      document.getElementById('usrSenha').required = false;
      document.getElementById('usrFormTitle').textContent = `Editar usuário · ${u.nome}`;
      getModal('modalUsuario')?.show();
    });
  });

  tbody.querySelectorAll('[data-remove-user]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await confirmAction({
        title: 'Excluir usuário',
        message: `Remover a conta de "${btn.getAttribute('data-nome')}" do sistema?`,
        confirmLabel: 'Excluir',
        danger: true,
      });
      if (!ok) return;
      try {
        await SecretariaService.removerUsuario(btn.getAttribute('data-remove-user'), usuarioLogado.id);
        showToast('Usuário removido.');
        await recarregar();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}


function renderMatriculasSec() {
  const tbody = document.getElementById('tbodyMatriculasSec');
  if (!tbody) return;
  const filtro = document.getElementById('filtroStatusMatriculaSec')?.value || 'todas';
  const todas = state.matriculasTodas || state.matriculas || [];

  const filtradas = todas.filter((m) => {
    const st = m.status_secretaria || (m.status === 'CANCELADA' ? 'INDEFERIDA' : 'PENDENTE');
    if (filtro !== 'todas' && st !== filtro) return false;
    return true;
  });

  if (!filtradas.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="text-center py-4 text-secondary">Nenhuma solicitação encontrada para este filtro.</td></tr>';
    return;
  }

  tbody.innerHTML = filtradas
    .map((m) => {
      const aluno = state.usuarios.find((u) => u.id === m.aluno_id);
      const disc = state.disciplinas.find((d) => d.id === m.disciplina_id);
      const st = m.status_secretaria || (m.status === 'CANCELADA' ? 'INDEFERIDA' : 'PENDENTE');
      let badge = '<span class="tech-tag tech-tag--warn">Aguardando análise</span>';
      if (st === 'DEFERIDA') badge = '<span class="tech-tag tech-tag--ok">✓ Aceita</span>';
      if (st === 'INDEFERIDA') badge = '<span class="tech-tag tech-tag--danger">× Recusada</span>';

      const acoes =
        m.status === 'CONFIRMADA'
          ? `
            <div class="d-inline-flex gap-1">
              ${st !== 'DEFERIDA' ? `<button class="btn btn-sm btn-accent" data-decidir-mat="${m.id}" data-decisao="DEFERIDA">Aceitar</button>` : ''}
              <button class="btn btn-sm btn-outline-editorial text-danger" data-decidir-mat="${m.id}" data-decisao="INDEFERIDA" data-desc="${escapeHtml((aluno?.nome || 'Aluno') + ' em ' + (disc?.codigo || ''))}">Recusar</button>
            </div>
          `
          : '<span class="small text-secondary">Cancelada</span>';

      return `
        <tr>
          <td>
            <div class="fw-semibold">${escapeHtml(aluno?.nome || 'Aluno')}</div>
            <div class="small text-secondary font-mono-tabular">${escapeHtml(aluno?.registroAcademico || '—')}</div>
          </td>
          <td>
            <div class="fw-medium">${escapeHtml(disc ? `${disc.codigo} · ${disc.nome}` : 'Disciplina')}</div>
            <div class="small text-secondary font-mono-tabular">${escapeHtml(disc?.horario || '—')}</div>
          </td>
          <td><span class="tech-tag ${m.tipo === 'OBRIGATORIA' ? 'tech-tag--accent' : ''}">${m.tipo === 'OBRIGATORIA' ? 'Obrigatória' : 'Optativa'}</span></td>
          <td>${badge}</td>
          <td class="text-end">${acoes}</td>
        </tr>
      `;
    })
    .join('');

  tbody.querySelectorAll('[data-decidir-mat]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-decidir-mat');
      const decisao = btn.getAttribute('data-decisao');
      if (decisao === 'INDEFERIDA') {
        const ok = await confirmAction({
          title: 'Recusar solicitação de matrícula',
          message: `Deseja recusar a matrícula de ${btn.getAttribute('data-desc')}? A vaga será liberada e a cobrança estornada.`,
          confirmLabel: 'Recusar matrícula',
          danger: true,
        });
        if (!ok) return;
      }
      try {
        await SecretariaService.avaliarMatricula({ matriculaId: id, decisao });
        showToast(decisao === 'DEFERIDA' ? 'Matrícula aceita pela Secretaria.' : 'Matrícula recusada e cobrança estornada.');
        await recarregar();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

function renderCobrancas() {
  const tbody = document.getElementById('tbodyCobrancasSec');
  if (!state.cobrancas.length) {
    tbody.innerHTML = '<tr><td colspan="4" class="text-center py-4 text-secondary">Nenhuma notificação enviada ao Sistema de Cobranças.</td></tr>';
    return;
  }

  tbody.innerHTML = state.cobrancas
    .slice(0, 20)
    .map((c) => {
      const aluno = state.usuarios.find((u) => u.id === c.aluno_id);
      const cls = c.status === 'ESTORNADA' ? 'tech-tag--warn' : 'tech-tag--ok';
      const label = c.status === 'ESTORNADA' ? 'Estornada' : 'Notificada';
      return `
        <tr>
          <td class="font-mono-tabular small">${formatDateTime(c.notificado_em)}</td>
          <td class="fw-medium">${escapeHtml(aluno?.nome || 'Aluno')}</td>
          <td class="small">${escapeHtml(c.descricao)}</td>
          <td class="text-end font-mono-tabular">
            ${formatCurrency(c.valor_total)}
            <span class="tech-tag ${cls} ms-2">${label}</span>
          </td>
        </tr>
      `;
    })
    .join('');
}

function preencherSelects() {
  const cursoOptions = state.cursos
    .map((c) => `<option value="${c.id}">${escapeHtml(c.codigo)} — ${escapeHtml(c.nome)}</option>`)
    .join('');
  document.getElementById('discCursoId').innerHTML = cursoOptions;
  const usrCursoSel = document.getElementById('usrCursoId');
  if (usrCursoSel) usrCursoSel.innerHTML = cursoOptions;
  document.getElementById('currCursoId').innerHTML = `<option value="">Todos os cursos</option>${cursoOptions}`;

  const profOptions = state.usuarios
    .filter((u) => u.perfil === 'professor')
    .map((p) => `<option value="${p.id}">${escapeHtml(p.nome)}</option>`)
    .join('');
  document.getElementById('discProfessorId').innerHTML = `<option value="">Sem docente definido</option>${profOptions}`;

  const currOptions = state.curriculos
    .map((c) => `<option value="${c.id}">${escapeHtml(c.semestre)}</option>`)
    .join('');
  document.getElementById('discCurriculoId').innerHTML = currOptions;
}

function bindEvents() {
  document.getElementById('btnNovoCurriculo').addEventListener('click', () => {
    document.getElementById('formCurriculo').reset();
    getModal('modalCurriculo')?.show();
  });

  document.getElementById('btnNovaDisciplina').addEventListener('click', () => {
    document.getElementById('formDisciplina').reset();
    document.getElementById('discId').value = '';
    document.getElementById('discFormTitle').textContent = 'Nova disciplina';
    getModal('modalDisciplina')?.show();
  });

  document.getElementById('btnNovoCurso').addEventListener('click', () => {
    document.getElementById('formCurso').reset();
    document.getElementById('cursoId').value = '';
    document.getElementById('cursoFormTitle').textContent = 'Novo curso';
    getModal('modalCurso')?.show();
  });

  document.getElementById('btnNovoUsuario').addEventListener('click', () => {
    document.getElementById('formUsuario').reset();
    document.getElementById('usrId').value = '';
    document.getElementById('usrSenha').required = true;
    document.getElementById('usrFormTitle').textContent = 'Novo usuário';
    getModal('modalUsuario')?.show();
  });

  document.getElementById('formCurso').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    try {
      const editando = Boolean(f.cursoId.value);
      await SecretariaService.salvarCurso({
        id: f.cursoId.value || undefined,
        codigo: f.cursoCodigo.value,
        nome: f.cursoNome.value,
        creditosTotais: f.cursoCreditos.value,
      });
      getModal('modalCurso')?.hide();
      showToast(editando ? 'Curso atualizado com sucesso.' : 'Curso cadastrado com sucesso.');
      await recarregar();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  document.getElementById('formDisciplina').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    try {
      const editando = Boolean(f.discId.value);
      await SecretariaService.salvarDisciplina({
        id: f.discId.value || undefined,
        codigo: f.discCodigo.value,
        nome: f.discNome.value,
        periodo: f.discPeriodo.value,
        cargaHoraria: f.discCargaHoraria.value,
        creditos: f.discCreditos.value,
        horario: f.discHorario.value,
        sala: f.discSala.value,
        requisito: f.discRequisito.value,
        valorMensalidade: f.discValor.value,
        cursoId: f.discCursoId.value,
        curriculoId: f.discCurriculoId.value,
        professorId: f.discProfessorId.value,
      });
      getModal('modalDisciplina')?.hide();
      showToast(editando ? 'Disciplina atualizada com sucesso.' : 'Disciplina adicionada ao currículo.');
      await recarregar();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  document.getElementById('formUsuario').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    try {
      const editando = Boolean(f.usrId.value);
      await SecretariaService.salvarUsuario({
        id: f.usrId.value || undefined,
        nome: f.usrNome.value,
        email: f.usrEmail.value,
        senha: f.usrSenha.value,
        registroAcademico: f.usrRegistro.value,
        cursoId: f.usrCursoId?.value || null,
        perfil: f.usrPerfil.value,
      });
      getModal('modalUsuario')?.hide();
      showToast(editando ? 'Usuário atualizado com sucesso.' : 'Usuário cadastrado com sucesso.');
      await recarregar();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  document.getElementById('formCurriculo').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    try {
      await SecretariaService.gerarCurriculo({
        semestre: f.currSemestre.value,
        cursoId: f.currCursoId.value,
        inicioMatriculas: f.currInicio.value,
        fimMatriculas: f.currFim.value,
      });
      getModal('modalCurriculo')?.hide();
      showToast('Currículo semestral criado e período de matrículas aberto.');
      await recarregar();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  document.getElementById('buscaDiscSec').addEventListener('input', renderDisciplinas);
  document.getElementById('filtroPeriodoSec').addEventListener('change', renderDisciplinas);
  document.getElementById('buscaUsrSec').addEventListener('input', renderUsuarios);
  document.getElementById('filtroPerfilUsuario').addEventListener('change', renderUsuarios);
  document.getElementById('filtroStatusMatriculaSec')?.addEventListener('change', renderMatriculasSec);
  document.getElementById('btnDeferirTodas')?.addEventListener('click', async () => {
    try {
      const ativo = state.curriculos[0];
      await SecretariaService.deferirTodasPendentes(ativo?.id);
      showToast('Todas as solicitações pendentes foram aceitas.');
      await recarregar();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

boot();
