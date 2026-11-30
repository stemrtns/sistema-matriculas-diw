export class Disciplina {
  static MIN_ALUNOS_PADRAO = 3;
  static MAX_ALUNOS_PADRAO = 60;

  constructor({
    id,
    codigo,
    nome,
    periodo = 1,
    cargaHoraria,
    carga_horaria,
    creditos,
    horario = 'Seg/Qua 07:00–08:40',
    sala = 'Prédio 43 · Sala 201',
    requisito = '—',
    valorMensalidade,
    valor_mensalidade,
    cursoId,
    curso_id,
    curriculoId,
    curriculo_id,
    professorId,
    professor_id,
    minAlunos,
    min_alunos,
    maxAlunos,
    max_alunos,
    status = 'ABERTA',
  }) {
    this.id = id;
    this.codigo = codigo;
    this.nome = nome;
    this.periodo = Number(periodo ?? 1);
    this.cargaHoraria = Number(cargaHoraria ?? carga_horaria ?? 72);
    this.creditos = Number(creditos ?? Math.max(1, Math.round(this.cargaHoraria / 18)));
    this.horario = horario || 'A definir';
    this.sala = sala || 'Prédio 43 · A definir';
    this.requisito = requisito || '—';
    this.valorMensalidade = Number(valorMensalidade ?? valor_mensalidade ?? 320);
    this.cursoId = cursoId ?? curso_id ?? null;
    this.curriculoId = curriculoId ?? curriculo_id ?? null;
    this.professorId = professorId ?? professor_id ?? null;
    this.minAlunos = Number(minAlunos ?? min_alunos ?? Disciplina.MIN_ALUNOS_PADRAO);
    this.maxAlunos = Number(maxAlunos ?? max_alunos ?? Disciplina.MAX_ALUNOS_PADRAO);
    this.status = status;
  }

  estaLotada(totalInscritos) {
    return totalInscritos >= this.maxAlunos;
  }

  atingirQuorumMinimo(totalInscritos) {
    return totalInscritos >= this.minAlunos;
  }

  resolverStatusFinal(totalInscritos) {
    return this.atingirQuorumMinimo(totalInscritos) ? 'ATIVA' : 'CANCELADA';
  }

  podeReceberMatricula(totalInscritos) {
    return this.status === 'ABERTA' && !this.estaLotada(totalInscritos);
  }

  toJSON() {
    return {
      id: this.id,
      codigo: this.codigo,
      nome: this.nome,
      periodo: this.periodo,
      carga_horaria: this.cargaHoraria,
      creditos: this.creditos,
      horario: this.horario,
      sala: this.sala,
      requisito: this.requisito,
      valor_mensalidade: this.valorMensalidade,
      curso_id: this.cursoId,
      curriculo_id: this.curriculoId,
      professor_id: this.professorId,
      min_alunos: this.minAlunos,
      max_alunos: this.maxAlunos,
      status: this.status,
    };
  }
}
