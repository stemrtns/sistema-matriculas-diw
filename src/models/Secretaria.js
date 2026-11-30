import { Usuario } from './Usuario.js';

export class Secretaria extends Usuario {
  constructor(dados) {
    super({ ...dados, perfil: 'secretaria' });
    this.setor = dados.setor || 'Secretaria Acadêmica';
  }

  podeGerenciarCurriculo() {
    return this.ativo && this.isSecretaria();
  }

  podeEncerrarPeriodo() {
    return this.ativo && this.isSecretaria();
  }
}
