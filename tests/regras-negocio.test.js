import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: (k) => mem.delete(k),
  clear: () => mem.clear(),
};

import { AuthService } from '../src/services/AuthService.js';
import { MatriculaService } from '../src/services/MatriculaService.js';
import { SecretariaService } from '../src/services/SecretariaService.js';
import { ProfessorService } from '../src/services/ProfessorService.js';
import { DataStore } from '../src/services/DataStore.js';
import { Curriculo } from '../src/models/Curriculo.js';

DataStore.resetDemoState();

// 1. Autenticação + autocadastro de aluno
const aluno = await AuthService.login('stefania.martins@aluno.edu.br', 'aluno123');
assert.equal(aluno.perfil, 'aluno');
await assert.rejects(() => AuthService.login('stefania.martins@aluno.edu.br', 'senha-errada'));

const novoAuto = await AuthService.cadastrarAluno({
  nome: 'Aluno Autocadastro',
  email: 'autocadastro@aluno.edu.br',
  senha: 'senha123',
});
assert.equal(novoAuto.perfil, 'aluno');
await SecretariaService.removerUsuario(novoAuto.id);

// 1b. Detecção automática de choque de horário (ESW-101 Seg 07:00 colide com ESW-201 Seg/Qua 07:00)
await assert.rejects(
  () => MatriculaService.matricular({ aluno, disciplinaId: 'd-diw1', curriculoId: 'cur-2026-2', tipo: 'OBRIGATORIA' }),
  /Choque de horário/
);

// 2. Regras de matrícula: até 4 obrigatórias e até 2 optativas
let portal = await MatriculaService.carregarPortalAluno(aluno.id);
assert.equal(portal.minhasMatriculas.filter((m) => m.tipo === 'OBRIGATORIA').length, 2);
assert.equal(portal.minhasMatriculas.filter((m) => m.tipo === 'OPTATIVA').length, 1);

await MatriculaService.matricular({ aluno, disciplinaId: 'd-ihc', curriculoId: 'cur-2026-2', tipo: 'OBRIGATORIA' });
await MatriculaService.matricular({ aluno, disciplinaId: 'd-bd', curriculoId: 'cur-2026-2', tipo: 'OBRIGATORIA' });
await assert.rejects(
  () => MatriculaService.matricular({ aluno, disciplinaId: 'd-arq', curriculoId: 'cur-2026-2', tipo: 'OBRIGATORIA' }),
  /máximo de 4 disciplinas obrigatórias/
);

await MatriculaService.matricular({ aluno, disciplinaId: 'd-sec', curriculoId: 'cur-2026-2', tipo: 'OPTATIVA' });
await assert.rejects(
  () => MatriculaService.matricular({ aluno, disciplinaId: 'd-ia', curriculoId: 'cur-2026-2', tipo: 'OPTATIVA' }),
  /máximo de 2 disciplinas optativas/
);

// 3. Notificação automática ao Sistema de Cobranças
portal = await MatriculaService.carregarPortalAluno(aluno.id);
assert.ok(portal.cobrancas.some((c) => c.descricao.includes('ESW-203')));

// 4. Cancelamento de matrícula dentro do período aberto
const matIhc = portal.minhasMatriculas.find((m) => m.disciplinaId === 'd-ihc');
await MatriculaService.cancelarMatricula({ matriculaId: matIhc.id, alunoId: aluno.id });
portal = await MatriculaService.carregarPortalAluno(aluno.id);
assert.ok(!portal.minhasMatriculas.some((m) => m.disciplinaId === 'd-ihc'));
assert.ok(portal.cobrancas.some((c) => c.status === 'ESTORNADA'));

// 5. Consulta do Professor (ESW-201 possui 5 alunos matriculados)
const prof = await AuthService.login('joao.aramuni@prof.edu.br', 'prof123');
const profPortal = await ProfessorService.carregarPortalProfessor(prof.id);
const diawTurma = profPortal.turmas.find((t) => t.disciplina.codigo === 'ESW-201');
assert.equal(diawTurma.alunos.length, 5);

// 6. CRUD completo na Secretaria (Cursos, Disciplinas com período/carga horária e Usuários)
const novoCurso = await SecretariaService.salvarCurso({ codigo: 'EC-99', nome: 'Engenharia de Controle', creditosTotais: 220 });
const cursoEditado = await SecretariaService.salvarCurso({ id: novoCurso.id, codigo: 'EC-99', nome: 'Engenharia de Controle e Automação', creditosTotais: 240 });
assert.equal(cursoEditado.creditosTotais, 240);

