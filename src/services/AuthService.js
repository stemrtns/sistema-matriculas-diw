import { DataStore } from './DataStore.js';
import { instanciarUsuario } from '../models/index.js';

export const AuthService = {
  async login(email, senha) {
    const emailLimpo = String(email || '').trim().toLowerCase();
    const senhaLimpa = String(senha || '');

    if (!emailLimpo || !senhaLimpa) {
      throw new Error('Informe e-mail e senha para entrar.');
    }

    if (DataStore.isRemote()) {
      const sb = DataStore.client();
      const { data, error } = await sb.auth.signInWithPassword({
        email: emailLimpo,
        password: senhaLimpa,
      });
      if (error) {
        throw new Error(error.message || 'Credenciais inválidas no Supabase Auth.');
      }

      const { data: perfilData, error: perfilErr } = await sb
        .from('usuarios')
        .select('*')
        .eq('id', data.user.id)
        .single();

      if (perfilErr || !perfilData) {
        throw new Error('Usuário autenticado, mas sem registro em public.usuarios.');
      }
      return instanciarUsuario(perfilData);
    }

    const state = DataStore.getDemoState();
    const found = state.usuarios.find(
      (u) => u.email.toLowerCase() === emailLimpo && u.ativo
    );
    if (!found || found.senhaDemo !== senhaLimpa) {
      throw new Error('E-mail ou senha incorretos.');
    }

    const sessao = {
      id: found.id,
      nome: found.nome,
      email: found.email,
      registro_academico: found.registro_academico,
      curso_id: found.curso_id || null,
      perfil: found.perfil,
      titulacao: found.titulacao,
      ativo: found.ativo,
    };
    DataStore.setDemoSession(sessao);
    return instanciarUsuario(sessao);
  },

  async cadastrarAluno({ nome, email, senha, registroAcademico, cursoId = 'c-es' }) {
    const nomeLimpo = String(nome || '').trim();
    const emailLimpo = String(email || '').trim().toLowerCase();
    const senhaLimpa = String(senha || '');

    if (!nomeLimpo || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailLimpo) || senhaLimpa.length < 6) {
      throw new Error('Informe nome completo, e-mail válido e senha com pelo menos 6 caracteres.');
    }

    const ra = String(registroAcademico || '').trim() || `2026${Math.floor(100000 + Math.random() * 900000)}`;

    if (DataStore.isRemote()) {
      const sb = DataStore.client();
      const { data: authData, error: authErr } = await sb.auth.signUp({
        email: emailLimpo,
        password: senhaLimpa,
        options: {
          data: { nome: nomeLimpo, registro_academico: ra, curso_id: cursoId || null, perfil: 'aluno' },
        },
      });
      if (authErr) throw new Error(authErr.message);
      if (!authData.session) {
        throw new Error('Conta criada! Confirme seu e-mail na caixa de entrada antes de entrar.');
      }
      const { data: perfilData } = await sb
        .from('usuarios')
        .select('*')
        .eq('id', authData.user.id)
        .single();
      return instanciarUsuario(perfilData || {
        id: authData.user.id,
        nome: nomeLimpo,
        email: emailLimpo,
        registro_academico: ra,
        curso_id: cursoId || null,
        perfil: 'aluno',
        ativo: true,
      });
    }

    const state = DataStore.getDemoState();
    if (state.usuarios.some((u) => u.email.toLowerCase() === emailLimpo)) {
      throw new Error('Já existe uma conta cadastrada com este e-mail.');
    }

    const novo = {
      id: DataStore.gerarId('u-alu'),
      nome: nomeLimpo,
      email: emailLimpo,
      senhaDemo: senhaLimpa,
      registro_academico: ra,
      curso_id: cursoId || 'c-es',
      perfil: 'aluno',
      ativo: true,
    };
    state.usuarios.push(novo);
    DataStore.saveDemoState(state);

    const sessao = {
      id: novo.id,
      nome: novo.nome,
      email: novo.email,
      registro_academico: novo.registro_academico,
      curso_id: novo.curso_id || null,
      perfil: novo.perfil,
      ativo: true,
    };
    DataStore.setDemoSession(sessao);
    return instanciarUsuario(sessao);
  },

  async logout() {
    if (DataStore.isRemote()) {
      const sb = DataStore.client();
      await sb.auth.signOut();
      return;
    }
    DataStore.setDemoSession(null);
  },

  async getSessaoAtual() {
    if (DataStore.isRemote()) {
      const sb = DataStore.client();
      const { data } = await sb.auth.getSession();
      if (!data?.session?.user) return null;

      const { data: perfilData } = await sb
        .from('usuarios')
        .select('*')
        .eq('id', data.session.user.id)
        .single();

      return perfilData?.ativo ? instanciarUsuario(perfilData) : null;
    }

    const sessao = DataStore.getDemoSession();
    return sessao ? instanciarUsuario(sessao) : null;
  },

  rotaPorPerfil(usuario) {
    if (!usuario) return 'index.html';
    if (usuario.perfil === 'secretaria') return 'secretaria.html';
    if (usuario.perfil === 'professor') return 'professor.html';
    return 'aluno.html';
  },

  async exigirPerfil(perfilEsperado) {
    const usuario = await this.getSessaoAtual();
    if (!usuario) {
      window.location.href = 'index.html';
      return null;
    }
    if (perfilEsperado && usuario.perfil !== perfilEsperado) {
      window.location.href = this.rotaPorPerfil(usuario);
      return null;
    }
    return usuario;
  },
};
