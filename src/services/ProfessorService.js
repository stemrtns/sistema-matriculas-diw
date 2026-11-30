import { DataStore } from './DataStore.js';
import { Disciplina, Curriculo } from '../models/index.js';

export const ProfessorService = {
  async carregarPortalProfessor(professorId) {
    if (DataStore.isRemote()) {
      const sb = DataStore.client();
      const [currRes, cursosRes, discRes, matRes, alunosRes] = await Promise.all([
        sb.from('curriculos').select('*').order('criado_em', { ascending: false }).limit(1),
        sb.from('cursos').select('*'),
        sb.from('disciplinas').select('*').eq('professor_id', professorId).order('codigo'),
        sb.from('matriculas').select('*').eq('status', 'CONFIRMADA'),
        sb.from('usuarios').select('id, nome, email, registro_academico, perfil').eq('perfil', 'aluno'),
      ]);
      for (const r of [currRes, cursosRes, discRes, matRes, alunosRes]) {
        if (r.error) throw new Error(r.error.message);
      }

      const curriculoAtivo = currRes.data[0] ? new Curriculo(currRes.data[0]) : null;
      const alunosMap = new Map((alunosRes.data || []).map((a) => [a.id, a]));
      const cursosMap = new Map((cursosRes.data || []).map((c) => [c.id, c]));

      const turmas = (discRes.data || []).map((d) => {
        const disciplina = new Disciplina(d);
        const alunos = (matRes.data || [])
          .filter((m) => m.disciplina_id === disciplina.id)
          .map((m) => {
            const aluno = alunosMap.get(m.aluno_id);
            return {
              matriculaId: m.id,
              tipo: m.tipo,
              dataMatricula: m.data_matricula,
              nome: aluno?.nome || 'Aluno',
              email: aluno?.email || '—',
              registroAcademico: aluno?.registro_academico || '—',
            };
          });
        return {
          disciplina,
          cursoNome: cursosMap.get(disciplina.cursoId)?.nome || '—',
          alunos,
        };
      });

      return { curriculoAtivo, turmas };
    }

    const state = DataStore.getDemoState();
    const curriculoAtivo = state.curriculos[0] ? new Curriculo(state.curriculos[0]) : null;
    const alunosMap = new Map(
      state.usuarios.filter((u) => u.perfil === 'aluno').map((a) => [a.id, a])
    );
    const cursosMap = new Map(state.cursos.map((c) => [c.id, c]));

    const turmas = state.disciplinas
      .filter((d) => d.professor_id === professorId)
      .map((d) => {
        const disciplina = new Disciplina(d);
        const alunos = state.matriculas
          .filter((m) => m.disciplina_id === disciplina.id && m.status === 'CONFIRMADA')
          .map((m) => {
            const aluno = alunosMap.get(m.aluno_id);
            return {
              matriculaId: m.id,
              tipo: m.tipo,
              dataMatricula: m.data_matricula,
              nome: aluno?.nome || 'Aluno',
              email: aluno?.email || '—',
              registroAcademico: aluno?.registro_academico || '—',
            };
          });

        return {
          disciplina,
          cursoNome: cursosMap.get(disciplina.cursoId)?.nome || '—',
          alunos,
        };
      });

    return { curriculoAtivo, turmas };
  },
};
