export class NotificacaoCobranca {
  constructor({
    id,
    alunoId,
    aluno_id,
    curriculoId,
    curriculo_id,
    matriculaId,
    matricula_id,
    descricao,
    valorTotal,
    valor_total,
    status = 'NOTIFICADA',
    notificadoEm,
    notificado_em,
  }) {
    this.id = id;
    this.alunoId = alunoId ?? aluno_id;
    this.curriculoId = curriculoId ?? curriculo_id;
    this.matriculaId = matriculaId ?? matricula_id ?? null;
    this.descricao = descricao;
    this.valorTotal = Number(valorTotal ?? valor_total ?? 0);
    this.status = status;
    this.notificadoEm = notificadoEm ?? notificado_em ?? new Date().toISOString();
  }

  toJSON() {
    return {
      id: this.id,
      aluno_id: this.alunoId,
      curriculo_id: this.curriculoId,
      matricula_id: this.matriculaId,
      descricao: this.descricao,
      valor_total: this.valorTotal,
      status: this.status,
      notificado_em: this.notificadoEm,
    };
  }
}
