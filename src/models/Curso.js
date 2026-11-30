export class Curso {
  constructor({ id, codigo, nome, creditosTotais, creditos_totais, disciplinas = [] }) {
    this.id = id;
    this.codigo = codigo;
    this.nome = nome;
    this.creditosTotais = Number(creditosTotais ?? creditos_totais ?? 0);
    this.disciplinas = disciplinas;
  }

  adicionarDisciplina(disciplina) {
    if (!this.disciplinas.some((d) => d.id === disciplina.id)) {
      this.disciplinas.push(disciplina);
    }
  }

  toJSON() {
    return {
      id: this.id,
      codigo: this.codigo,
      nome: this.nome,
      creditos_totais: this.creditosTotais,
    };
  }
}