const novoProf = await SecretariaService.salvarUsuario({ nome: 'Prof. Teste', email: 'prof.teste@edu.br', senha: '123456', perfil: 'professor' });
const profEditado = await SecretariaService.salvarUsuario({ id: novoProf.id, nome: 'Prof. Teste Editado', email: 'prof.teste@edu.br', perfil: 'professor' });
assert.equal(profEditado.nome, 'Prof. Teste Editado');

const novaDisc = await SecretariaService.salvarDisciplina({ codigo: 'TST-999', nome: 'Disciplina Teste', periodo: 7, cargaHoraria: 72, creditos: 4, valorMensalidade: 300, cursoId: novoCurso.id, curriculoId: 'cur-2026-2', professorId: novoProf.id });
const discEditada = await SecretariaService.salvarDisciplina({ id: novaDisc.id, codigo: 'TST-999', nome: 'Disciplina Teste Editada', periodo: 8, cargaHoraria: 108, creditos: 6, valorMensalidade: 350, cursoId: novoCurso.id, curriculoId: 'cur-2026-2', professorId: novoProf.id });
assert.equal(discEditada.cargaHoraria, 108);
assert.equal(discEditada.periodo, 8);

// 7. Regra de limite máximo de 60 alunos (encerramento automático no 60º e reabertura ao cancelar)
let ultimaMatricula = null;
let ultimoAlunoId = null;
for (let i = 1; i <= 60; i += 1) {
  const a = await SecretariaService.salvarUsuario({
    nome: `Aluno Lote ${i}`,
    email: `lote${i}@aluno.edu.br`,
    senha: '123456',
    perfil: 'aluno',
  });
  ultimaMatricula = await MatriculaService.matricular({
    aluno: a,
    disciplinaId: novaDisc.id,
    curriculoId: 'cur-2026-2',
    tipo: 'OBRIGATORIA',
  });
  ultimoAlunoId = a.id;
}
let painelSec = await SecretariaService.carregarPainelCompleto();
assert.equal(painelSec.disciplinas.find((d) => d.id === novaDisc.id).status, 'ENCERRADA');

const aluno61 = await SecretariaService.salvarUsuario({
  nome: 'Aluno 61',
  email: 'lote61@aluno.edu.br',
  senha: '123456',
  perfil: 'aluno',
});
await assert.rejects(
  () => MatriculaService.matricular({ aluno: aluno61, disciplinaId: novaDisc.id, curriculoId: 'cur-2026-2', tipo: 'OBRIGATORIA' }),
  /Inscrições encerradas/
);

await MatriculaService.cancelarMatricula({ matriculaId: ultimaMatricula.id, alunoId: ultimoAlunoId });
painelSec = await SecretariaService.carregarPainelCompleto();
assert.equal(painelSec.disciplinas.find((d) => d.id === novaDisc.id).status, 'ABERTA');

await SecretariaService.removerDisciplina(novaDisc.id);
await SecretariaService.removerCurso(novoCurso.id);
await SecretariaService.removerUsuario(novoProf.id);

// 8. Validação por janela de datas no modelo Curriculo
const curriculoExpirado = new Curriculo({
  id: 'cur-exp',
  semestre: '2025/1',
  inicioMatriculas: '2025-01-01T00:00:00Z',
  fimMatriculas: '2025-01-15T00:00:00Z',
  periodoAberto: true,
  processado: false,
});
assert.equal(curriculoExpirado.estaEmPeriodoDeMatricula(new Date('2026-11-29T12:00:00Z')), false);
assert.equal(curriculoExpirado.estaEmPeriodoDeMatricula(new Date('2025-01-10T12:00:00Z')), true);

// 9. Encerramento do período pela Secretaria (>= 3 ATIVA, < 3 CANCELADA)
// Com a matriz PUC Minas (20 disciplinas): 7 atingiram >= 3 alunos (d-diaw:5, d-pm:4, d-ihc:4, d-devops:3, d-bd:4, d-asw:3, d-sec:3) e 13 ficam < 3
const resultado = await SecretariaService.encerrarPeriodo('cur-2026-2');
assert.equal(resultado.ativas, 7);
assert.equal(resultado.canceladas, 17);

// 10. Bloqueio de novas matrículas fora do período
await assert.rejects(
  () => MatriculaService.matricular({ aluno, disciplinaId: 'd-ia', curriculoId: 'cur-2026-2', tipo: 'OPTATIVA' }),
  /período de matrículas está encerrado/
);

