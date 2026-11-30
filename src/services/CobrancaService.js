import { DataStore } from './DataStore.js';
import { NotificacaoCobranca } from '../models/index.js';

export const CobrancaService = {
  async notificarInscricao({ alunoId, curriculoId, semestre, matricula, disciplina }) {
    const payload = {
      aluno_id: alunoId,
      curriculo_id: curriculoId,
      matricula_id: matricula.id,
      descricao: `Matrícula ${semestre} · ${disciplina.codigo} ${disciplina.nome} (${matricula.tipo === 'OBRIGATORIA' ? 'OBRIGATÓRIA' : 'OPTATIVA'})`,
      valor_total: Number(disciplina.valorMensalidade ?? disciplina.valor_mensalidade ?? 0),
      status: 'NOTIFICADA',
      notificado_em: new Date().toISOString(),
    };

    const state = DataStore.getDemoState();
    const registro = { id: DataStore.gerarId('cob'), ...payload };
    state.notificacoes_cobranca.unshift(registro);
    DataStore.saveDemoState(state);
    return new NotificacaoCobranca(registro);
  },

  async notificarCancelamento({ alunoId, curriculoId, semestre, matricula, disciplina }) {
    const state = DataStore.getDemoState();
    const cobranca = state.notificacoes_cobranca.find((c) => c.matricula_id === matricula.id && c.status === 'NOTIFICADA');
    const payload = {
      aluno_id: alunoId,
      curriculo_id: curriculoId,
      matricula_id: matricula.id,
      descricao: `Cancelamento ${semestre} · ${disciplina.codigo} ${disciplina.nome} (Estorno)`,
      valor_total: cobranca?.valor_total ?? Number(disciplina.valorMensalidade || 0),
      status: 'ESTORNADA',
      notificado_em: new Date().toISOString(),
    };

    const registro = { id: DataStore.gerarId('cob'), ...payload };
    state.notificacoes_cobranca.unshift(registro);
    DataStore.saveDemoState(state);
    return new NotificacaoCobranca(registro);
  },

  async listarCobrancasAluno(alunoId) {
    if (DataStore.isRemote()) {
      const sb = DataStore.client();
      const { data, error } = await sb
        .from('notificacoes_cobranca')
        .select('*')
        .eq('aluno_id', alunoId)
        .order('notificado_em', { ascending: false });
      if (error) throw new Error(error.message);
      return (data || []).map((c) => new NotificacaoCobranca(c));
    }

    const state = DataStore.getDemoState();
    return state.notificacoes_cobranca
      .filter((c) => c.aluno_id === alunoId)
      .sort((a, b) => new Date(b.notificado_em) - new Date(a.notificado_em))
      .map((c) => new NotificacaoCobranca(c));
  },

  async listarTodasCobrancas() {
    if (DataStore.isRemote()) {
      const sb = DataStore.client();
      const { data, error } = await sb
        .from('notificacoes_cobranca')
        .select('*')
        .order('notificado_em', { ascending: false });
      if (error) throw new Error(error.message);
      return (data || []).map((c) => new NotificacaoCobranca(c));
    }
    const state = DataStore.getDemoState();
    return state.notificacoes_cobranca.map((c) => new NotificacaoCobranca(c));
  },
};
