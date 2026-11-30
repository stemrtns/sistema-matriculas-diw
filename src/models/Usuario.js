/**
 * Classe base abstrata Usuario — espelha o Diagrama de Classes UML v2.
 * A autenticação por senha é delegada ao Supabase Auth (ou sessão demo).
 */
export class Usuario {
  constructor({
    id,
    nome,
    email,
    registroAcademico = '',
    cursoId = null,
    curso_id = null,
    perfil = 'aluno',
    ativo = true,
  }) {
    if (new.target === Usuario) {
      throw new Error('Usuario é uma classe abstrata; instancie Secretaria, Professor ou Aluno.');
    }
    this.id = id;
    this.nome = nome;
    this.email = email;
    this.registroAcademico = registroAcademico;
    this.cursoId = cursoId || curso_id || null;
    this.perfil = perfil;
    this.ativo = Boolean(ativo);
  }

  isSecretaria() {
    return this.perfil === 'secretaria';
  }

  isProfessor() {
    return this.perfil === 'professor';
  }

  isAluno() {
    return this.perfil === 'aluno';
  }

  toJSON() {
    return {
      id: this.id,
      nome: this.nome,
      email: this.email,
      registro_academico: this.registroAcademico,
      curso_id: this.cursoId,
      perfil: this.perfil,
      ativo: this.ativo,
    };
  }
}
