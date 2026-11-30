import { AuthService } from '../services/AuthService.js';
import { MatriculaService } from '../services/MatriculaService.js';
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

let alunoAtual = null;
let portalData = null;

const DIAS_SEMANA = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex'];
const FAIXAS_HORARIO = [
  { faixa: '07:00–08:40', aulas: '1ª–2ª aulas', intervaloApos: '08:40–08:50' },
  { faixa: '08:50–10:30', aulas: '3ª–4ª aulas', intervaloApos: '10:30–10:40' },
  { faixa: '10:40–12:20', aulas: '5ª–6ª aulas', intervaloApos: null },
];

async function boot() {
  alunoAtual = await AuthService.exigirPerfil('aluno');
  if (!alunoAtual) return;

  document.getElementById('userNameDisplay').textContent = alunoAtual.nome;
  document.getElementById('userRegDisplay').textContent = alunoAtual.registroAcademico || alunoAtual.email;
  document.getElementById('btnLogout').addEventListener('click', async () => {
    await AuthService.logout();
    window.location.href = 'index.html';
  });

  document.querySelectorAll('[data-aluno-view]').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.getAttribute('data-aluno-view')));
  });

  document.getElementById('buscaDisciplina').addEventListener('input', renderOferta);
  document.getElementById('filtroPeriodoOferta').addEventListener('change', renderOferta);
  document.getElementById('filtroStatusOferta').addEventListener('change', renderOferta);

  document.getElementById('btnAbrirComprovante').addEventListener('click', abrirComprovante);
  document.getElementById('btnComprovanteFinanceiro').addEventListener('click', abrirComprovante);
  document.getElementById('btnImprimirComprovante').addEventListener('click', () => {
    const sheet = document.getElementById('printComprovanteSheet');
    const body = document.getElementById('comprovanteBody');
    if (sheet && body) sheet.innerHTML = body.innerHTML;
    document.body.classList.add('printing-comprovante');
    const cleanup = () => {
      document.body.classList.remove('printing-comprovante');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
  });

  await recarregar();
}

function switchView(view) {
  document.getElementById('viewGrade').classList.toggle('d-none', view !== 'grade');
  document.getElementById('viewOferta').classList.toggle('d-none', view !== 'oferta');
  document.getElementById('viewCobrancas').classList.toggle('d-none', view !== 'cobrancas');

  document.querySelectorAll('.sga-nav-btn[data-aluno-view]').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-aluno-view') === view);
  });
  document.querySelectorAll('.d-md-none [data-aluno-view]').forEach((btn) => {
    const isActive = btn.getAttribute('data-aluno-view') === view;
    btn.classList.toggle('btn-accent', isActive);
    btn.classList.toggle('btn-outline-editorial', !isActive);
  });
}

async function recarregar() {
  try {
    portalData = await MatriculaService.carregarPortalAluno(alunoAtual.id);
    preencherFiltroCursos();
    renderResumo();
    renderMinhasMatriculas();
    renderGradeHoraria();
    renderOferta();
    renderCobrancas();
  } catch (err) {
    showToast(err.message || 'Erro ao carregar portal do aluno.', 'error');
  }
}

function obterCursoDoAluno() {
  if (!portalData?.cursos?.length) return null;
  if (alunoAtual?.cursoId) {
    return portalData.cursos.find((c) => c.id === alunoAtual.cursoId) || portalData.cursos[0];
  }
  return portalData.cursos[0];
}

function preencherFiltroCursos() {
  const curso = obterCursoDoAluno();
  const nomeCurso = curso?.nome || 'Engenharia de Software (Bacharelado)';
  const elHero = document.getElementById('cursoAlunoDisplay');
  const elBadge = document.getElementById('cursoFixoOferta');
  if (elHero) elHero.textContent = nomeCurso;
  if (elBadge) elBadge.textContent = `Curso: ${nomeCurso}`;
}

function contarInscritosDisciplina(disciplinaId) {
  if (portalData.ocupacao) return portalData.ocupacao[disciplinaId] ?? 0;
  return portalData.todasMatriculas.filter((m) =>
    m.disciplinaId === disciplinaId && m.curriculoId === portalData.curriculoAtivo?.id
  ).length;
}

