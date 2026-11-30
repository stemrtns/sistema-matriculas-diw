import { Usuario } from './Usuario.js';

export class Professor extends Usuario {
  constructor(dados) {
    super({ ...dados, perfil: 'professor' });
    this.titulacao = dados.titulacao || 'Docente';
  }

  obterResumoDocente() {
    return `${this.nome} (${this.registroAcademico || this.email})`;
  }
}
