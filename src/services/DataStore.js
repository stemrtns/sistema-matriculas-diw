/**
 * DataStore — Adapter unificado de persistência.
 * Grade curricular oficial de Engenharia de Software da PUC Minas
 * (Campus Coração Eucarístico — horários, prédios/labs, carga horária e docentes reais).
 */

import { getSupabaseClient, isSupabaseConfigured } from '../config/supabase-config.js';

const STORAGE_KEY = 'pucminas_diw_lab03_state_v6';
const SESSION_KEY = 'pucminas_diw_lab03_session_v6';

function gerarId(prefixo) {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${prefixo}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
}

function criarEstadoInicialDemo() {
  const agora = new Date();
  const inicio = new Date(agora.getTime() - 3 * 86400000).toISOString();
  const fim = new Date(agora.getTime() + 14 * 86400000).toISOString();

  return {
    usuarios: [
      { id: 'u-sec-01', nome: 'Secretaria Acadêmica IPUC', email: 'secretaria@universidade.edu.br', senhaDemo: 'secretaria123', registro_academico: 'SEC-001', perfil: 'secretaria', ativo: true },
      { id: 'u-prof-01', nome: 'Prof. João Paulo Carneiro Aramuni', email: 'joao.aramuni@prof.edu.br', senhaDemo: 'prof123', registro_academico: 'DOC-1042', perfil: 'professor', titulacao: 'Doutor em Informática', ativo: true },
      { id: 'u-prof-02', nome: 'Prof. Rommel Vieira Carneiro', email: 'rommel.carneiro@prof.edu.br', senhaDemo: 'prof123', registro_academico: 'DOC-1055', perfil: 'professor', titulacao: 'Mestre em Informática', ativo: true },
      { id: 'u-prof-03', nome: 'Prof. Glender Brás de Medeiros', email: 'glender.medeiros@prof.edu.br', senhaDemo: 'prof123', registro_academico: 'DOC-1068', perfil: 'professor', titulacao: 'Mestre em Ciência da Computação', ativo: true },
      { id: 'u-prof-04', nome: 'Prof. Diego Augusto de Faria Barros', email: 'diego.barros@prof.edu.br', senhaDemo: 'prof123', registro_academico: 'DOC-1074', perfil: 'professor', titulacao: 'Mestre em Engenharia de Software', ativo: true },
      { id: 'u-prof-05', nome: 'Prof. Cleiton Silva Tavares', email: 'cleiton.tavares@prof.edu.br', senhaDemo: 'prof123', registro_academico: 'DOC-1091', perfil: 'professor', titulacao: 'Mestre em Informática', ativo: true },
      { id: 'u-prof-06', nome: 'Profa. Joana Gabriela Ribeiro de Souza', email: 'joana.souza@prof.edu.br', senhaDemo: 'prof123', registro_academico: 'DOC-1103', perfil: 'professor', titulacao: 'Doutora em Ciência da Computação', ativo: true },
      { id: 'u-prof-07', nome: 'Prof. Ramon Lacerda Marques', email: 'ramon.marques@prof.edu.br', senhaDemo: 'prof123', registro_academico: 'DOC-1118', perfil: 'professor', titulacao: 'Mestre em Engenharia de Software', ativo: true },
      { id: 'u-alu-01', nome: 'Stefânia Alves Martins', email: 'stefania.martins@aluno.edu.br', senhaDemo: 'aluno123', registro_academico: '2026100142', perfil: 'aluno', curso_id: 'c-es', ativo: true },
      { id: 'u-alu-02', nome: 'Lucas Ferreira Lima', email: 'lucas.lima@aluno.edu.br', senhaDemo: 'aluno123', registro_academico: '2026100189', perfil: 'aluno', curso_id: 'c-es', ativo: true },
      { id: 'u-alu-03', nome: 'Beatriz Costa Rocha', email: 'beatriz.rocha@aluno.edu.br', senhaDemo: 'aluno123', registro_academico: '2026100204', perfil: 'aluno', curso_id: 'c-es', ativo: true },
      { id: 'u-alu-04', nome: 'Gabriel Henrique Souza', email: 'gabriel.souza@aluno.edu.br', senhaDemo: 'aluno123', registro_academico: '2026100215', perfil: 'aluno', curso_id: 'c-es', ativo: true },
      { id: 'u-alu-05', nome: 'Camila Duarte Mendes', email: 'camila.mendes@aluno.edu.br', senhaDemo: 'aluno123', registro_academico: '2026100231', perfil: 'aluno', curso_id: 'c-es', ativo: true },
      { id: 'u-alu-06', nome: 'Rafael Augusto Silva', email: 'rafael.silva@aluno.edu.br', senhaDemo: 'aluno123', registro_academico: '2026100248', perfil: 'aluno', curso_id: 'c-es', ativo: true },
      { id: 'u-alu-07', nome: 'Juliana Ribeiro Campos', email: 'juliana.campos@aluno.edu.br', senhaDemo: 'aluno123', registro_academico: '2026100263', perfil: 'aluno', curso_id: 'c-es', ativo: true },
      { id: 'u-alu-08', nome: 'Pedro Lucas Almeida', email: 'pedro.almeida@aluno.edu.br', senhaDemo: 'aluno123', registro_academico: '2026100279', perfil: 'aluno', curso_id: 'c-es', ativo: true },
    ],
    cursos: [
      { id: 'c-es', codigo: 'ES-1317', nome: 'Engenharia de Software (Bacharelado)', creditos_totais: 240 },
      { id: 'c-cc', codigo: 'CC-1104', nome: 'Ciência da Computação (Bacharelado)', creditos_totais: 240 },
      { id: 'c-si', codigo: 'SI-1208', nome: 'Sistemas de Informação (Bacharelado)', creditos_totais: 200 },
    ],
    curriculos: [
      {
        id: 'cur-2026-2',
        semestre: '2026/2',
        curso_id: 'c-es',
        inicio_matriculas: inicio,
        fim_matriculas: fim,
        periodo_aberto: true,
        processado: false,
      },
    ],
    disciplinas: [
      // 1º Período (Blocos Manhã: 07:00–08:40 | 08:50–10:30 | 10:40–12:20)
      { id: 'd-diw1', codigo: 'ESW-101', nome: 'Desenvolvimento de Interfaces Web', periodo: 1, carga_horaria: 54, creditos: 3, horario: 'Seg 07:00–08:40', sala: 'Prédio 43 · Lab 102', requisito: '—', valor_mensalidade: 310.0, curso_id: 'c-es', curriculo_id: 'cur-2026-2', professor_id: 'u-prof-04', min_alunos: 3, max_alunos: 60, status: 'ABERTA' },
      { id: 'd-fes', codigo: 'ESW-102', nome: 'Fundamentos de Engenharia de Software', periodo: 1, carga_horaria: 90, creditos: 5, horario: 'Ter/Qui 07:00–08:40', sala: 'Prédio 34 · Sala 205', requisito: '—', valor_mensalidade: 420.0, curso_id: 'c-es', curriculo_id: 'cur-2026-2', professor_id: 'u-prof-07', min_alunos: 3, max_alunos: 60, status: 'ABERTA' },
      { id: 'd-alg', codigo: 'ESW-103', nome: 'Introdução à Algoritmos', periodo: 1, carga_horaria: 144, creditos: 8, horario: 'Seg/Qua 08:50–10:30', sala: 'Prédio 43 · Lab 104', requisito: '—', valor_mensalidade: 540.0, curso_id: 'c-es', curriculo_id: 'cur-2026-2', professor_id: 'u-prof-03', min_alunos: 3, max_alunos: 60, status: 'ABERTA' },
      { id: 'd-tiaw', codigo: 'ESW-104', nome: 'Trabalho Interdisciplinar: Desenvolvimento de Aplicações Web', periodo: 1, carga_horaria: 68, creditos: 4, horario: 'Sex 07:00–08:40', sala: 'Prédio 43 · Lab 108', requisito: 'ESW-101', valor_mensalidade: 360.0, curso_id: 'c-es', curriculo_id: 'cur-2026-2', professor_id: 'u-prof-04', min_alunos: 3, max_alunos: 60, status: 'ABERTA' },

      // 2º Período
      { id: 'd-diaw', codigo: 'ESW-201', nome: 'Desenvolvimento e Integração de Aplicações Web', periodo: 2, carga_horaria: 72, creditos: 4, horario: 'Seg/Qua 07:00–08:40', sala: 'Prédio 43 · Lab 204', requisito: 'ESW-101', valor_mensalidade: 380.0, curso_id: 'c-es', curriculo_id: 'cur-2026-2', professor_id: 'u-prof-01', min_alunos: 3, max_alunos: 60, status: 'ABERTA' },
      { id: 'd-pm', codigo: 'ESW-202', nome: 'Programação Modular', periodo: 2, carga_horaria: 144, creditos: 8, horario: 'Ter/Qui 07:00–08:40', sala: 'Prédio 43 · Lab 206', requisito: 'ESW-103', valor_mensalidade: 540.0, curso_id: 'c-es', curriculo_id: 'cur-2026-2', professor_id: 'u-prof-03', min_alunos: 3, max_alunos: 60, status: 'ABERTA' },
      { id: 'd-ihc', codigo: 'ESW-203', nome: 'Interação Humano-Computador', periodo: 2, carga_horaria: 90, creditos: 5, horario: 'Seg/Qua 08:50–10:30', sala: 'Prédio 34 · Sala 108', requisito: 'ESW-102', valor_mensalidade: 420.0, curso_id: 'c-es', curriculo_id: 'cur-2026-2', professor_id: 'u-prof-06', min_alunos: 3, max_alunos: 60, status: 'ABERTA' },
      { id: 'd-arq', codigo: 'ESW-204', nome: 'Arquitetura de Computadores', periodo: 2, carga_horaria: 42, creditos: 2, horario: 'Qui 10:40–12:20', sala: 'Prédio 34 · Sala 112', requisito: 'Introdução à Computação', valor_mensalidade: 260.0, curso_id: 'c-es', curriculo_id: 'cur-2026-2', professor_id: 'u-prof-02', min_alunos: 3, max_alunos: 60, status: 'ABERTA' },
      { id: 'd-calc1', codigo: 'ESW-205', nome: 'Cálculo I', periodo: 2, carga_horaria: 108, creditos: 6, horario: 'Seg/Qua 10:40–12:20', sala: 'Prédio 30 · Sala 304', requisito: '—', valor_mensalidade: 460.0, curso_id: 'c-es', curriculo_id: 'cur-2026-2', professor_id: 'u-prof-06', min_alunos: 3, max_alunos: 60, status: 'ABERTA' },
      { id: 'd-tidcu', codigo: 'ESW-206', nome: 'Trabalho Interdisciplinar: Desenvolvimento Centrado no Usuário', periodo: 2, carga_horaria: 56, creditos: 3, horario: 'Sex 08:50–10:30', sala: 'Prédio 43 · Lab 202', requisito: 'ESW-104', valor_mensalidade: 310.0, curso_id: 'c-es', curriculo_id: 'cur-2026-2', professor_id: 'u-prof-05', min_alunos: 3, max_alunos: 60, status: 'ABERTA' },
      { id: 'd-ipi', codigo: 'ESW-207', nome: 'Introdução à Pesquisa em Informática', periodo: 2, carga_horaria: 36, creditos: 2, horario: 'Sex 10:40–12:20', sala: 'Prédio 34 · Sala 102', requisito: '—', valor_mensalidade: 230.0, curso_id: 'c-es', curriculo_id: 'cur-2026-2', professor_id: 'u-prof-05', min_alunos: 3, max_alunos: 60, status: 'ABERTA' },

      // 3º Período
      { id: 'd-bd', codigo: 'ESW-301', nome: 'Bancos de Dados', periodo: 3, carga_horaria: 72, creditos: 4, horario: 'Ter/Qui 08:50–10:30', sala: 'Prédio 43 · Lab 302', requisito: 'ESW-202', valor_mensalidade: 390.0, curso_id: 'c-es', curriculo_id: 'cur-2026-2', professor_id: 'u-prof-02', min_alunos: 3, max_alunos: 60, status: 'ABERTA' },
      { id: 'd-req', codigo: 'ESW-302', nome: 'Engenharia de Requisitos de Software', periodo: 3, carga_horaria: 84, creditos: 5, horario: 'Ter/Qui 10:40–12:20', sala: 'Prédio 34 · Sala 210', requisito: 'ESW-102', valor_mensalidade: 410.0, curso_id: 'c-es', curriculo_id: 'cur-2026-2', professor_id: 'u-prof-07', min_alunos: 3, max_alunos: 60, status: 'ABERTA' },
      { id: 'd-ed', codigo: 'ESW-303', nome: 'Estruturas de Dados', periodo: 3, carga_horaria: 144, creditos: 8, horario: 'Seg/Qua 10:40–12:20', sala: 'Prédio 43 · Lab 305', requisito: 'ESW-202', valor_mensalidade: 540.0, curso_id: 'c-es', curriculo_id: 'cur-2026-2', professor_id: 'u-prof-03', min_alunos: 3, max_alunos: 60, status: 'ABERTA' },
      { id: 'd-so', codigo: 'ESW-304', nome: 'Fundamentos de Sistemas Operacionais', periodo: 3, carga_horaria: 84, creditos: 5, horario: 'Seg/Qua 10:40–12:20', sala: 'Prédio 34 · Sala 306', requisito: 'ESW-204', valor_mensalidade: 410.0, curso_id: 'c-es', curriculo_id: 'cur-2026-2', professor_id: 'u-prof-02', min_alunos: 3, max_alunos: 60, status: 'ABERTA' },

      // 4º ao 6º Período (Disciplinas Avançadas e Optativas)
      { id: 'd-devops', codigo: 'ESW-401', nome: 'Cultura e Práticas DevOps', periodo: 4, carga_horaria: 54, creditos: 3, horario: 'Sex 07:00–08:40', sala: 'Prédio 43 · Lab 401', requisito: 'ESW-201', valor_mensalidade: 320.0, curso_id: 'c-es', curriculo_id: 'cur-2026-2', professor_id: 'u-prof-01', min_alunos: 3, max_alunos: 60, status: 'ABERTA' },
      { id: 'd-gps', codigo: 'ESW-402', nome: 'Gerência de Projetos de Software', periodo: 4, carga_horaria: 60, creditos: 3, horario: 'Ter 10:40–12:20', sala: 'Prédio 34 · Sala 314', requisito: 'ESW-302', valor_mensalidade: 330.0, curso_id: 'c-es', curriculo_id: 'cur-2026-2', professor_id: 'u-prof-05', min_alunos: 3, max_alunos: 60, status: 'ABERTA' },
      { id: 'd-ia', codigo: 'ESW-501', nome: 'Fundamentos de Inteligência Artificial', periodo: 5, carga_horaria: 54, creditos: 3, horario: 'Qui 10:40–12:20', sala: 'Prédio 43 · Lab 404', requisito: 'ESW-303', valor_mensalidade: 340.0, curso_id: 'c-es', curriculo_id: 'cur-2026-2', professor_id: 'u-prof-06', min_alunos: 3, max_alunos: 60, status: 'ABERTA' },
      { id: 'd-asw', codigo: 'ESW-601', nome: 'Arquitetura de Software', periodo: 6, carga_horaria: 84, creditos: 5, horario: 'Ter/Qui 08:50–10:30', sala: 'Prédio 43 · Lab 406', requisito: 'ESW-302', valor_mensalidade: 420.0, curso_id: 'c-es', curriculo_id: 'cur-2026-2', professor_id: 'u-prof-01', min_alunos: 3, max_alunos: 60, status: 'ABERTA' },
      { id: 'd-sec', codigo: 'ESW-602', nome: 'Segurança em Desenvolvimento de Software', periodo: 6, carga_horaria: 72, creditos: 4, horario: 'Sex 10:40–12:20', sala: 'Prédio 43 · Lab 408', requisito: 'ESW-201', valor_mensalidade: 390.0, curso_id: 'c-es', curriculo_id: 'cur-2026-2', professor_id: 'u-prof-01', min_alunos: 3, max_alunos: 60, status: 'ABERTA' },
      // Ciência da Computação (para validação de isolamento por curso)
      { id: 'd-cc-aed', codigo: 'CCS-101', nome: 'Algoritmos e Estruturas de Dados I', periodo: 1, carga_horaria: 72, creditos: 4, horario: 'Ter/Qui 08:50–10:30', sala: 'Prédio 43 · Lab 110', requisito: '—', valor_mensalidade: 390.0, curso_id: 'c-cc', curriculo_id: 'cur-2026-2', professor_id: 'u-prof-04', min_alunos: 3, max_alunos: 60, status: 'ABERTA' },
      { id: 'd-cc-comp', codigo: 'CCS-201', nome: 'Compiladores', periodo: 5, carga_horaria: 72, creditos: 4, horario: 'Qua 10:40–12:20', sala: 'Prédio 43 · Lab 310', requisito: 'CCS-101', valor_mensalidade: 410.0, curso_id: 'c-cc', curriculo_id: 'cur-2026-2', professor_id: 'u-prof-04', min_alunos: 3, max_alunos: 60, status: 'ABERTA' },

      // Sistemas de Informação (para validação de isolamento por curso)
      { id: 'd-si-fsi', codigo: 'SIN-101', nome: 'Fundamentos de Sistemas de Informação', periodo: 1, carga_horaria: 72, creditos: 4, horario: 'Seg/Qua 08:50–10:30', sala: 'Prédio 34 · Sala 202', requisito: '—', valor_mensalidade: 360.0, curso_id: 'c-si', curriculo_id: 'cur-2026-2', professor_id: 'u-prof-07', min_alunos: 3, max_alunos: 60, status: 'ABERTA' },
      { id: 'd-si-gov', codigo: 'SIN-201', nome: 'Governança de Tecnologia da Informação', periodo: 4, carga_horaria: 60, creditos: 3, horario: 'Sex 08:50–10:30', sala: 'Prédio 34 · Sala 208', requisito: 'SIN-101', valor_mensalidade: 340.0, curso_id: 'c-si', curriculo_id: 'cur-2026-2', professor_id: 'u-prof-07', min_alunos: 3, max_alunos: 60, status: 'ABERTA' },
    ],
    matriculas: [
      { id: 'm-001', aluno_id: 'u-alu-01', disciplina_id: 'd-diaw', curriculo_id: 'cur-2026-2', tipo: 'OBRIGATORIA', status: 'CONFIRMADA', data_matricula: inicio, cancelada_em: null },
      { id: 'm-002', aluno_id: 'u-alu-02', disciplina_id: 'd-diaw', curriculo_id: 'cur-2026-2', tipo: 'OBRIGATORIA', status: 'CONFIRMADA', data_matricula: inicio, cancelada_em: null },
      { id: 'm-003', aluno_id: 'u-alu-03', disciplina_id: 'd-diaw', curriculo_id: 'cur-2026-2', tipo: 'OBRIGATORIA', status: 'CONFIRMADA', data_matricula: inicio, cancelada_em: null },
      { id: 'm-004', aluno_id: 'u-alu-04', disciplina_id: 'd-diaw', curriculo_id: 'cur-2026-2', tipo: 'OBRIGATORIA', status: 'CONFIRMADA', data_matricula: inicio, cancelada_em: null },
      { id: 'm-005', aluno_id: 'u-alu-05', disciplina_id: 'd-diaw', curriculo_id: 'cur-2026-2', tipo: 'OBRIGATORIA', status: 'CONFIRMADA', data_matricula: inicio, cancelada_em: null },

      { id: 'm-006', aluno_id: 'u-alu-01', disciplina_id: 'd-pm', curriculo_id: 'cur-2026-2', tipo: 'OBRIGATORIA', status: 'CONFIRMADA', data_matricula: inicio, cancelada_em: null },
      { id: 'm-007', aluno_id: 'u-alu-02', disciplina_id: 'd-pm', curriculo_id: 'cur-2026-2', tipo: 'OBRIGATORIA', status: 'CONFIRMADA', data_matricula: inicio, cancelada_em: null },
      { id: 'm-008', aluno_id: 'u-alu-06', disciplina_id: 'd-pm', curriculo_id: 'cur-2026-2', tipo: 'OBRIGATORIA', status: 'CONFIRMADA', data_matricula: inicio, cancelada_em: null },
      { id: 'm-009', aluno_id: 'u-alu-07', disciplina_id: 'd-pm', curriculo_id: 'cur-2026-2', tipo: 'OBRIGATORIA', status: 'CONFIRMADA', data_matricula: inicio, cancelada_em: null },

      { id: 'm-010', aluno_id: 'u-alu-02', disciplina_id: 'd-ihc', curriculo_id: 'cur-2026-2', tipo: 'OBRIGATORIA', status: 'CONFIRMADA', data_matricula: inicio, cancelada_em: null },
      { id: 'm-011', aluno_id: 'u-alu-03', disciplina_id: 'd-ihc', curriculo_id: 'cur-2026-2', tipo: 'OBRIGATORIA', status: 'CONFIRMADA', data_matricula: inicio, cancelada_em: null },
      { id: 'm-012', aluno_id: 'u-alu-06', disciplina_id: 'd-ihc', curriculo_id: 'cur-2026-2', tipo: 'OBRIGATORIA', status: 'CONFIRMADA', data_matricula: inicio, cancelada_em: null },
      { id: 'm-013', aluno_id: 'u-alu-08', disciplina_id: 'd-ihc', curriculo_id: 'cur-2026-2', tipo: 'OBRIGATORIA', status: 'CONFIRMADA', data_matricula: inicio, cancelada_em: null },

      { id: 'm-014', aluno_id: 'u-alu-01', disciplina_id: 'd-devops', curriculo_id: 'cur-2026-2', tipo: 'OPTATIVA', status: 'CONFIRMADA', data_matricula: inicio, cancelada_em: null },
      { id: 'm-015', aluno_id: 'u-alu-04', disciplina_id: 'd-devops', curriculo_id: 'cur-2026-2', tipo: 'OPTATIVA', status: 'CONFIRMADA', data_matricula: inicio, cancelada_em: null },
      { id: 'm-016', aluno_id: 'u-alu-07', disciplina_id: 'd-devops', curriculo_id: 'cur-2026-2', tipo: 'OPTATIVA', status: 'CONFIRMADA', data_matricula: inicio, cancelada_em: null },

      { id: 'm-017', aluno_id: 'u-alu-03', disciplina_id: 'd-bd', curriculo_id: 'cur-2026-2', tipo: 'OBRIGATORIA', status: 'CONFIRMADA', data_matricula: inicio, cancelada_em: null },
      { id: 'm-018', aluno_id: 'u-alu-05', disciplina_id: 'd-bd', curriculo_id: 'cur-2026-2', tipo: 'OBRIGATORIA', status: 'CONFIRMADA', data_matricula: inicio, cancelada_em: null },
      { id: 'm-019', aluno_id: 'u-alu-08', disciplina_id: 'd-bd', curriculo_id: 'cur-2026-2', tipo: 'OBRIGATORIA', status: 'CONFIRMADA', data_matricula: inicio, cancelada_em: null },

      { id: 'm-020', aluno_id: 'u-alu-04', disciplina_id: 'd-asw', curriculo_id: 'cur-2026-2', tipo: 'OBRIGATORIA', status: 'CONFIRMADA', data_matricula: inicio, cancelada_em: null },
      { id: 'm-021', aluno_id: 'u-alu-06', disciplina_id: 'd-asw', curriculo_id: 'cur-2026-2', tipo: 'OBRIGATORIA', status: 'CONFIRMADA', data_matricula: inicio, cancelada_em: null },
      { id: 'm-022', aluno_id: 'u-alu-08', disciplina_id: 'd-asw', curriculo_id: 'cur-2026-2', tipo: 'OBRIGATORIA', status: 'CONFIRMADA', data_matricula: inicio, cancelada_em: null },

      { id: 'm-023', aluno_id: 'u-alu-05', disciplina_id: 'd-sec', curriculo_id: 'cur-2026-2', tipo: 'OPTATIVA', status: 'CONFIRMADA', data_matricula: inicio, cancelada_em: null },
      { id: 'm-024', aluno_id: 'u-alu-07', disciplina_id: 'd-sec', curriculo_id: 'cur-2026-2', tipo: 'OPTATIVA', status: 'CONFIRMADA', data_matricula: inicio, cancelada_em: null },
    ],
    notificacoes_cobranca: [
      { id: 'cob-001', aluno_id: 'u-alu-01', curriculo_id: 'cur-2026-2', matricula_id: 'm-001', descricao: 'Matrícula 2026/2 · ESW-201 Desenvolvimento e Integração de Aplicações Web (OBRIGATÓRIA)', valor_total: 380.0, status: 'NOTIFICADA', notificado_em: inicio },
      { id: 'cob-002', aluno_id: 'u-alu-01', curriculo_id: 'cur-2026-2', matricula_id: 'm-006', descricao: 'Matrícula 2026/2 · ESW-202 Programação Modular (OBRIGATÓRIA)', valor_total: 540.0, status: 'NOTIFICADA', notificado_em: inicio },
      { id: 'cob-003', aluno_id: 'u-alu-01', curriculo_id: 'cur-2026-2', matricula_id: 'm-014', descricao: 'Matrícula 2026/2 · ESW-401 Cultura e Práticas DevOps (OPTATIVA)', valor_total: 320.0, status: 'NOTIFICADA', notificado_em: inicio },
      { id: 'cob-004', aluno_id: 'u-alu-02', curriculo_id: 'cur-2026-2', matricula_id: 'm-002', descricao: 'Matrícula 2026/2 · ESW-201 Desenvolvimento e Integração de Aplicações Web (OBRIGATÓRIA)', valor_total: 380.0, status: 'NOTIFICADA', notificado_em: inicio },
    ],
  };
}

export const DataStore = {
  isRemote() {
    return isSupabaseConfigured();
  },

  client() {
    return getSupabaseClient();
  },

  getDemoState() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const inicial = criarEstadoInicialDemo();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(inicial));
      return inicial;
    }
    try {
      return JSON.parse(raw);
    } catch {
      const inicial = criarEstadoInicialDemo();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(inicial));
      return inicial;
    }
  },

  saveDemoState(state) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  },

  resetDemoState() {
    const inicial = criarEstadoInicialDemo();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(inicial));
    return inicial;
  },

  getDemoSession() {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  },

  setDemoSession(user) {
    if (!user) {
      localStorage.removeItem(SESSION_KEY);
      return;
    }
    localStorage.setItem(SESSION_KEY, JSON.stringify(user));
  },

  gerarId,
};