function obterDisciplinasMatriculadas() {
  return portalData.minhasMatriculas
    .map((m) => ({
      matricula: m,
      disciplina: portalData.disciplinas.find((d) => d.id === m.disciplinaId),
    }))
    .filter((item) => Boolean(item.disciplina));
}

function avaliarParecerSecretaria(disciplina, curriculoAtivo, matricula = null) {
  if (matricula?.statusSecretaria === 'DEFERIDA' && disciplina.status !== 'CANCELADA') {
    return {
      codigo: 'ACEITA',
      rotulo: disciplina.status === 'ATIVA' ? 'Aceita pela Secretaria · Turma Ativa' : 'Aceita pela Secretaria',
      curto: disciplina.status === 'ATIVA' ? 'Aceita (Turma Ativa)' : 'Aceita pela Secretaria',
      classe: 'tech-tag--ok',
      validaFinanceiro: true,
    };
  }
  const inscritos = contarInscritosDisciplina(disciplina.id);
  const periodoFechado = Boolean(curriculoAtivo && (curriculoAtivo.processado || !curriculoAtivo.periodoAberto));

  if (disciplina.status === 'ATIVA') {
    return {
      codigo: 'ACEITA',
      rotulo: 'Aceita pela Secretaria · Turma Ativa',
      curto: 'Aceita (Turma Ativa)',
      classe: 'tech-tag--ok',
      validaFinanceiro: true,
    };
  }
  if (disciplina.status === 'CANCELADA') {
    return {
      codigo: 'CANCELADA',
      rotulo: 'Não aceita · Cancelada pela Secretaria (quórum < 3)',
      curto: 'Cancelada (quórum < 3)',
      classe: 'tech-tag--danger',
      validaFinanceiro: false,
    };
  }
  if (periodoFechado) {
    return {
      codigo: 'EM_PROCESSAMENTO',
      rotulo: 'Período encerrado · Aguardando homologação',
      curto: 'Em processamento',
      classe: 'tech-tag--warn',
      validaFinanceiro: true,
    };
  }
  if (inscritos >= disciplina.minAlunos) {
    return {
      codigo: 'AGUARDANDO_QUORUM_OK',
      rotulo: `Aguardando homologação da Secretaria · Quórum atingido (${inscritos}/${disciplina.maxAlunos})`,
      curto: `Em análise (quórum OK · ${inscritos}/${disciplina.maxAlunos})`,
      classe: 'tech-tag--accent',
      validaFinanceiro: true,
    };
  }
  return {
    codigo: 'AGUARDANDO_MINIMO',
    rotulo: `Aguardando Secretaria · Abaixo do mínimo (${inscritos}/${disciplina.minAlunos} alunos)`,
    curto: `Em análise (mín. ${inscritos}/${disciplina.minAlunos})`,
    classe: 'tech-tag--warn',
    validaFinanceiro: true,
  };
}

