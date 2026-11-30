export class Matricula {
  constructor({
    id,
    alunoId,
    aluno_id,
    disciplinaId,
    disciplina_id,
    curriculoId,
    curriculo_id,
    tipo = 'OBRIGATORIA',
    status = 'CONFIRMADA',
    statusSecretaria,
    status_secretaria,
    dataMatricula,
    data_matricula,
    canceladaEm,
    cancelada_em,
  }) {
    this.id = id;
    this.alunoId = alunoId ?? aluno_id;
    this.disciplinaId = disciplinaId ?? disciplina_id;
    this.curriculoId = curriculoId ?? curriculo_id;
    this.tipo = tipo;
    this.status = status;
    this.statusSecretaria = statusSecretaria ?? status_secretaria ?? 'PENDENTE';
    this.dataMatricula = dataMatricula ?? data_matricula ?? new Date().toISOString();
    this.canceladaEm = canceladaEm ?? cancelada_em ?? null;
  }

  estaAtiva() {
    return this.status === 'CONFIRMADA';
  }

  toJSON() {
    return {
      id: this.id,
      aluno_id: this.alunoId,
      disciplina_id: this.disciplinaId,
      curriculo_id: this.curriculoId,
      tipo: this.tipo,
      status: this.status,
      status_secretaria: this.statusSecretaria,
      data_matricula: this.dataMatricula,
      cancelada_em: this.canceladaEm,
    };
  }
}
