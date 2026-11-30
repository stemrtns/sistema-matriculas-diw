export class Curriculo {
  constructor({
    id,
    semestre,
    cursoId,
    curso_id,
    inicioMatriculas,
    inicio_matriculas,
    fimMatriculas,
    fim_matriculas,
    periodoAberto,
    periodo_aberto,
    processado = false,
  }) {
    this.id = id;
    this.semestre = semestre;
    this.cursoId = cursoId ?? curso_id ?? null;
    this.inicioMatriculas = inicioMatriculas ?? inicio_matriculas;
    this.fimMatriculas = fimMatriculas ?? fim_matriculas;
    this.periodoAberto = Boolean(periodoAberto ?? periodo_aberto ?? true);
    this.processado = Boolean(processado);
  }

  estaEmPeriodoDeMatricula(dataReferencia = new Date()) {
    if (!this.periodoAberto || this.processado) {
      return false;
    }
    const agora = dataReferencia instanceof Date ? dataReferencia : new Date(dataReferencia);
    if (this.inicioMatriculas) {
      const inicio = new Date(this.inicioMatriculas);
      if (!Number.isNaN(inicio.getTime()) && agora < inicio) {
        return false;
      }
    }
    if (this.fimMatriculas) {
      const fim = new Date(this.fimMatriculas);
      if (!Number.isNaN(fim.getTime()) && agora > fim) {
        return false;
      }
    }
    return true;
  }

  toJSON() {
    return {
      id: this.id,
      semestre: this.semestre,
      curso_id: this.cursoId,
      inicio_matriculas: this.inicioMatriculas,
      fim_matriculas: this.fimMatriculas,
      periodo_aberto: this.periodoAberto,
      processado: this.processado,
    };
  }
}