function renderResumo() {
  const { curriculoAtivo, minhasMatriculas } = portalData;
  const itens = obterDisciplinasMatriculadas();
  const obrigatorias = minhasMatriculas.filter((m) => m.tipo === 'OBRIGATORIA').length;
  const optativas = minhasMatriculas.filter((m) => m.tipo === 'OPTATIVA').length;

  const totalMensal = itens.reduce((acc, i) => acc + i.disciplina.valorMensalidade, 0);
  const totalCreditos = itens.reduce((acc, i) => acc + i.disciplina.creditos, 0);
  const totalHoras = itens.reduce((acc, i) => acc + i.disciplina.cargaHoraria, 0);

  document.getElementById('metricSemestreAluno').textContent = curriculoAtivo?.semestre || '—';
  document.getElementById('metricJanelaAluno').textContent = curriculoAtivo
    ? curriculoAtivo.estaEmPeriodoDeMatricula()
      ? `Aberto até ${formatDate(curriculoAtivo.fimMatriculas)}`
      : 'Período encerrado'
    : 'Sem período ativo';

  document.getElementById('metricObrigatorias').textContent = `${obrigatorias} / 4`;
  document.getElementById('metricOptativas').textContent = `${optativas} / 2`;
  document.getElementById('metricValorSemestre').textContent = formatCurrency(totalMensal);
  document.getElementById('metricCreditosAluno').textContent = `${totalHoras}h · ${totalCreditos} créditos`;

  const banner = document.getElementById('periodoFechadoBanner');
  banner.classList.toggle('d-none', !(curriculoAtivo && !curriculoAtivo.estaEmPeriodoDeMatricula()));

  const statusStrip = document.getElementById('secretariaStatusBanner');
  if (statusStrip) {
    if (!itens.length || !curriculoAtivo) {
      statusStrip.innerHTML = 'Nenhuma disciplina selecionada · <strong>Monte sua grade</strong>';
    } else {
      const pareceres = itens.map((i) => avaliarParecerSecretaria(i.disciplina, curriculoAtivo, i.matricula));
      const aceitas = pareceres.filter((p) => p.codigo === 'ACEITA').length;
      const canceladas = pareceres.filter((p) => p.codigo === 'CANCELADA').length;
      if (curriculoAtivo.processado || !curriculoAtivo.periodoAberto) {
        statusStrip.innerHTML = `Período processado pela Secretaria · <strong>${aceitas} aceita(s)${canceladas ? ` · ${canceladas} cancelada(s)` : ''}</strong>`;
      } else {
        statusStrip.innerHTML = aceitas > 0 ? `<strong>${aceitas} aceita(s) pela Secretaria</strong> · ${itens.length - aceitas} aguardando análise` : `Pré-matrícula registrada · <strong>Aguardando análise da Secretaria</strong>`;
      }
    }
  }
}

