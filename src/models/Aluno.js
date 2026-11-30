import { Usuario } from './Usuario.js';

export class Aluno extends Usuario {
  static MAX_OBRIGATORIAS = 4;
  static MAX_OPTATIVAS = 2;

  constructor(dados) {
    super({ ...dados, perfil: 'aluno' });
    this.maxObrigatorias = Aluno.MAX_OBRIGATORIAS;
    this.maxOptativas = Aluno.MAX_OPTATIVAS;
  }

  podeAdicionarObrigatoria(qtdAtualObrigatorias) {
    return qtdAtualObrigatorias < this.maxObrigatorias;
  }

  podeAdicionarOptativa(qtdAtualOptativas) {
    return qtdAtualOptativas < this.maxOptativas;
  }
}
