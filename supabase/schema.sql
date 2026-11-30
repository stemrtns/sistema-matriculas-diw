
create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. TIPOS ENUMERADOS
-- ----------------------------------------------------------------------------
do $$ begin
  create type public.perfil_usuario as enum ('secretaria', 'professor', 'aluno');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.status_disciplina as enum ('ABERTA', 'ENCERRADA', 'ATIVA', 'CANCELADA');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.tipo_matricula as enum ('OBRIGATORIA', 'OPTATIVA');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.status_matricula as enum ('CONFIRMADA', 'CANCELADA');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.status_cobranca as enum ('NOTIFICADA', 'PENDENTE', 'PAGA', 'ESTORNADA');
exception when duplicate_object then null; end $$;

-- ----------------------------------------------------------------------------
-- 2. TABELAS PRINCIPAIS
-- ----------------------------------------------------------------------------

-- Perfis vinculados ao Supabase Auth (auth.users)
create table if not exists public.usuarios (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null,
  email text not null unique,
  registro_academico text unique,
  perfil public.perfil_usuario not null default 'aluno',
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

-- Cursos oferecidos pela universidade
create table if not exists public.cursos (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  nome text not null,
  creditos_totais integer not null check (creditos_totais > 0),
  criado_em timestamptz not null default now()
);

-- Currículos semestrais e controle do período de matrículas
create table if not exists public.curriculos (
  id uuid primary key default gen_random_uuid(),
  semestre text not null unique, -- ex: '2026/2'
  curso_id uuid references public.cursos(id) on delete set null,
  inicio_matriculas timestamptz not null,
  fim_matriculas timestamptz not null,
  periodo_aberto boolean not null default true,
  processado boolean not null default false,
  criado_em timestamptz not null default now(),
  constraint chk_datas_periodo check (fim_matriculas > inicio_matriculas)
);

-- Disciplinas pertencentes a um curso e ofertadas em um currículo
create table if not exists public.disciplinas (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  nome text not null,
  periodo integer not null default 1 check (periodo between 1 and 10),
  carga_horaria integer not null default 72 check (carga_horaria > 0),
  creditos integer not null check (creditos > 0),
  horario text not null default 'Seg/Qua 07:00–08:40',
  sala text not null default 'Prédio 43 · Sala 201',
  requisito text not null default '—',
  valor_mensalidade numeric(10, 2) not null default 320.00 check (valor_mensalidade >= 0),
  curso_id uuid not null references public.cursos(id) on delete cascade,
  curriculo_id uuid references public.curriculos(id) on delete set null,
  professor_id uuid references public.usuarios(id) on delete set null,
  min_alunos integer not null default 3 check (min_alunos >= 1),
  max_alunos integer not null default 60 check (max_alunos >= min_alunos),
  status public.status_disciplina not null default 'ABERTA',
  criado_em timestamptz not null default now()
);

-- Matrículas realizadas pelos alunos
create table if not exists public.matriculas (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null references public.usuarios(id) on delete cascade,
  disciplina_id uuid not null references public.disciplinas(id) on delete cascade,
  curriculo_id uuid not null references public.curriculos(id) on delete cascade,
  tipo public.tipo_matricula not null,
  status public.status_matricula not null default 'CONFIRMADA',
  status_secretaria text not null default 'PENDENTE' check (status_secretaria in ('PENDENTE', 'DEFERIDA', 'INDEFERIDA')),
  data_matricula timestamptz not null default now(),
  cancelada_em timestamptz,
  constraint uq_aluno_disciplina_curriculo unique (aluno_id, disciplina_id, curriculo_id)
);

-- Notificações enviadas ao Sistema de Cobranças
create table if not exists public.notificacoes_cobranca (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null references public.usuarios(id) on delete cascade,
  curriculo_id uuid not null references public.curriculos(id) on delete cascade,
  matricula_id uuid references public.matriculas(id) on delete set null,
  descricao text not null,
  valor_total numeric(10, 2) not null check (valor_total >= 0),
  status public.status_cobranca not null default 'NOTIFICADA',
  notificado_em timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 3. FUNÇÕES E TRIGGERS DE REGRAS DE NEGÓCIO
-- ----------------------------------------------------------------------------

-- Valida limites de matrícula (máx 4 obrigatórias, máx 2 optativas, máx 60 alunos, período aberto)
-- Extrai slots individuais (ex.: 'Seg/Qua 07:00–08:40' -> {'Seg 07:00–08:40', 'Qua 07:00–08:40'})
create or replace function public.extrair_slots_horario(p_horario text)
returns text[]
language plpgsql
immutable
as $$
declare
  v_trim text;
  v_espaco integer;
  v_dias text[];
  v_faixa text;
  v_res text[] := array[]::text[];
  v_dia text;
begin
  if p_horario is null or trim(p_horario) = '' or trim(p_horario) = 'A definir' then
    return v_res;
  end if;
  v_trim := trim(p_horario);
  v_espaco := position(' ' in v_trim);
  if v_espaco = 0 then
    return v_res;
  end if;
  v_dias := string_to_array(substring(v_trim from 1 for v_espaco - 1), '/');
  v_faixa := trim(substring(v_trim from v_espaco + 1));
  foreach v_dia in array v_dias loop
    v_res := array_append(v_res, trim(v_dia) || ' ' || v_faixa);
  end loop;
  return v_res;
end;
$$;

create or replace function public.validar_regras_matricula()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_aberto boolean;
  v_total_tipo integer;
  v_total_disciplina integer;
  v_max_alunos integer;
  v_status_disc public.status_disciplina;
begin
  if tg_op = 'UPDATE' and
     (old.aluno_id, old.disciplina_id, old.curriculo_id) is distinct from
     (new.aluno_id, new.disciplina_id, new.curriculo_id) then
    raise exception 'Não é permitido transferir uma matrícula existente.';
  end if;

  -- 1. Verifica se o período de matrículas está aberto e dentro da janela de datas
  select (periodo_aberto and not processado and clock_timestamp() between inicio_matriculas and fim_matriculas) into v_aberto
  from public.curriculos
  where id = new.curriculo_id for update;

  if coalesce(v_aberto, false) = false then
    raise exception 'Período de matrículas encerrado ou fora da janela de datas para este semestre.';
  end if;

  if new.status = 'CANCELADA' then
    if tg_op <> 'UPDATE' or old.status <> 'CONFIRMADA' then
      raise exception 'Matrícula ativa não encontrada.';
    end if;
    new.cancelada_em := clock_timestamp();
    return new;
  end if;

  if tg_op = 'UPDATE' and old.status = 'CONFIRMADA' then
    raise exception 'Aluno já matriculado nesta disciplina.';
  end if;

  if not exists (select 1 from public.usuarios where id = new.aluno_id and perfil = 'aluno' and ativo) then
    raise exception 'Aluno ativo não encontrado.';
  end if;

  new.data_matricula := clock_timestamp();
  new.cancelada_em := null;

  -- 2. Verifica status e limite máximo (60) da disciplina
  select max_alunos, status into v_max_alunos, v_status_disc
  from public.disciplinas
  where id = new.disciplina_id and curriculo_id = new.curriculo_id for update;

  if not found then
    raise exception 'Disciplina indisponível neste currículo.';
  end if;

  if v_status_disc <> 'ABERTA' then
    raise exception 'Inscrições encerradas ou disciplina cancelada.';
  end if;

  select count(*) into v_total_disciplina
  from public.matriculas
  where disciplina_id = new.disciplina_id
    and curriculo_id = new.curriculo_id
    and status = 'CONFIRMADA'
    and id <> coalesce(new.id, '00000000-0000-0000-0000-000000000000'::uuid);

  if v_total_disciplina >= v_max_alunos then
    raise exception 'Limite máximo de % alunos atingido nesta disciplina.', v_max_alunos;
  end if;

  -- 3. Verifica limite de 4 obrigatórias e 2 optativas por aluno no semestre
  select count(*) into v_total_tipo
  from public.matriculas
  where aluno_id = new.aluno_id
    and curriculo_id = new.curriculo_id
    and tipo = new.tipo
    and status = 'CONFIRMADA'
    and id <> coalesce(new.id, '00000000-0000-0000-0000-000000000000'::uuid);

  if new.tipo = 'OBRIGATORIA' and v_total_tipo >= 4 then
    raise exception 'O aluno pode se matricular em no máximo 4 disciplinas obrigatórias (1ª opção).';
  end if;

  if new.tipo = 'OPTATIVA' and v_total_tipo >= 2 then
    raise exception 'O aluno pode se matricular em no máximo 2 disciplinas optativas (alternativas).';
  end if;

  -- 4. Verifica choque de horário com disciplinas já confirmadas no semestre
  perform 1
  from public.disciplinas d_alvo
  join public.matriculas m_ex
    on m_ex.aluno_id = new.aluno_id
   and m_ex.curriculo_id = new.curriculo_id
   and m_ex.status = 'CONFIRMADA'
   and m_ex.disciplina_id <> new.disciplina_id
   and m_ex.id <> coalesce(new.id, '00000000-0000-0000-0000-000000000000'::uuid)
  join public.disciplinas d_ex on d_ex.id = m_ex.disciplina_id
  where d_alvo.id = new.disciplina_id
    and public.extrair_slots_horario(d_alvo.horario) && public.extrair_slots_horario(d_ex.horario);

  if found then
    raise exception 'Choque de horário detectado com outra disciplina já matriculada neste semestre.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_validar_matricula on public.matriculas;
create trigger trg_validar_matricula
  before insert or update on public.matriculas
  for each row execute function public.validar_regras_matricula();

-- Atualiza status da disciplina para ENCERRADA ao atingir 60 inscritos (ou reabre se cancelar)
create or replace function public.sincronizar_vagas_disciplina()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_disc_id uuid;
  v_curr_id uuid;
  v_inscritos integer;
  v_max integer;
  v_aberto boolean;
begin
  v_disc_id := coalesce(new.disciplina_id, old.disciplina_id);
  v_curr_id := coalesce(new.curriculo_id, old.curriculo_id);

  select periodo_aberto into v_aberto from public.curriculos where id = v_curr_id;
  if coalesce(v_aberto, false) = false then
    return null;
  end if;

  select max_alunos into v_max from public.disciplinas where id = v_disc_id;
  select count(*) into v_inscritos
  from public.matriculas
  where disciplina_id = v_disc_id
    and curriculo_id = v_curr_id
    and status = 'CONFIRMADA';

  if v_inscritos >= v_max then
    update public.disciplinas set status = 'ENCERRADA' where id = v_disc_id;
  else
    update public.disciplinas set status = 'ABERTA' where id = v_disc_id and status = 'ENCERRADA';
  end if;

  return null;
end;
$$;

drop trigger if exists trg_sincronizar_vagas on public.matriculas;
create trigger trg_sincronizar_vagas
  after insert or update or delete on public.matriculas
  for each row execute function public.sincronizar_vagas_disciplina();

-- Função RPC para encerrar o período de matrículas (ativa >= 3 alunos, cancela < 3 alunos)
create or replace function public.encerrar_periodo_matriculas(p_curriculo_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_ativas integer := 0;
  v_canceladas integer := 0;
begin
  if public.meu_perfil() is distinct from 'secretaria' then
    raise exception 'Acesso negado: apenas a Secretaria pode encerrar o período de matrículas.';
  end if;

  update public.curriculos
  set periodo_aberto = false, processado = true
  where id = p_curriculo_id;
  if not found then raise exception 'Currículo não encontrado.'; end if;

  -- Disciplinas com 3 ou mais inscritos confirmados tornam-se ATIVAS
  with contagem as (
    select d.id, count(m.id) filter (where m.status = 'CONFIRMADA') as total
    from public.disciplinas d
    left join public.matriculas m
      on m.disciplina_id = d.id and m.curriculo_id = p_curriculo_id
    where d.curriculo_id = p_curriculo_id
    group by d.id
  )
  update public.disciplinas d
  set status = case when c.total >= d.min_alunos then 'ATIVA'::public.status_disciplina
                    else 'CANCELADA'::public.status_disciplina end
  from contagem c
  where d.id = c.id;

  select count(*) filter (where status = 'ATIVA'),
         count(*) filter (where status = 'CANCELADA')
  into v_ativas, v_canceladas
  from public.disciplinas
  where curriculo_id = p_curriculo_id;

  return jsonb_build_object(
    'curriculo_id', p_curriculo_id,
    'ativas', v_ativas,
    'canceladas', v_canceladas
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------
alter table public.usuarios enable row level security;
alter table public.cursos enable row level security;
alter table public.curriculos enable row level security;
alter table public.disciplinas enable row level security;
alter table public.matriculas enable row level security;
alter table public.notificacoes_cobranca enable row level security;

-- Helper para consultar o perfil do usuário autenticado
create or replace function public.meu_perfil()
returns public.perfil_usuario
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select perfil from public.usuarios where id = auth.uid() and ativo;
$$;

-- Políticas de leitura e escrita
drop policy if exists "usuarios_leitura_autenticados" on public.usuarios;
create policy "usuarios_leitura_autenticados"
  on public.usuarios for select to authenticated using (
    id = auth.uid() or public.meu_perfil() = 'secretaria'
    or (perfil = 'professor' and ativo and public.meu_perfil() is not null)
    or (perfil = 'aluno' and public.meu_perfil() = 'professor' and exists (
      select 1 from public.matriculas m where m.aluno_id = usuarios.id and m.status = 'CONFIRMADA'
    ))
  );

drop policy if exists "usuarios_gestao_secretaria" on public.usuarios;
drop policy if exists "cursos_leitura_todos" on public.cursos;
create policy "cursos_leitura_todos"
  on public.cursos for select to authenticated using (true);

drop policy if exists "cursos_gestao_secretaria" on public.cursos;
create policy "cursos_gestao_secretaria"
  on public.cursos for all to authenticated
  using (public.meu_perfil() = 'secretaria')
  with check (public.meu_perfil() = 'secretaria');

drop policy if exists "curriculos_leitura_todos" on public.curriculos;
create policy "curriculos_leitura_todos"
  on public.curriculos for select to authenticated using (true);

drop policy if exists "curriculos_gestao_secretaria" on public.curriculos;
create policy "curriculos_gestao_secretaria"
  on public.curriculos for all to authenticated
  using (public.meu_perfil() = 'secretaria')
  with check (public.meu_perfil() = 'secretaria');

drop policy if exists "disciplinas_leitura_todos" on public.disciplinas;
create policy "disciplinas_leitura_todos"
  on public.disciplinas for select to authenticated using (true);

drop policy if exists "disciplinas_gestao_secretaria" on public.disciplinas;
create policy "disciplinas_gestao_secretaria"
  on public.disciplinas for all to authenticated
  using (public.meu_perfil() = 'secretaria')
  with check (public.meu_perfil() = 'secretaria');

drop policy if exists "matriculas_leitura_autorizada" on public.matriculas;
create policy "matriculas_leitura_autorizada"
  on public.matriculas for select to authenticated
  using (
    aluno_id = auth.uid()
    or public.meu_perfil() = 'secretaria'
    or (public.meu_perfil() = 'professor' and exists (
      select 1 from public.disciplinas d where d.id = disciplina_id and d.professor_id = auth.uid()
    ))
  );

drop policy if exists "matriculas_escrita_aluno_secretaria" on public.matriculas;
create policy "matriculas_escrita_aluno_secretaria"
  on public.matriculas for update to authenticated
  using ((aluno_id = auth.uid() and public.meu_perfil() = 'aluno') or public.meu_perfil() = 'secretaria')
  with check ((aluno_id = auth.uid() and public.meu_perfil() = 'aluno') or public.meu_perfil() = 'secretaria');

drop policy if exists "cobrancas_leitura_autorizada" on public.notificacoes_cobranca;
create policy "cobrancas_leitura_autorizada"
  on public.notificacoes_cobranca for select to authenticated
  using ((aluno_id = auth.uid() and public.meu_perfil() = 'aluno') or public.meu_perfil() = 'secretaria');

drop policy if exists "matriculas_insercao_aluno_secretaria" on public.matriculas;
create policy "matriculas_insercao_aluno_secretaria"
  on public.matriculas for insert to authenticated
  with check ((aluno_id = auth.uid() and public.meu_perfil() = 'aluno') or public.meu_perfil() = 'secretaria');

-- ----------------------------------------------------------------------------
-- 5. SINCRONIZAÇÃO AUTOMÁTICA AUTH.USERS -> PUBLIC.USUARIOS (COMPATÍVEL COM CONFIRM EMAIL)
-- ----------------------------------------------------------------------------
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  insert into public.usuarios (id, nome, email, registro_academico, perfil, ativo)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'nome', ''), split_part(new.email, '@', 1)),
    new.email,
    nullif(new.raw_user_meta_data->>'registro_academico', ''),
    'aluno',
    true
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();


-- Operações do portal executadas com privilégios mínimos e dados agregados.
drop policy if exists "cobrancas_escrita_aluno_secretaria" on public.notificacoes_cobranca;

create or replace function public.ocupacao_disciplinas()
returns table (disciplina_id uuid, total integer)
language sql stable security definer set search_path = pg_catalog, public
as $$
  select m.disciplina_id, count(*)::integer
  from public.matriculas m
  join public.disciplinas d on d.id = m.disciplina_id and d.curriculo_id = m.curriculo_id
  where m.status = 'CONFIRMADA' and public.meu_perfil() is not null
  group by m.disciplina_id;
$$;

create or replace function public.reabrir_periodo_matriculas(p_curriculo_id uuid)
returns void
language plpgsql security definer set search_path = pg_catalog, public
as $$
begin
  if public.meu_perfil() is distinct from 'secretaria' then
    raise exception 'Acesso negado.';
  end if;
  update public.curriculos
  set periodo_aberto = true, processado = false,
      fim_matriculas = case when fim_matriculas <= now() then now() + interval '14 days' else fim_matriculas end
  where id = p_curriculo_id;
  if not found then raise exception 'Currículo não encontrado.'; end if;

  update public.disciplinas d
  set status = case when (select count(*) from public.matriculas m
      where m.disciplina_id = d.id and m.curriculo_id = p_curriculo_id and m.status = 'CONFIRMADA') >= d.max_alunos
    then 'ENCERRADA'::public.status_disciplina else 'ABERTA'::public.status_disciplina end
  where d.curriculo_id = p_curriculo_id;
end;
$$;

create or replace function public.registrar_cobranca_matricula()
returns trigger
language plpgsql security definer set search_path = pg_catalog, public
as $$
declare
  v_valor numeric;
  v_status public.status_cobranca;
begin
  if new.status = 'CANCELADA' then
    v_status := 'ESTORNADA';
    select n.valor_total into v_valor from public.notificacoes_cobranca n
    where n.matricula_id = new.id and n.status = 'NOTIFICADA'
    order by n.notificado_em desc, n.id desc limit 1;
  else
    v_status := 'NOTIFICADA';
  end if;
  insert into public.notificacoes_cobranca
    (aluno_id, curriculo_id, matricula_id, descricao, valor_total, status)
  select new.aluno_id, new.curriculo_id, new.id,
         concat(case when v_status = 'ESTORNADA' then 'Estorno ' else 'Matrícula ' end,
                c.semestre, ' · ', d.codigo, ' ', d.nome),
         coalesce(v_valor, d.valor_mensalidade), v_status
  from public.disciplinas d join public.curriculos c on c.id = new.curriculo_id
  where d.id = new.disciplina_id;
  return new;
end;
$$;

drop trigger if exists trg_registrar_cobranca on public.matriculas;
create trigger trg_registrar_cobranca after insert or update of status on public.matriculas
for each row execute function public.registrar_cobranca_matricula();

create or replace function public.validar_agenda_docente()
returns trigger
language plpgsql security definer set search_path = pg_catalog, public
as $$
begin
  if new.min_alunos <> 3 or new.max_alunos <> 60 then
    raise exception 'Use mínimo de 3 e máximo de 60 alunos.';
  end if;
  new.horario := replace(btrim(new.horario), '-', '–');
  if new.horario !~ '^(Seg|Ter|Qua|Qui|Sex)(/(Seg|Ter|Qua|Qui|Sex))* (07:00–08:40|08:50–10:30|10:40–12:20)$' then
    raise exception 'Horário inválido. Use dias de Seg a Sex e um dos três blocos da manhã.';
  end if;
  if tg_op = 'UPDATE' then
    if new.curriculo_id is distinct from old.curriculo_id and exists (
      select 1 from public.matriculas m where m.disciplina_id = old.id
    ) then raise exception 'Disciplina com histórico não pode mudar de currículo.'; end if;
    if new.horario is distinct from old.horario and exists (
      select 1 from public.matriculas m
      join public.matriculas outra on outra.aluno_id = m.aluno_id and outra.curriculo_id = m.curriculo_id
      join public.disciplinas d on d.id = outra.disciplina_id
      where m.disciplina_id = old.id and m.status = 'CONFIRMADA' and outra.status = 'CONFIRMADA'
        and d.id <> old.id
        and public.extrair_slots_horario(d.horario) && public.extrair_slots_horario(new.horario)
    ) then raise exception 'Horário conflita com a grade de aluno matriculado.'; end if;
  end if;
  if new.professor_id is not null then
    perform 1 from public.usuarios where id = new.professor_id and perfil = 'professor' and ativo for update;
    if not found then raise exception 'Professor ativo não encontrado.'; end if;
    if exists (
      select 1 from public.disciplinas d
      where d.id <> new.id and d.professor_id = new.professor_id
        and d.curriculo_id is not distinct from new.curriculo_id
        and public.extrair_slots_horario(d.horario) && public.extrair_slots_horario(new.horario)
    ) then raise exception 'Choque de horário na agenda do professor.'; end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_validar_agenda_docente on public.disciplinas;
create trigger trg_validar_agenda_docente before insert or update of horario, professor_id, curriculo_id, min_alunos, max_alunos
on public.disciplinas for each row execute function public.validar_agenda_docente();

revoke execute on function public.encerrar_periodo_matriculas(uuid), public.reabrir_periodo_matriculas(uuid),
  public.ocupacao_disciplinas() from public, anon;
grant execute on function public.encerrar_periodo_matriculas(uuid), public.reabrir_periodo_matriculas(uuid),
  public.ocupacao_disciplinas() to authenticated;
revoke execute on function public.validar_regras_matricula(), public.sincronizar_vagas_disciplina(),
  public.registrar_cobranca_matricula(), public.validar_agenda_docente(), public.handle_new_auth_user()
  from public, anon, authenticated;