// 11. Validação dos blocos oficiais do Turno Manhã (07:00–12:20, 50 min × 2 aulas, intervalo 10 min) e zero choque docente
DataStore.resetDemoState();
const estadoInicial = DataStore.getDemoState();
const faixasOficiais = new Set(['07:00–08:40', '08:50–10:30', '10:40–12:20']);
const agendaDocente = new Map();

for (const d of estadoInicial.disciplinas) {
  const slots = MatriculaService.extrairSlotsHorario(d.horario);
  assert.ok(slots.length >= 1, `Disciplina ${d.codigo} deve possuir horário válido`);
  for (const slot of slots) {
    const [, faixa] = slot.split(' ');
    assert.ok(faixasOficiais.has(faixa), `Faixa fora do padrão 07:00–12:20 em ${d.codigo}: ${faixa}`);
    const chaveProf = `${d.professor_id}::${slot}`;
    assert.equal(agendaDocente.has(chaveProf), false, `Conflito de horário para docente ${d.professor_id} em ${slot} (${d.codigo} vs ${agendaDocente.get(chaveProf)})`);
    agendaDocente.set(chaveProf, d.codigo);
  }
}

// 12. Secretaria cadastrando disciplina com horário oficial, sala e pré-requisito
const discExtra = await SecretariaService.salvarDisciplina({
  codigo: 'ESW-999',
  nome: 'Tópicos Especiais em Engenharia de Software',
  periodo: 6,
  cargaHoraria: 72,
  creditos: 4,
  horario: 'Sex 08:50–10:30',
  sala: 'Prédio 43 · Lab 410',
  requisito: 'ESW-302',
  valorMensalidade: 390,
  cursoId: 'c-es',
  curriculoId: 'cur-2026-2',
  professorId: 'u-prof-01',
});
assert.equal(discExtra.horario, 'Sex 08:50–10:30');
assert.equal(discExtra.requisito, 'ESW-302');
assert.equal(discExtra.sala, 'Prédio 43 · Lab 410');
await SecretariaService.removerDisciplina(discExtra.id);

// A criação deve bloquear conflito docente e faixa fora dos blocos da manhã.
const disciplinaTeste = {
  codigo: 'ESW-TESTE', nome: 'Verificação docente', cursoId: 'c-es',
  curriculoId: 'cur-2026-2', professorId: 'u-prof-01', horario: 'Seg 07:00-08:40',
};
await assert.rejects(() => SecretariaService.salvarDisciplina(disciplinaTeste), /agenda do professor/);
await assert.rejects(
  () => SecretariaService.salvarDisciplina({ ...disciplinaTeste, horario: 'Seg 07:30–09:10' }),
  /três blocos/
);
await assert.rejects(
  () => SecretariaService.salvarDisciplina({ ...disciplinaTeste, maxAlunos: 61 }),
  /máximo de 60/
);
await assert.rejects(
  () => AuthService.cadastrarAluno({ nome: 'Teste', email: 'sem-arroba', senha: 'teste123' }),
  /e-mail válido/
);


// Isolamento por curso: aluno de Engenharia de Software não pode se matricular em disciplina de Ciência da Computação
DataStore.resetDemoState();
const alunaES = await AuthService.login('stefania.martins@aluno.edu.br', 'aluno123');
assert.equal(alunaES.cursoId, 'c-es');
await assert.rejects(
  () => MatriculaService.matricular({ aluno: alunaES, disciplinaId: 'd-cc-aed', curriculoId: 'cur-2026-2', tipo: 'OBRIGATORIA' }),
  /disciplinas do seu curso/
);


// Aprovação e recusa de solicitações de matrícula pela Secretaria
DataStore.resetDemoState();
await SecretariaService.avaliarMatricula({ matriculaId: 'm-001', decisao: 'DEFERIDA' });
let painelMat = await SecretariaService.carregarPainelCompleto();
assert.equal(painelMat.matriculasTodas.find((m) => m.id === 'm-001').status_secretaria, 'DEFERIDA');
await SecretariaService.avaliarMatricula({ matriculaId: 'm-014', decisao: 'INDEFERIDA' });
painelMat = await SecretariaService.carregarPainelCompleto();
assert.equal(painelMat.matriculasTodas.find((m) => m.id === 'm-014').status, 'CANCELADA');
assert.equal(painelMat.cobrancas.find((c) => c.matricula_id === 'm-014').status, 'ESTORNADA');

console.log('OK: autenticação, CRUD, 4+2, lotação, cobrança, quórum, janela e agenda validados no modo local.');
