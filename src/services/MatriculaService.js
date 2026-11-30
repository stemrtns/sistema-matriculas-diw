import { DataStore } from './DataStore.js';
import { CobrancaService } from './CobrancaService.js';
import { Aluno, Disciplina, Curriculo, Matricula } from '../models/index.js';

function extrairSlotsHorario(horarioStr) {
  if (!horarioStr || horarioStr === 'A definir') return [];
  const partes = String(horarioStr).trim().split(/\s+/);
  if (partes.length < 2) return [];
  const dias = partes[0].split('/').map((d) => d.trim());
  const faixa = partes.slice(1).join(' ');
  return dias.map((dia) => `${dia} ${faixa}`);
}

export const MatriculaService = {
  extrairSlotsHorario,

  verificarChoqueHorario(disciplinaAlvo, disciplinasJaMatriculadas) {
    const slotsAlvo = new Set(extrairSlotsHorario(disciplinaAlvo.horario));
    if (!slotsAlvo.size) return null;

    for (const d of disciplinasJaMatriculadas) {
      if (d.id === disciplinaAlvo.id) continue;
      const slotsExistentes = extrairSlotsHorario(d.horario);
      const conflito = slotsExistentes.find((slot) => slotsAlvo.has(slot));
      if (conflito) {
        return { disciplina: d, slot: conflito };
      }
    }
    return null;
  },

  async carregarPortalAluno(alunoId) {
    if (DataStore.isRemote()) {
      const sb = DataStore.client();
      const [currRes, cursosRes, discRes, matRes, profRes, cobRes, vagasRes] = await Promise.all([
        sb.from('curriculos').select('*').order('criado_em', { ascending: false }).limit(1),
        sb.from('cursos').select('*'),
        sb.from('disciplinas').select('*').order('codigo'),
        sb.from('matriculas').select('*').eq('status', 'CONFIRMADA'),
        sb.from('usuarios').select('id, nome, email, perfil').eq('perfil', 'professor'),
        sb.from('notificacoes_cobranca').select('*').eq('aluno_id', alunoId).order('notificado_em', { ascending: false }),
        sb.rpc('ocupacao_disciplinas'),
      ]);
      for (const r of [currRes, cursosRes, discRes, matRes, profRes, cobRes, vagasRes]) {
        if (r.error) throw new Error(r.error.message);
      }
      const curriculoAtivo = currRes.data[0] ? new Curriculo(currRes.data[0]) : null;
      const todasMatriculas = (matRes.data || []).map((m) => new Matricula(m));
      const minhasMatriculas = todasMatriculas.filter(
        (m) => m.alunoId === alunoId && (!curriculoAtivo || m.curriculoId === curriculoAtivo.id)
      );

      return {
        curriculoAtivo,
        cursos: cursosRes.data || [],
        disciplinas: (discRes.data || []).map((d) => new Disciplina(d)),
        professores: profRes.data || [],
        todasMatriculas,
        ocupacao: Object.fromEntries(vagasRes.data.map(({ disciplina_id, total }) => [disciplina_id, total])),
        minhasMatriculas,
        cobrancas: cobRes.data || [],
      };
    }

    const state = DataStore.getDemoState();
    const curriculoAtivo = state.curriculos[0] ? new Curriculo(state.curriculos[0]) : null;
    const todasMatriculas = state.matriculas
      .filter((m) => m.status === 'CONFIRMADA')
      .map((m) => new Matricula(m));
    const minhasMatriculas = todasMatriculas.filter(
      (m) => m.alunoId === alunoId && (!curriculoAtivo || m.curriculoId === curriculoAtivo.id)
    );

    return {
      curriculoAtivo,
      cursos: state.cursos,
      disciplinas: state.disciplinas.map((d) => new Disciplina(d)),
      professores: state.usuarios.filter((u) => u.perfil === 'professor'),
      todasMatriculas,
      minhasMatriculas,
      cobrancas: state.notificacoes_cobranca
        .filter((c) => c.aluno_id === alunoId)
        .sort((a, b) => new Date(b.notificado_em) - new Date(a.notificado_em)),
    };
  },

  async matricular({ aluno, disciplinaId, curriculoId, tipo }) {
    const tipoNorm = tipo === 'OPTATIVA' ? 'OPTATIVA' : 'OBRIGATORIA';
    const alunoModel = aluno instanceof Aluno ? aluno : new Aluno(aluno);

    if (DataStore.isRemote()) {
      const sb = DataStore.client();
      const { data: matData, error: mErr } = await sb
        .from('matriculas')
        .upsert(
          {
            aluno_id: alunoModel.id,
            disciplina_id: disciplinaId,
            curriculo_id: curriculoId,
            tipo: tipoNorm,
            status: 'CONFIRMADA',
            data_matricula: new Date().toISOString(),
            cancelada_em: null,
          },
          { onConflict: 'aluno_id,disciplina_id,curriculo_id' }
        )
        .select()
        .single();

      if (mErr) throw new Error(mErr.message);

      return new Matricula(matData);
    }

    const state = DataStore.getDemoState();
    const curriculoRaw = state.curriculos.find((c) => c.id === curriculoId);
    if (!curriculoRaw) throw new Error('Currículo semestral não encontrado.');
    const curriculo = new Curriculo(curriculoRaw);
    if (!curriculo.estaEmPeriodoDeMatricula()) {
      throw new Error('O período de matrículas está encerrado para este semestre.');
    }

    const discRaw = state.disciplinas.find((d) => d.id === disciplinaId);
    if (!discRaw) throw new Error('Disciplina não encontrada.');
    const disciplina = new Disciplina(discRaw);
    if (disciplina.curriculoId !== curriculoId) throw new Error('Disciplina indisponível neste currículo.');
    if (alunoModel.cursoId && disciplina.cursoId && disciplina.cursoId !== alunoModel.cursoId) {
      throw new Error('Você só pode se matricular em disciplinas do seu curso.');
    }

    const jaMatriculado = state.matriculas.some(
      (m) =>
        m.aluno_id === alunoModel.id &&
        m.disciplina_id === disciplinaId &&
        m.curriculo_id === curriculoId &&
        m.status === 'CONFIRMADA'
    );
    if (jaMatriculado) {
      throw new Error('Você já está matriculado nesta disciplina.');
    }

    const inscritosNaDisciplina = state.matriculas.filter(
      (m) =>
        m.disciplina_id === disciplinaId &&
        m.curriculo_id === curriculoId &&
        m.status === 'CONFIRMADA'
    ).length;

    if (!disciplina.podeReceberMatricula(inscritosNaDisciplina)) {
      throw new Error(
        `Inscrições encerradas para ${disciplina.codigo} (limite de ${disciplina.maxAlunos} alunos atingido).`
      );
    }

    const matriculasAluno = state.matriculas.filter(
      (m) =>
        m.aluno_id === alunoModel.id &&
        m.curriculo_id === curriculoId &&
        m.status === 'CONFIRMADA'
    );
    const qtdObrigatorias = matriculasAluno.filter((m) => m.tipo === 'OBRIGATORIA').length;
    const qtdOptativas = matriculasAluno.filter((m) => m.tipo === 'OPTATIVA').length;

    if (tipoNorm === 'OBRIGATORIA' && !alunoModel.podeAdicionarObrigatoria(qtdObrigatorias)) {
      throw new Error('Limite atingido: máximo de 4 disciplinas obrigatórias (1ª opção).');
    }
    if (tipoNorm === 'OPTATIVA' && !alunoModel.podeAdicionarOptativa(qtdOptativas)) {
      throw new Error('Limite atingido: máximo de 2 disciplinas optativas (alternativas).');
    }

    // Verifica choque de horário com as disciplinas já matriculadas pelo aluno
    const discsAluno = matriculasAluno
      .map((m) => state.disciplinas.find((d) => d.id === m.disciplina_id))
      .filter(Boolean)
      .map((d) => new Disciplina(d));
    const choque = this.verificarChoqueHorario(disciplina, discsAluno);
    if (choque) {
      throw new Error(
        `Choque de horário (${choque.slot}) com ${choque.disciplina.codigo} — ${choque.disciplina.nome}.`
      );
    }

    const novaMatriculaRaw = {
      id: DataStore.gerarId('m'),
      aluno_id: alunoModel.id,
      disciplina_id: disciplinaId,
      curriculo_id: curriculoId,
      tipo: tipoNorm,
      status: 'CONFIRMADA',
      data_matricula: new Date().toISOString(),
      cancelada_em: null,
    };
    state.matriculas.push(novaMatriculaRaw);

    if (inscritosNaDisciplina + 1 >= disciplina.maxAlunos) {
      discRaw.status = 'ENCERRADA';
    }

    DataStore.saveDemoState(state);

    const matricula = new Matricula(novaMatriculaRaw);
    await CobrancaService.notificarInscricao({
      alunoId: alunoModel.id,
      curriculoId,
      semestre: curriculo.semestre,
      matricula,
      disciplina,
    });
    return matricula;
  },

  async cancelarMatricula({ matriculaId, alunoId }) {
    if (DataStore.isRemote()) {
      const sb = DataStore.client();
      const { data, error } = await sb.from('matriculas')
        .update({ status: 'CANCELADA', cancelada_em: new Date().toISOString() })
        .eq('id', matriculaId).eq('aluno_id', alunoId).eq('status', 'CONFIRMADA')
        .select('id').maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) throw new Error('Matrícula ativa não encontrada.');
      return;
    }

    const state = DataStore.getDemoState();
    const mat = state.matriculas.find(
      (m) => m.id === matriculaId && m.aluno_id === alunoId && m.status === 'CONFIRMADA'
    );
    if (!mat) throw new Error('Matrícula ativa não encontrada.');

    const curriculo = state.curriculos.find((c) => c.id === mat.curriculo_id);
    if (!curriculo || !new Curriculo(curriculo).estaEmPeriodoDeMatricula()) {
      throw new Error('Não é possível cancelar matrículas com o período encerrado.');
    }

    mat.status = 'CANCELADA';
    mat.cancelada_em = new Date().toISOString();

    const discRaw = state.disciplinas.find((d) => d.id === mat.disciplina_id);
    if (discRaw && discRaw.status === 'ENCERRADA') {
      const inscritos = state.matriculas.filter(
        (m) =>
          m.disciplina_id === discRaw.id &&
          m.curriculo_id === mat.curriculo_id &&
          m.status === 'CONFIRMADA'
      ).length;
      if (inscritos < discRaw.max_alunos) {
        discRaw.status = 'ABERTA';
      }
    }

    DataStore.saveDemoState(state);

    if (discRaw) {
      await CobrancaService.notificarCancelamento({
        alunoId,
        curriculoId: mat.curriculo_id,
        semestre: curriculo.semestre,
        matricula: new Matricula(mat),
        disciplina: new Disciplina(discRaw),
      });
    }
  },
};
