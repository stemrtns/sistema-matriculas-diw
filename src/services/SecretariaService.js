import { DataStore } from './DataStore.js';
import { MatriculaService } from './MatriculaService.js';
import {
  Curso,
  Disciplina,
  Curriculo,
  instanciarUsuario,
} from '../models/index.js';

export const SecretariaService = {
  async carregarPainelCompleto() {
    if (DataStore.isRemote()) {
      const sb = DataStore.client();
      const [cursosRes, discRes, currRes, usersRes, matRes, cobRes] = await Promise.all([
        sb.from('cursos').select('*').order('nome'),
        sb.from('disciplinas').select('*').order('codigo'),
        sb.from('curriculos').select('*').order('criado_em', { ascending: false }),
        sb.from('usuarios').select('*').order('nome'),
        sb.from('matriculas').select('*').order('data_matricula', { ascending: false }),
        sb.from('notificacoes_cobranca').select('*').order('notificado_em', { ascending: false }),
      ]);
      for (const r of [cursosRes, discRes, currRes, usersRes, matRes, cobRes]) {
        if (r.error) throw new Error(r.error.message);
      }
      return {
        cursos: cursosRes.data.map((c) => new Curso(c)),
        disciplinas: discRes.data.map((d) => new Disciplina(d)),
        curriculos: currRes.data.map((c) => new Curriculo(c)),
        usuarios: usersRes.data.map((u) => instanciarUsuario(u)),
        matriculas: (matRes.data || []).filter((m) => m.status === 'CONFIRMADA'),
      matriculasTodas: matRes.data || [],
        cobrancas: cobRes.data || [],
      };
    }

    const state = DataStore.getDemoState();
    return {
      cursos: state.cursos.map((c) => new Curso(c)),
      disciplinas: state.disciplinas.map((d) => new Disciplina(d)),
      curriculos: state.curriculos.map((c) => new Curriculo(c)),
      usuarios: state.usuarios.map((u) => instanciarUsuario(u)),
      matriculas: state.matriculas.filter((m) => m.status === 'CONFIRMADA'),
      matriculasTodas: [...state.matriculas].sort((a, b) => new Date(b.data_matricula) - new Date(a.data_matricula)),
      cobrancas: state.notificacoes_cobranca,
    };
  },

  async salvarCurso({ id, codigo, nome, creditosTotais }) {
    if (!codigo?.trim() || !nome?.trim() || (!Number.isInteger(Number(creditosTotais)) || Number(creditosTotais) <= 0)) {
      throw new Error('Preencha código, nome e créditos válidos para o curso.');
    }

    const payload = {
      codigo: codigo.trim().toUpperCase(),
      nome: nome.trim(),
      creditos_totais: Number(creditosTotais),
    };

    if (DataStore.isRemote()) {
      const sb = DataStore.client();
      const query = id
        ? sb.from('cursos').update(payload).eq('id', id).select().single()
        : sb.from('cursos').insert(payload).select().single();
      const { data, error } = await query;
      if (error) throw new Error(error.message);
      return new Curso(data);
    }

    const state = DataStore.getDemoState();
    if (state.cursos.some((c) => c.codigo === payload.codigo && c.id !== id)) {
      throw new Error(`Já existe um curso com o código ${payload.codigo}.`);
    }
    if (id) {
      const idx = state.cursos.findIndex((c) => c.id === id);
      if (idx === -1) throw new Error('Curso não encontrado.');
      state.cursos[idx] = { ...state.cursos[idx], ...payload };
      DataStore.saveDemoState(state);
      return new Curso(state.cursos[idx]);
    }
    const novo = { id: DataStore.gerarId('c'), ...payload };
    state.cursos.push(novo);
    DataStore.saveDemoState(state);
    return new Curso(novo);
  },

  async removerCurso(cursoId) {
    if (DataStore.isRemote()) {
      const sb = DataStore.client();
      const { error } = await sb.from('cursos').delete().eq('id', cursoId);
      if (error) throw new Error(error.message);
      return;
    }
    const state = DataStore.getDemoState();
    state.cursos = state.cursos.filter((c) => c.id !== cursoId);
    const idsDisciplinas = new Set(state.disciplinas.filter((d) => d.curso_id === cursoId).map((d) => d.id));
    state.disciplinas = state.disciplinas.filter((d) => !idsDisciplinas.has(d.id));
    const idsMatriculas = new Set(state.matriculas.filter((m) => idsDisciplinas.has(m.disciplina_id)).map((m) => m.id));
    state.matriculas = state.matriculas.filter((m) => !idsMatriculas.has(m.id));
    for (const c of state.curriculos) if (c.curso_id === cursoId) c.curso_id = null;
    for (const c of state.notificacoes_cobranca) if (idsMatriculas.has(c.matricula_id)) c.matricula_id = null;
    DataStore.saveDemoState(state);
  },

  async salvarDisciplina({
    id,
    codigo,
    nome,
    periodo = 1,
    cargaHoraria = 72,
    creditos,
    horario = 'Seg/Qua 07:00–08:40',
    sala = 'Prédio 43 · Sala 201',
    requisito = '—',
    valorMensalidade,
    cursoId,
    curriculoId,
    professorId,
    minAlunos = 3,
    maxAlunos = 60,
  }) {
    if (!codigo?.trim() || !nome?.trim() || !cursoId) {
      throw new Error('Informe código, nome e curso da disciplina.');
    }

    const payload = {
      codigo: codigo.trim().toUpperCase(),
      nome: nome.trim(),
      periodo: Number(periodo || 1),
      carga_horaria: Number(cargaHoraria || 72),
      creditos: Number(creditos || 4),
      horario: (horario || 'A definir').trim(),
      sala: (sala || 'A definir').trim(),
      requisito: (requisito || '—').trim(),
      valor_mensalidade: Number(valorMensalidade ?? 320),
      curso_id: cursoId,
      curriculo_id: curriculoId || null,
      professor_id: professorId || null,
      min_alunos: Number(minAlunos || 3),
      max_alunos: Number(maxAlunos || 60),
    };

    payload.horario = payload.horario.replaceAll('-', '–');
    if (!/^(Seg|Ter|Qua|Qui|Sex)(\/(Seg|Ter|Qua|Qui|Sex))* (07:00–08:40|08:50–10:30|10:40–12:20)$/.test(payload.horario)) {
      throw new Error('Use dias de Seg a Sex e um dos três blocos da manhã.');
    }
    if (payload.min_alunos !== 3 || payload.max_alunos !== 60) {
      throw new Error('Use mínimo de 3 e máximo de 60 alunos.');
    }

    if (DataStore.isRemote()) {
      const sb = DataStore.client();
      const query = id
        ? sb.from('disciplinas').update(payload).eq('id', id).select().single()
        : sb.from('disciplinas').insert({ ...payload, status: 'ABERTA' }).select().single();
      const { data, error } = await query;
      if (error) throw new Error(error.message);
      return new Disciplina(data);
    }

    const state = DataStore.getDemoState();
    if (state.disciplinas.some((d) => d.codigo === payload.codigo && d.id !== id)) {
      throw new Error(`Já existe disciplina com o código ${payload.codigo}.`);
    }
    if (payload.professor_id) {
      if (!state.usuarios.some((u) => u.id === payload.professor_id && u.perfil === 'professor' && u.ativo)) {
        throw new Error('Professor ativo não encontrado.');
      }
      const agenda = state.disciplinas.filter((d) => d.id !== id && d.professor_id === payload.professor_id && d.curriculo_id === payload.curriculo_id);
      if (MatriculaService.verificarChoqueHorario(payload, agenda)) {
        throw new Error('Choque de horário na agenda do professor.');
      }
    }
    if (id) {
      const idx = state.disciplinas.findIndex((d) => d.id === id);
      if (idx === -1) throw new Error('Disciplina não encontrada.');
      const anterior = state.disciplinas[idx];
      const historico = state.matriculas.filter((m) => m.disciplina_id === id);
      if (anterior.curriculo_id !== payload.curriculo_id && historico.length) {
        throw new Error('Disciplina com histórico não pode mudar de currículo.');
      }
      if (anterior.horario !== payload.horario) {
        const inscritos = new Set(historico.filter((m) => m.status === 'CONFIRMADA').map((m) => m.aluno_id));
        const conflitos = new Set(state.matriculas.filter((m) =>
          m.disciplina_id !== id && m.curriculo_id === payload.curriculo_id &&
          m.status === 'CONFIRMADA' && inscritos.has(m.aluno_id)
        ).map((m) => m.disciplina_id));
        if (MatriculaService.verificarChoqueHorario(payload, state.disciplinas.filter((d) => conflitos.has(d.id)))) {
          throw new Error('Horário conflita com a grade de aluno matriculado.');
        }
      }
      state.disciplinas[idx] = { ...state.disciplinas[idx], ...payload };
      DataStore.saveDemoState(state);
      return new Disciplina(state.disciplinas[idx]);
    }
    const nova = { id: DataStore.gerarId('d'), ...payload, status: 'ABERTA' };
    state.disciplinas.push(nova);
    DataStore.saveDemoState(state);
    return new Disciplina(nova);
  },

  async removerDisciplina(disciplinaId) {
    if (DataStore.isRemote()) {
      const sb = DataStore.client();
      const { error } = await sb.from('disciplinas').delete().eq('id', disciplinaId);
      if (error) throw new Error(error.message);
      return;
    }
    const state = DataStore.getDemoState();
    state.disciplinas = state.disciplinas.filter((d) => d.id !== disciplinaId);
    state.matriculas = state.matriculas.filter((m) => m.disciplina_id !== disciplinaId);
    DataStore.saveDemoState(state);
  },

  async salvarUsuario({ id, nome, email, senha, registroAcademico, perfil, cursoId = null }) {
    if (!nome?.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email?.trim() || '') || !['aluno', 'professor'].includes(perfil)) {
      throw new Error('Preencha nome, e-mail e perfil do usuário.');
    }

    const emailNorm = email.trim().toLowerCase();

    if (DataStore.isRemote()) {
      const { data, error } = await DataStore.client().rpc('secretaria_salvar_usuario', {
        p_id: id || null,
        p_nome: nome.trim(),
        p_email: emailNorm,
        p_senha: senha?.trim() || null,
        p_registro_academico: registroAcademico?.trim() || null,
        p_perfil: perfil,
        p_curso_id: perfil === 'aluno' ? (cursoId || null) : null,
      });
      if (error) throw new Error(error.message);
      return instanciarUsuario(data);
    }

    const state = DataStore.getDemoState();
    if (state.usuarios.some((u) => u.email.toLowerCase() === emailNorm && u.id !== id)) {
      throw new Error('Já existe um usuário cadastrado com este e-mail.');
    }
    if (registroAcademico?.trim() && state.usuarios.some((u) => u.registro_academico === registroAcademico.trim() && u.id !== id)) {
      throw new Error('Registro acadêmico já cadastrado.');
    }
    if (id) {
      const idx = state.usuarios.findIndex((u) => u.id === id);
      if (idx === -1) throw new Error('Usuário não encontrado.');
      state.usuarios[idx] = {
        ...state.usuarios[idx],
        nome: nome.trim(),
        email: emailNorm,
        registro_academico: registroAcademico?.trim() || state.usuarios[idx].registro_academico,
        curso_id: perfil === 'aluno' ? (cursoId || state.usuarios[idx].curso_id || 'c-es') : null,
        perfil,
        ...(senha?.trim() ? { senhaDemo: senha.trim() } : {}),
      };
      DataStore.saveDemoState(state);
      return instanciarUsuario(state.usuarios[idx]);
    }

    const novo = {
      id: DataStore.gerarId(`u-${perfil.slice(0, 3)}`),
      nome: nome.trim(),
      email: emailNorm,
      senhaDemo: senha?.trim() || (perfil === 'professor' ? 'prof123' : 'aluno123'),
      registro_academico:
        registroAcademico?.trim() ||
        `${perfil === 'professor' ? 'DOC' : '2026'}-${Math.floor(1000 + Math.random() * 9000)}`,
      perfil,
      ativo: true,
    };
    state.usuarios.push(novo);
    DataStore.saveDemoState(state);
    return instanciarUsuario(novo);
  },

  async removerUsuario(usuarioId, usuarioLogadoId = null) {
    if (usuarioLogadoId && usuarioId === usuarioLogadoId) {
      throw new Error('Não é possível excluir o usuário atualmente autenticado.');
    }

    if (DataStore.isRemote()) {
      const { error } = await DataStore.client().rpc('secretaria_remover_usuario', {
        p_id: usuarioId,
      });
      if (error) throw new Error(error.message);
      return;
    }

    const state = DataStore.getDemoState();
    state.usuarios = state.usuarios.filter((u) => u.id !== usuarioId);
    state.matriculas = state.matriculas.filter((m) => m.aluno_id !== usuarioId);
    state.disciplinas.forEach((d) => {
      if (d.professor_id === usuarioId) d.professor_id = null;
    });
    DataStore.saveDemoState(state);
  },

  async gerarCurriculo({ semestre, cursoId, inicioMatriculas, fimMatriculas }) {
    if (!semestre?.trim() || !inicioMatriculas || !fimMatriculas) {
      throw new Error('Informe o semestre e as datas do período de matrículas.');
    }
    if (new Date(fimMatriculas) <= new Date(inicioMatriculas)) {
      throw new Error('A data final do período deve ser posterior à data inicial.');
    }

    const payload = {
      semestre: semestre.trim(),
      curso_id: cursoId || null,
      inicio_matriculas: new Date(inicioMatriculas).toISOString(),
      fim_matriculas: new Date(fimMatriculas).toISOString(),
      periodo_aberto: true,
      processado: false,
    };

    if (DataStore.isRemote()) {
      const sb = DataStore.client();
      const { data, error } = await sb
        .from('curriculos')
        .insert(payload)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return new Curriculo(data);
    }

    const state = DataStore.getDemoState();
    if (state.curriculos.some((c) => c.semestre === payload.semestre)) {
      throw new Error(`O currículo do semestre ${payload.semestre} já existe.`);
    }
    const novo = { id: DataStore.gerarId('cur'), ...payload };
    state.curriculos.unshift(novo);
    DataStore.saveDemoState(state);
    return new Curriculo(novo);
  },

  async encerrarPeriodo(curriculoId) {
    if (DataStore.isRemote()) {
      const sb = DataStore.client();
      const { data, error } = await sb.rpc('encerrar_periodo_matriculas', {
        p_curriculo_id: curriculoId,
      });
      if (error) throw new Error(error.message);
      return data;
    }

    const state = DataStore.getDemoState();
    const curriculo = state.curriculos.find((c) => c.id === curriculoId);
    if (!curriculo) throw new Error('Currículo não encontrado.');

    curriculo.periodo_aberto = false;
    curriculo.processado = true;

    let ativas = 0;
    let canceladas = 0;

    state.disciplinas
      .filter((d) => d.curriculo_id === curriculoId)
      .forEach((d) => {
        const model = new Disciplina(d);
        const inscritos = state.matriculas.filter(
          (m) =>
            m.disciplina_id === d.id &&
            m.curriculo_id === curriculoId &&
            m.status === 'CONFIRMADA'
        ).length;

        const statusFinal = model.resolverStatusFinal(inscritos);
        d.status = statusFinal;
        if (statusFinal === 'ATIVA') ativas += 1;
        else canceladas += 1;
      });

    DataStore.saveDemoState(state);
    return { curriculo_id: curriculoId, ativas, canceladas };
  },

  async reabrirPeriodo(curriculoId) {
    const novoFim = new Date(Date.now() + 14 * 86400000).toISOString();
    if (DataStore.isRemote()) {
      const { error } = await DataStore.client().rpc('reabrir_periodo_matriculas', { p_curriculo_id: curriculoId });
      if (error) throw new Error(error.message);
      return;
    }

    const state = DataStore.getDemoState();
    const curriculo = state.curriculos.find((c) => c.id === curriculoId);
    if (!curriculo) throw new Error('Currículo não encontrado.');
    curriculo.periodo_aberto = true;
    curriculo.processado = false;
    if (!curriculo.fim_matriculas || new Date(curriculo.fim_matriculas) <= new Date()) {
      curriculo.fim_matriculas = novoFim;
    }

    state.disciplinas
      .filter((d) => d.curriculo_id === curriculoId)
      .forEach((d) => {
        const inscritos = state.matriculas.filter(
          (m) =>
            m.disciplina_id === d.id &&
            m.curriculo_id === curriculoId &&
            m.status === 'CONFIRMADA'
        ).length;
        d.status = inscritos >= d.max_alunos ? 'ENCERRADA' : 'ABERTA';
      });

    DataStore.saveDemoState(state);
  },

  async avaliarMatricula({ matriculaId, decisao }) {
    const dec = decisao === 'INDEFERIDA' ? 'INDEFERIDA' : 'DEFERIDA';

    if (DataStore.isRemote()) {
      const sb = DataStore.client();
      const payload =
        dec === 'INDEFERIDA'
          ? { status_secretaria: 'INDEFERIDA', status: 'CANCELADA', cancelada_em: new Date().toISOString() }
          : { status_secretaria: 'DEFERIDA' };
      const { error } = await sb.from('matriculas').update(payload).eq('id', matriculaId);
      if (error) throw new Error(error.message);
      return { matriculaId, decisao: dec };
    }

    const state = DataStore.getDemoState();
    const mat = state.matriculas.find((m) => m.id === matriculaId);
    if (!mat) throw new Error('Solicitação de matrícula não encontrada.');

    mat.status_secretaria = dec;
    if (dec === 'INDEFERIDA') {
      mat.status = 'CANCELADA';
      mat.cancelada_em = new Date().toISOString();
      const disc = state.disciplinas.find((d) => d.id === mat.disciplina_id);
      if (disc && disc.status === 'ENCERRADA') {
        const ativos = state.matriculas.filter(
          (m) => m.disciplina_id === disc.id && m.curriculo_id === mat.curriculo_id && m.status === 'CONFIRMADA'
        ).length;
        if (ativos < (disc.max_alunos || 60)) disc.status = 'ABERTA';
      }
      const cob = state.notificacoes_cobranca.find((c) => c.matricula_id === mat.id && c.status !== 'ESTORNADA');
      if (cob) cob.status = 'ESTORNADA';
    }

    DataStore.saveDemoState(state);
    return { matriculaId, decisao: dec };
  },

  async deferirTodasPendentes(curriculoId) {
    if (DataStore.isRemote()) {
      const sb = DataStore.client();
      const { error } = await sb
        .from('matriculas')
        .update({ status_secretaria: 'DEFERIDA' })
        .eq('curriculo_id', curriculoId)
        .eq('status', 'CONFIRMADA')
        .eq('status_secretaria', 'PENDENTE');
      if (error) throw new Error(error.message);
      return;
    }

    const state = DataStore.getDemoState();
    let count = 0;
    state.matriculas.forEach((m) => {
      if (
        (!curriculoId || m.curriculo_id === curriculoId) &&
        m.status === 'CONFIRMADA' &&
        (m.status_secretaria || 'PENDENTE') === 'PENDENTE'
      ) {
        m.status_secretaria = 'DEFERIDA';
        count += 1;
      }
    });
    DataStore.saveDemoState(state);
    return count;
  },
};