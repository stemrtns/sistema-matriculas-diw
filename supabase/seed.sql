-- ============================================================================
-- Dados Iniciais (Seed) — Grade demonstrativa de Engenharia de Software
-- Horários, salas e alocações são dados de demonstração.
-- Turno Manhã: aulas de 50 min (2 aulas/bloco), intervalo de 10 min, 07:00–12:20
--   Bloco 1 (1ª–2ª): 07:00–08:40 | Intervalo: 08:40–08:50
--   Bloco 2 (3ª–4ª): 08:50–10:30 | Intervalo: 10:30–10:40
--   Bloco 3 (5ª–6ª): 10:40–12:20
-- ============================================================================

insert into public.cursos (id, codigo, nome, creditos_totais)
values
  ('11111111-1111-4111-8111-111111111101', 'ES-1317', 'Engenharia de Software (Bacharelado)', 240),
  ('11111111-1111-4111-8111-111111111102', 'CC-1104', 'Ciência da Computação (Bacharelado)', 240),
  ('11111111-1111-4111-8111-111111111103', 'SI-1208', 'Sistemas de Informação (Bacharelado)', 200)
on conflict (codigo) do nothing;

insert into public.curriculos (id, semestre, curso_id, inicio_matriculas, fim_matriculas, periodo_aberto, processado)
values
  (
    '22222222-2222-4222-8222-222222222201',
    '2026/2',
    '11111111-1111-4111-8111-111111111101',
    now() - interval '3 days',
    now() + interval '15 days',
    true,
    false
  )
on conflict (semestre) do nothing;

