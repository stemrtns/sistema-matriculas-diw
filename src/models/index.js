import { Usuario } from './Usuario.js';
import { Aluno } from './Aluno.js';
import { Professor } from './Professor.js';
import { Secretaria } from './Secretaria.js';
import { Curso } from './Curso.js';
import { Disciplina } from './Disciplina.js';
import { Curriculo } from './Curriculo.js';
import { Matricula } from './Matricula.js';
import { NotificacaoCobranca } from './NotificacaoCobranca.js';

export function instanciarUsuario(dados) {
  if (!dados) return null;
  const normalizado = {
    id: dados.id,
    nome: dados.nome,
    email: dados.email,
    registroAcademico: dados.registroAcademico ?? dados.registro_academico ?? '',
    cursoId: dados.cursoId ?? dados.curso_id ?? null,
    perfil: dados.perfil,
    ativo: dados.ativo ?? true,
    titulacao: dados.titulacao,
    setor: dados.setor,
  };
  if (normalizado.perfil === 'secretaria') return new Secretaria(normalizado);
  if (normalizado.perfil === 'professor') return new Professor(normalizado);
  return new Aluno(normalizado);
}

export {
  Usuario,
  Aluno,
  Professor,
  Secretaria,
  Curso,
  Disciplina,
  Curriculo,
  Matricula,
  NotificacaoCobranca,
};