function renderMinhasMatriculas() {
  const container = document.getElementById('tbodyMinhasMatriculas');
  const { curriculoAtivo, professores } = portalData;
  const itens = obterDisciplinasMatriculadas();
  const podeCancelar = Boolean(curriculoAtivo?.estaEmPeriodoDeMatricula());

  if (!itens.length) {
    container.innerHTML =
      '<div class="py-4 text-center text-secondary small">Nenhuma disciplina matriculada neste semestre. Clique em <strong>Escolher disciplinas</strong> para montar sua grade.</div>';
    return;
  }

  container.innerHTML = itens
    .map(({ matricula, disciplina }) => {
      const prof = professores.find((p) => p.id === disciplina.professorId);
      const isOpt = matricula.tipo === 'OPTATIVA';
      const accentCls = isOpt ? 'enrolled-row--opt' : '';
      const parecer = avaliarParecerSecretaria(disciplina, curriculoAtivo, matricula);

      let pillCls = 'status-pill--ok';
      let pillText = '✓ Quórum atingido';
      if (parecer.codigo === 'ACEITA') {
        pillCls = 'status-pill--ok';
        pillText = '✓ Aceita pela Secretaria';
      } else if (parecer.codigo === 'CANCELADA') {
        pillCls = 'status-pill--danger';
        pillText = '× Cancelada (quórum < 3)';
      } else if (parecer.codigo === 'AGUARDANDO_MINIMO') {
        pillCls = 'status-pill--warn';
        pillText = '! Abaixo do mínimo';
      }

      return `
        <div class="enrolled-row ${accentCls}">
          <span class="enrolled-code-pill">${escapeHtml(disciplina.codigo)}</span>
          <div>
            <div class="enrolled-title">${escapeHtml(disciplina.nome)}</div>
            <div class="enrolled-sub">${escapeHtml(prof?.nome || 'Docente a definir')} · ${escapeHtml(disciplina.horario)} · ${escapeHtml(disciplina.sala)}</div>
          </div>
          <span class="status-pill ${pillCls}">${pillText}</span>
          <div class="text-end num-tabular fw-bold small">${formatCurrency(disciplina.valorMensalidade)}</div>
          <div class="text-end">
            ${
              podeCancelar
                ? `<button class="btn btn-sm btn-ghost-danger" data-cancel-mat="${matricula.id}" data-disc-nome="${escapeHtml(disciplina.nome)}">Cancelar</button>`
                : `<span class="small text-secondary">${parecer.codigo === 'ACEITA' ? 'Ativa' : 'Encerrada'}</span>`
            }
          </div>
        </div>
      `;
    })
    .join('');

  container.querySelectorAll('[data-cancel-mat]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await confirmAction({
        title: 'Cancelar matrícula',
        message: `Deseja cancelar sua matrícula em "${btn.getAttribute('data-disc-nome')}"? A cobrança vinculada será estornada.`,
        confirmLabel: 'Confirmar cancelamento',
        danger: true,
      });
      if (!ok) return;
      try {
        await MatriculaService.cancelarMatricula({
          matriculaId: btn.getAttribute('data-cancel-mat'),
          alunoId: alunoAtual.id,
        });
        showToast('Matrícula cancelada e estorno registrado.');
        await recarregar();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

function renderGradeHoraria() {
  const tbody = document.getElementById('tbodyGradeHoraria');
  const itens = obterDisciplinasMatriculadas();
  const mapaSlots = new Map();

  itens.forEach(({ matricula, disciplina }) => {
    MatriculaService.extrairSlotsHorario(disciplina.horario).forEach((slot) => {
      mapaSlots.set(slot, { matricula, disciplina });
    });
  });

  tbody.innerHTML = FAIXAS_HORARIO.map(({ faixa, aulas, intervaloApos }) => {
    const celulas = DIAS_SEMANA.map((dia) => {
      const match = mapaSlots.get(`${dia} ${faixa}`);
      if (!match) {
        return '<td class="timetable-empty"></td>';
      }
      const { matricula, disciplina } = match;
      const optCls = matricula.tipo === 'OPTATIVA' ? 'timetable-event--opt' : '';
      return `
        <td>
          <div class="timetable-event ${optCls}">
            <div class="timetable-event-code">${escapeHtml(disciplina.codigo)}</div>
            <div class="timetable-event-name">${escapeHtml(disciplina.nome)}</div>
            <div class="timetable-event-room">${escapeHtml(disciplina.sala)}</div>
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
          <div class="text-secondary fw-normal" style="font-size:0.68rem;">${aulas}</div>
        </td>
        ${celulas}
      </tr>
      ${breakRow}
    `;
  }).join('');
}

function renderOferta() {
  const tbody = document.getElementById('tbodyOfertaDisciplinas');
  const termo = (document.getElementById('buscaDisciplina')?.value || '').trim().toLowerCase();
  const cursoDoAluno = obterCursoDoAluno();
  const periodoFiltro = document.getElementById('filtroPeriodoOferta')?.value || 'todos';
  const statusFiltro = document.getElementById('filtroStatusOferta')?.value || 'todos';
  const { disciplinas, professores, minhasMatriculas, curriculoAtivo } = portalData;

  const periodoAberto = Boolean(curriculoAtivo?.estaEmPeriodoDeMatricula());
  const qtdObrig = minhasMatriculas.filter((m) => m.tipo === 'OBRIGATORIA').length;
  const qtdOpt = minhasMatriculas.filter((m) => m.tipo === 'OPTATIVA').length;
  const discsMatriculadas = obterDisciplinasMatriculadas().map((i) => i.disciplina);

  const filtradas = disciplinas.filter((d) => {
    if (!curriculoAtivo || d.curriculoId !== curriculoAtivo.id) return false;
    const jaInscrito = minhasMatriculas.some((m) => m.disciplinaId === d.id);
    const inscritos = contarInscritosDisciplina(d.id);
    const disponivel = !jaInscrito && periodoAberto && !d.estaLotada(inscritos) && d.status === 'ABERTA';

    if (cursoDoAluno && d.cursoId && d.cursoId !== cursoDoAluno.id) return false;
    if (periodoFiltro !== 'todos' && String(d.periodo) !== periodoFiltro) return false;
    if (statusFiltro === 'disponiveis' && (
      !disponivel || MatriculaService.verificarChoqueHorario(d, discsMatriculadas)
    )) return false;
    if (statusFiltro === 'matriculado' && !jaInscrito) return false;
    if (termo && !(d.codigo.toLowerCase().includes(termo) || d.nome.toLowerCase().includes(termo))) {
      return false;
    }
    return true;
  });

  if (!filtradas.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-secondary">Nenhuma disciplina encontrada para os filtros selecionados.</td></tr>';
    return;
  }

  tbody.innerHTML = filtradas
    .map((d) => {
      const prof = professores.find((p) => p.id === d.professorId);
      const inscritos = contarInscritosDisciplina(d.id);
      const jaInscrito = minhasMatriculas.some((m) => m.disciplinaId === d.id);
      const lotada = d.estaLotada(inscritos) || d.status !== 'ABERTA';
      const choque = !jaInscrito ? MatriculaService.verificarChoqueHorario(d, discsMatriculadas) : null;
      const pct = Math.min(100, Math.round((inscritos / d.maxAlunos) * 100));

      let acoesHtml = '';
      if (jaInscrito) {
        acoesHtml = '<span class="tech-tag tech-tag--ok">Matriculado</span>';
      } else if (!periodoAberto) {
        acoesHtml = '<span class="small text-secondary font-mono-tabular">Período fechado</span>';
      } else if (lotada) {
        acoesHtml = d.status === 'CANCELADA'
          ? '<span class="tech-tag tech-tag--danger">Turma cancelada</span>'
          : '<span class="tech-tag tech-tag--warn">Lotada</span>';
      } else if (choque) {
        acoesHtml = `<span class="tech-tag tech-tag--danger" title="Conflito com ${escapeHtml(choque.disciplina.codigo)}">Choque: ${escapeHtml(choque.disciplina.codigo)}</span>`;
      } else {
        const disObrig = !alunoAtual.podeAdicionarObrigatoria(qtdObrig) ? 'disabled' : '';
        const disOpt = !alunoAtual.podeAdicionarOptativa(qtdOpt) ? 'disabled' : '';
        acoesHtml = `
          <div class="d-inline-flex gap-1">
            <button class="btn btn-sm btn-accent" data-matricular="${d.id}" data-tipo="OBRIGATORIA" ${disObrig}>Obrigatória</button>
            <button class="btn btn-sm btn-outline-editorial" data-matricular="${d.id}" data-tipo="OPTATIVA" ${disOpt}>Optativa</button>
          </div>
        `;
      }

      return `
        <tr role="row">
          <td data-rotulo="Código" role="cell" class="font-mono-tabular fw-semibold">${escapeHtml(d.codigo)}</td>
          <td data-rotulo="Disciplina" role="cell">
            <div class="fw-medium">${escapeHtml(d.nome)}</div>
            <div class="small text-secondary">${d.periodo}º Período · ${d.cargaHoraria}h · ${escapeHtml(prof?.nome || 'Docente a definir')}</div>
          </td>
          <td data-rotulo="Horário e sala" role="cell">
            <div class="font-mono-tabular small fw-medium">${escapeHtml(d.horario)}</div>
            <div class="small text-secondary">${escapeHtml(d.sala)}</div>
          </td>
          <td data-rotulo="Mensalidade" role="cell" class="font-mono-tabular text-end">${formatCurrency(d.valorMensalidade)}</td>
          <td data-rotulo="Ocupação" role="cell">
            <div class="d-flex align-items-center gap-2">
              <span class="font-mono-tabular small">${inscritos}/${d.maxAlunos}</span>
              <div class="quota-bar flex-grow-1">
                <div class="quota-fill ${inscritos >= d.maxAlunos ? 'quota-fill--full' : inscritos < d.minAlunos ? 'quota-fill--low' : ''}" style="width:${pct}%"></div>
              </div>
            </div>
          </td>
          <td data-rotulo="Matrícula" role="cell" class="text-end">${acoesHtml}</td>
        </tr>
      `;
    })
    .join('');

  tbody.querySelectorAll('[data-matricular]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const disciplinaId = btn.getAttribute('data-matricular');
      const tipo = btn.getAttribute('data-tipo');
      try {
        await MatriculaService.matricular({
          aluno: alunoAtual,
          disciplinaId,
          curriculoId: curriculoAtivo.id,
          tipo,
        });
        showToast('Matrícula confirmada! Horário adicionado à grade e Sistema de Cobranças notificado.');
        await recarregar();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

function renderCobrancas() {
  const tbody = document.getElementById('tbodyCobrancasAluno');
  const { cobrancas } = portalData;
  const itens = obterDisciplinasMatriculadas();
  const totalMensal = itens.reduce((acc, i) => acc + i.disciplina.valorMensalidade, 0);
  const totalHoras = itens.reduce((acc, i) => acc + i.disciplina.cargaHoraria, 0);

  document.getElementById('resumoFinanceiroBar').innerHTML = `
    <div>
      <strong>Parcela mensal estimada:</strong> <span class="font-mono-tabular">${formatCurrency(totalMensal)}</span>
      <span class="text-secondary ms-2">(${itens.length} disciplina(s) · ${totalHoras}h semestrais)</span>
    </div>
    <span class="tech-tag tech-tag--ok">Registro interno de cobrança</span>
  `;

  if (!cobrancas.length) {
    tbody.innerHTML = '<tr><td colspan="4" class="text-center py-4 text-secondary">Nenhum registro de cobrança.</td></tr>';
    return;
  }

  tbody.innerHTML = cobrancas
    .map((c) => {
      const cls = c.status === 'ESTORNADA' ? 'tech-tag--warn' : 'tech-tag--ok';
      const label = c.status === 'ESTORNADA' ? 'Estornada' : 'Notificada';
      return `
        <tr>
          <td class="font-mono-tabular small">${formatDateTime(c.notificado_em)}</td>
          <td class="small">${escapeHtml(c.descricao)}</td>
          <td class="font-mono-tabular text-end">${formatCurrency(c.valor_total)}</td>
          <td class="text-end"><span class="tech-tag ${cls}">${label}</span></td>
        </tr>
      `;
    })
    .join('');
}

function abrirComprovante() {
  const { curriculoAtivo, professores } = portalData;
  const itens = obterDisciplinasMatriculadas();
  const protocolo = `PUC-${String(curriculoAtivo?.semestre || '20262').replace('/', '')}-${String(alunoAtual.registroAcademico || '0000').slice(-4)}`;
  const periodoFechado = Boolean(curriculoAtivo && (curriculoAtivo.processado || !curriculoAtivo.periodoAberto));

  let totalConfirmado = 0;
  let creditos = 0;
  let horas = 0;
  let qtdAceitas = 0;
  let qtdCanceladas = 0;

  const linhas = itens
    .map(({ matricula: m, disciplina: d }) => {
      const prof = professores.find((p) => p.id === d.professorId);
      const parecer = avaliarParecerSecretaria(d, curriculoAtivo, m);
      if (parecer.codigo === 'ACEITA') qtdAceitas += 1;
      if (parecer.codigo === 'CANCELADA') qtdCanceladas += 1;
      if (parecer.validaFinanceiro) {
        totalConfirmado += d.valorMensalidade;
        creditos += d.creditos;
        horas += d.cargaHoraria;
      }
      return `
        <tr>
          <td class="font-mono-tabular fw-semibold">${escapeHtml(d.codigo)}</td>
          <td>
            <div class="fw-semibold">${escapeHtml(d.nome)}</div>
            <div class="comprovante-sub">${d.periodo}º Período · ${escapeHtml(prof?.nome || 'Docente a definir')} · ${escapeHtml(d.horario)} · ${escapeHtml(d.sala)}</div>
          </td>
          <td>${m.tipo === 'OBRIGATORIA' ? 'Obrigatória' : 'Optativa'}</td>
          <td><span class="comprovante-status comprovante-status--${parecer.codigo.toLowerCase()}">${escapeHtml(parecer.curto)}</span></td>
          <td class="text-end font-mono-tabular">${d.cargaHoraria}h</td>
          <td class="text-end font-mono-tabular">${parecer.validaFinanceiro ? formatCurrency(d.valorMensalidade) : 'Estornada'}</td>
        </tr>
      `;
    })
    .join('');

  const situacaoGeral = periodoFechado
    ? qtdAceitas > 0
      ? `Homologada pela Secretaria (${qtdAceitas} turma(s) ativa(s)${qtdCanceladas ? `, ${qtdCanceladas} cancelada(s)` : ''})`
      : 'Processada pela Secretaria (nenhuma turma atingiu quórum mínimo)'
    : 'Pré-matrícula registrada · Aguardando fechamento e homologação pela Secretaria';

  const htmlComprovante = `
    <div class="comprovante-doc">
      <div class="comprovante-header">
        <div class="d-flex align-items-center gap-3">
          <img src="assets/img/brasao-pucminas.png" alt="Brasão PUC Minas" class="comprovante-brasao" />
          <div>
            <div class="comprovante-inst">Pontifícia Universidade Católica de Minas Gerais</div>
            <div class="comprovante-unit">Secretaria Geral Acadêmica · Campus Coração Eucarístico · Belo Horizonte/MG</div>
            <div class="comprovante-doc-title">Comprovante Oficial de Matrícula — Semestre ${escapeHtml(curriculoAtivo?.semestre || '—')}</div>
          </div>
        </div>
        <div class="comprovante-proto font-mono-tabular">
          <div class="fw-bold">${escapeHtml(protocolo)}</div>
          <div>Emitido em ${formatDateTime(new Date().toISOString())}</div>
        </div>
      </div>

      <div class="comprovante-meta-grid">
        <div><span class="comprovante-meta-label">Aluno(a)</span><strong>${escapeHtml(alunoAtual.nome)}</strong></div>
        <div><span class="comprovante-meta-label">Registro Acadêmico (RA)</span><strong class="font-mono-tabular">${escapeHtml(alunoAtual.registroAcademico || '—')}</strong></div>
        <div><span class="comprovante-meta-label">Curso / Turno</span><strong>${escapeHtml(obterCursoDoAluno()?.nome || 'Engenharia de Software')} · Manhã (07:00–12:20)</strong></div>
        <div><span class="comprovante-meta-label">Carga Horária Válida</span><strong class="font-mono-tabular">${horas}h · ${creditos} créditos</strong></div>
        <div class="comprovante-meta-full"><span class="comprovante-meta-label">Situação junto à Secretaria</span><strong>${escapeHtml(situacaoGeral)}</strong></div>
      </div>

      <table class="comprovante-table">
        <thead>
          <tr>
            <th style="width:76px;">Código</th>
            <th>Disciplina, docente, horário e sala</th>
            <th style="width:90px;">Modalidade</th>
            <th style="width:155px;">Situação (Secretaria)</th>
            <th class="text-end" style="width:58px;">Carga</th>
            <th class="text-end" style="width:94px;">Mensalidade</th>
          </tr>
        </thead>
        <tbody>
          ${linhas || '<tr><td colspan="6" class="text-center py-3">Nenhuma disciplina matriculada neste semestre.</td></tr>'}
        </tbody>
        <tfoot>
          <tr>
            <th colspan="5" class="text-end">${periodoFechado ? 'Mensalidade homologada (Sistema de Cobranças)' : 'Mensalidade estimada (notificada ao Sistema de Cobranças)'}</th>
            <th class="text-end font-mono-tabular">${formatCurrency(totalConfirmado)}</th>
          </tr>
        </tfoot>
      </table>

      <div class="comprovante-footer">
        <div>
          <div class="fw-semibold">Autenticação eletrônica SGA · PUC Minas</div>
          <div>Protocolo <span class="font-mono-tabular">${escapeHtml(protocolo)}</span> · Documento sujeito à confirmação de quórum mínimo (3 alunos) e teto de vagas (60 alunos) pela Secretaria Acadêmica.</div>
        </div>
        <div class="comprovante-sign">
          <div class="comprovante-sign-line"></div>
          <div>Secretaria Acadêmica · IPUC</div>
        </div>
      </div>
    </div>
  `;

  document.getElementById('comprovanteBody').innerHTML = htmlComprovante;
  const sheet = document.getElementById('printComprovanteSheet');
  if (sheet) sheet.innerHTML = htmlComprovante;

  window.bootstrap?.Modal?.getOrCreateInstance(document.getElementById('modalComprovante')).show();
}

boot();