insert into public.disciplinas (id, codigo, nome, periodo, carga_horaria, creditos, horario, sala, requisito, valor_mensalidade, curso_id, curriculo_id, min_alunos, max_alunos, status)
values
  -- 1º Período
  ('33333333-3333-4333-8333-333333333101', 'ESW-101', 'Desenvolvimento de Interfaces Web', 1, 54, 3, 'Seg 07:00–08:40', 'Prédio 43 · Lab 102', '—', 310.00, '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', 3, 60, 'ABERTA'),
  ('33333333-3333-4333-8333-333333333102', 'ESW-102', 'Fundamentos de Engenharia de Software', 1, 90, 5, 'Ter/Qui 07:00–08:40', 'Prédio 34 · Sala 205', '—', 420.00, '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', 3, 60, 'ABERTA'),
  ('33333333-3333-4333-8333-333333333103', 'ESW-103', 'Introdução à Algoritmos', 1, 144, 8, 'Seg/Qua 08:50–10:30', 'Prédio 43 · Lab 104', '—', 540.00, '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', 3, 60, 'ABERTA'),
  ('33333333-3333-4333-8333-333333333104', 'ESW-104', 'Trabalho Interdisciplinar: Desenvolvimento de Aplicações Web', 1, 68, 4, 'Sex 07:00–08:40', 'Prédio 43 · Lab 108', 'ESW-101', 360.00, '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', 3, 60, 'ABERTA'),

  -- 2º Período
  ('33333333-3333-4333-8333-333333333201', 'ESW-201', 'Desenvolvimento e Integração de Aplicações Web', 2, 72, 4, 'Seg/Qua 07:00–08:40', 'Prédio 43 · Lab 204', 'ESW-101', 380.00, '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', 3, 60, 'ABERTA'),
  ('33333333-3333-4333-8333-333333333202', 'ESW-202', 'Programação Modular', 2, 144, 8, 'Ter/Qui 07:00–08:40', 'Prédio 43 · Lab 206', 'ESW-103', 540.00, '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', 3, 60, 'ABERTA'),
  ('33333333-3333-4333-8333-333333333203', 'ESW-203', 'Interação Humano-Computador', 2, 90, 5, 'Seg/Qua 08:50–10:30', 'Prédio 34 · Sala 108', 'ESW-102', 420.00, '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', 3, 60, 'ABERTA'),
  ('33333333-3333-4333-8333-333333333204', 'ESW-204', 'Arquitetura de Computadores', 2, 42, 2, 'Qui 10:40–12:20', 'Prédio 34 · Sala 112', 'Introdução à Computação', 260.00, '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', 3, 60, 'ABERTA'),
  ('33333333-3333-4333-8333-333333333205', 'ESW-205', 'Cálculo I', 2, 108, 6, 'Seg/Qua 10:40–12:20', 'Prédio 30 · Sala 304', '—', 460.00, '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', 3, 60, 'ABERTA'),
  ('33333333-3333-4333-8333-333333333206', 'ESW-206', 'Trabalho Interdisciplinar: Desenvolvimento Centrado no Usuário', 2, 56, 3, 'Sex 08:50–10:30', 'Prédio 43 · Lab 202', 'ESW-104', 310.00, '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', 3, 60, 'ABERTA'),
  ('33333333-3333-4333-8333-333333333207', 'ESW-207', 'Introdução à Pesquisa em Informática', 2, 36, 2, 'Sex 10:40–12:20', 'Prédio 34 · Sala 102', '—', 230.00, '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', 3, 60, 'ABERTA'),

  -- 3º Período
  ('33333333-3333-4333-8333-333333333301', 'ESW-301', 'Bancos de Dados', 3, 72, 4, 'Ter/Qui 08:50–10:30', 'Prédio 43 · Lab 302', 'ESW-202', 390.00, '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', 3, 60, 'ABERTA'),
  ('33333333-3333-4333-8333-333333333302', 'ESW-302', 'Engenharia de Requisitos de Software', 3, 84, 5, 'Ter/Qui 10:40–12:20', 'Prédio 34 · Sala 210', 'ESW-102', 410.00, '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', 3, 60, 'ABERTA'),
  ('33333333-3333-4333-8333-333333333303', 'ESW-303', 'Estruturas de Dados', 3, 144, 8, 'Seg/Qua 10:40–12:20', 'Prédio 43 · Lab 305', 'ESW-202', 540.00, '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', 3, 60, 'ABERTA'),
  ('33333333-3333-4333-8333-333333333304', 'ESW-304', 'Fundamentos de Sistemas Operacionais', 3, 84, 5, 'Seg/Qua 10:40–12:20', 'Prédio 34 · Sala 306', 'ESW-204', 410.00, '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', 3, 60, 'ABERTA'),

  -- 4º ao 6º Período
  ('33333333-3333-4333-8333-333333333401', 'ESW-401', 'Cultura e Práticas DevOps', 4, 54, 3, 'Sex 07:00–08:40', 'Prédio 43 · Lab 401', 'ESW-201', 320.00, '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', 3, 60, 'ABERTA'),
  ('33333333-3333-4333-8333-333333333402', 'ESW-402', 'Gerência de Projetos de Software', 4, 60, 3, 'Ter 10:40–12:20', 'Prédio 34 · Sala 314', 'ESW-302', 330.00, '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', 3, 60, 'ABERTA'),
  ('33333333-3333-4333-8333-333333333501', 'ESW-501', 'Fundamentos de Inteligência Artificial', 5, 54, 3, 'Qui 10:40–12:20', 'Prédio 43 · Lab 404', 'ESW-303', 340.00, '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', 3, 60, 'ABERTA'),
  ('33333333-3333-4333-8333-333333333601', 'ESW-601', 'Arquitetura de Software', 6, 84, 5, 'Ter/Qui 08:50–10:30', 'Prédio 43 · Lab 406', 'ESW-302', 420.00, '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', 3, 60, 'ABERTA'),
  ('33333333-3333-4333-8333-333333333602', 'ESW-602', 'Segurança em Desenvolvimento de Software', 6, 72, 4, 'Sex 10:40–12:20', 'Prédio 43 · Lab 408', 'ESW-201', 390.00, '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', 3, 60, 'ABERTA'),
  -- Ciência da Computação e Sistemas de Informação (isolamento por curso)
  ('33333333-3333-4333-8333-333333333701', 'CCS-101', 'Algoritmos e Estruturas de Dados I', 1, 72, 4, 'Ter/Qui 08:50–10:30', 'Prédio 43 · Lab 110', '—', 390.00, '11111111-1111-4111-8111-111111111102', '22222222-2222-4222-8222-222222222201', 3, 60, 'ABERTA'),
  ('33333333-3333-4333-8333-333333333702', 'CCS-201', 'Compiladores', 5, 72, 4, 'Qua 10:40–12:20', 'Prédio 43 · Lab 310', 'CCS-101', 410.00, '11111111-1111-4111-8111-111111111102', '22222222-2222-4222-8222-222222222201', 3, 60, 'ABERTA'),
  ('33333333-3333-4333-8333-333333333801', 'SIN-101', 'Fundamentos de Sistemas de Informação', 1, 72, 4, 'Seg/Qua 08:50–10:30', 'Prédio 34 · Sala 202', '—', 360.00, '11111111-1111-4111-8111-111111111103', '22222222-2222-4222-8222-222222222201', 3, 60, 'ABERTA'),
  ('33333333-3333-4333-8333-333333333802', 'SIN-201', 'Governança de Tecnologia da Informação', 4, 60, 3, 'Sex 08:50–10:30', 'Prédio 34 · Sala 208', 'SIN-101', 340.00, '11111111-1111-4111-8111-111111111103', '22222222-2222-4222-8222-222222222201', 3, 60, 'ABERTA')
on conflict (codigo) do update set
  curso_id = excluded.curso_id,
  periodo = excluded.periodo,
  carga_horaria = excluded.carga_horaria,
  creditos = excluded.creditos,
  horario = excluded.horario,
  sala = excluded.sala,
  requisito = excluded.requisito,
  valor_mensalidade = excluded.valor_mensalidade;
