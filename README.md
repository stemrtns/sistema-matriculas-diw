
# 🏷️ Sistema de Matrículas Universitárias — PUC Minas 👨‍💻

> [!NOTE]
> Aplicação web para informatização do sistema de matrículas semestrais de uma universidade, integrando gestão curricular pela **Secretaria**, inscrição e cancelamento de disciplinas pelos **Alunos** (regra 4 obrigatórias + 2 optativas), consulta de turmas pelos **Professores** e notificação automática ao **Sistema de Cobranças**.

<table>
  <tr>
    <td width="800px">
      <div align="justify">
        Este projeto foi desenvolvido para o <b>Laboratório 03</b> da disciplina <b>Desenvolvimento de Interfaces Web (DIW)</b> do curso de <b>Engenharia de Software</b> da <b>PUC Minas</b>, sob orientação do <a href="https://github.com/joaopauloaramuni">Prof. Dr. João Paulo Carneiro Aramuni</a>. A aplicação utiliza <b>HTML5</b>, <b>CSS3</b>, <b>JavaScript (ES Modules)</b>, <b>Bootstrap 5</b> e <b>Supabase</b> (<i>PostgreSQL + Supabase Auth via <code>supabase-js</code></i>), documentando a relação entre os modelos <b>UML</b> (Casos de Uso e Diagrama de Classes — versões <code>v1</code> e <code>v2</code>) e o código-fonte modular.
      </div>
    </td>
    <td>
      <div align="center">
        <img src="assets/img/brasao-pucminas.png" alt="Brasão Oficial PUC Minas" width="120px"/>
      </div>
    </td>
  </tr>
</table>

---

## 🚧 Status do Projeto

![Versão](https://img.shields.io/badge/Versão-v1.0.0-003366?style=for-the-badge)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-ES6+-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Bootstrap](https://img.shields.io/badge/Bootstrap-5.3-7952B3?style=for-the-badge&logo=bootstrap&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL_%2B_Auth-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)
![Licença](https://img.shields.io/badge/Licença-MIT-003366?style=for-the-badge)

---

## 📚 Índice

- [Links Úteis](#-links-úteis)
- [Sobre o Projeto](#-sobre-o-projeto)
- [Histórias de Usuário](#-histórias-de-usuário)
- [Funcionalidades Principais](#-funcionalidades-principais)
- [Tecnologias Utilizadas](#-tecnologias-utilizadas)
- [Arquitetura](#-arquitetura)
  - [Diagramas UML (v1 e v2)](#diagramas-uml-v1-e-v2)
  - [Alinhamento Modelo–Código e Evolução](#alinhamento-modelocódigo-e-evolução)
- [Instalação e Execução](#-instalação-e-execução)
  - [Pré-requisitos](#pré-requisitos)
  - [Configuração do Supabase](#configuração-do-supabase)
  - [Inicialização do Banco de Dados (PostgreSQL / Supabase)](#inicialização-do-banco-de-dados-postgresql--supabase)
  - [Como Executar a Aplicação](#como-executar-a-aplicação)
- [Deploy](#-deploy)
- [Estrutura de Pastas](#-estrutura-de-pastas)
- [Demonstração](#-demonstração)
  - [Aplicação Web](#-aplicação-web)
  - [Saída dos Testes no Terminal](#-saída-dos-testes-no-terminal)
- [Testes](#-testes)
- [Documentações utilizadas](#-documentações-utilizadas)
- [Autores](#-autores)
- [Contribuição](#-contribuição)
- [Agradecimentos](#-agradecimentos)
- [Licença](#-licença)

---

## 🔗 Links Úteis

* 📖 **Modelagem UML (v1 — Análise Inicial):** [`docs/uml/v1/`](./docs/uml/v1/)
* 📖 **Modelagem UML (v2 — Versão Final Alinhada ao Código):** [`docs/uml/v2/`](./docs/uml/v2/)
* 🗄️ **Schema PostgreSQL & RLS (Supabase):** [`supabase/schema.sql`](./supabase/schema.sql) | [`supabase/seed.sql`](./supabase/seed.sql)
* 🧪 **Suíte de Testes das Regras de Negócio:** [`tests/regras-negocio.test.js`](./tests/regras-negocio.test.js)

---

## 📝 Sobre o Projeto

O **Sistema de Matrículas Universitárias** foi projetado para informatizar o fluxo completo de matrícula semestral de uma instituição de ensino superior, substituindo controles manuais por uma aplicação web responsiva e orientada a perfis de acesso.

- **Problema resolvido:** centraliza o cadastro de cursos, disciplinas, docentes e alunos, aplica automaticamente os limites de matrícula por aluno e por turma, controla o quórum mínimo de abertura de disciplinas e notifica o sistema financeiro.
- **Regras de negócio implementadas:**
  - **Secretaria:** gera o currículo semestral, controla o período de matrículas (datas e status) e mantém (criar, listar, editar e excluir) cursos (nome e créditos), disciplinas, professores e alunos.
  - **Aluno:** durante o período de matrículas, pode se inscrever em até **4 disciplinas como 1ª opção (obrigatórias)** e até **2 disciplinas alternativas (optativas)**, além de cancelar matrículas feitas anteriormente.
  - **Quórum e Lotação:** ao final do período, disciplinas com **pelo menos 3 alunos inscritos** tornam-se **ATIVAS**; as com menos de 3 são **CANCELADAS**. Cada disciplina aceita no máximo **60 alunos**, encerrando inscrições automaticamente ao atingir o limite.
  - **Sistema de Cobranças:** notificado automaticamente após cada inscrição (e estorno em caso de cancelamento) com o valor das disciplinas do semestre.
  - **Professor:** consulta suas disciplinas e a relação completa de alunos matriculados em cada turma.
  - **Autenticação:** todos os usuários possuem senha validada no login via **Supabase Auth**.

---

## 📋 Histórias de Usuário

### Autenticação e Controle de Acesso

- **HU01 — Autenticação de Usuários**
  - **Como** usuário do sistema (Secretaria, Professor ou Aluno),
  - **Quero** autenticar-me com e-mail institucional e senha,
  - **Para** acessar com segurança o painel correspondente ao meu perfil.
  - **Critérios de Aceitação:** validar credenciais via Supabase Auth (`signInWithPassword`), redirecionar conforme perfil (`secretaria`, `professor`, `aluno`) e impedir acesso não autenticado às páginas internas.

### Secretaria da Universidade

- **HU02 — Manutenção de Cursos**
  - **Como** integrante da Secretaria,
  - **Quero** cadastrar, editar, listar e excluir cursos informando código, nome e total de créditos,
  - **Para** estruturar a oferta acadêmica da universidade.

- **HU03 — Manutenção de Disciplinas**
  - **Como** integrante da Secretaria,
  - **Quero** cadastrar, editar, listar e excluir disciplinas vinculadas a curso, currículo e docente,
  - **Para** definir a oferta de turmas com regras de quórum (mín. 3, máx. 60) e valor de mensalidade.

- **HU04 — Manutenção de Professores e Alunos**
  - **Como** integrante da Secretaria,
  - **Quero** cadastrar, editar, filtrar e remover professores e alunos,
  - **Para** manter atualizada a base de usuários habilitados no sistema.

- **HU05 — Geração de Currículo e Encerramento do Período**
  - **Como** integrante da Secretaria,
  - **Quero** gerar o currículo do semestre, definir a janela de datas e encerrar o período de matrículas,
  - **Para** ativar automaticamente turmas com **>= 3 alunos** e cancelar turmas com **< 3 alunos**.

### Aluno

- **HU06 — Efetuar Matrícula (4 Obrigatórias + 2 Optativas)**
  - **Como** Aluno,
  - **Quero** me matricular em até 4 disciplinas obrigatórias (1ª opção) e até 2 optativas (alternativas) durante o período aberto,
  - **Para** montar minha grade do semestre respeitando o limite de 60 vagas por turma.

- **HU07 — Cancelar Matrícula**
  - **Como** Aluno,
  - **Quero** cancelar matrículas anteriores enquanto o período de matrículas estiver aberto,
  - **Para** ajustar minha grade e liberar a vaga imediatamente (reabrindo turmas lotadas).

- **HU08 — Notificação ao Sistema de Cobranças**
  - **Como** Aluno,
  - **Quero** que o Sistema de Cobranças seja notificado após minha inscrição e consultar meu extrato do semestre,
  - **Para** acompanhar o valor das disciplinas matriculadas.

### Professor

- **HU09 — Consulta de Alunos Matriculados por Disciplina**
  - **Como** Professor,
  - **Quero** visualizar minhas disciplinas e a lista de alunos matriculados em cada uma,
  - **Para** acompanhar o quórum mínimo (3 alunos), a ocupação (até 60) e planejar o semestre.

---

## ✨ Funcionalidades Principais

- 🔐 **Autenticação por Perfil (Supabase Auth):** login, autocadastro de aluno e logout com senha para Secretaria, Alunos e Professores, com proteção de rota por perfil.
- ⚙️ **CRUD Completo na Secretaria:** criação, listagem, edição e exclusão de cursos, disciplinas (com período, carga horária, horário, sala e pré-requisito), professores e alunos, geração de currículo semestral, semáforo de quórum e encerramento/reabertura do período.
- 🎓 **Matrícula Inteligente (Grade 4 + 2) + Grade Horária Semanal:** validação simultânea no front-end e em triggers PostgreSQL para limite de 4 obrigatórias, 2 optativas, janela de datas, máximo de 60 alunos e **detecção automática de Choque de Horário**.
- 🕒 **Horário Oficial do Turno Manhã (PUC Minas):** grade semanal de `Seg` a `Sex` estruturada em blocos de 2 aulas seguidas de 50 min com intervalo de 10 min (`07:00–08:40`, `08:50–10:30` e `10:40–12:20`).
- 🧾 **Comprovante Oficial de Matrícula:** emissão com número de protocolo e layout pronto para impressão (`window.print()`).
- 💳 **Notificação Automática de Cobranças:** geração de registros em `notificacoes_cobranca` a cada matrícula confirmada e estorno em cancelamentos.
- 👨‍🏫 **Portal Docente:** seletor horizontal de turmas atribuídas ao professor, busca por nome/RA, status de quórum, **exportação da lista de presença em CSV** e folha de chamada imprimível.
- 🌗 **Interface Responsiva com Tema Claro/Escuro:** construída sobre Bootstrap 5.3 (`data-bs-theme`) com identidade institucional PUC Minas e alternância de tema salva no navegador.

---

## 🛠 Tecnologias Utilizadas

### 💻 Front-end

* **Estrutura:** HTML5 semântico
* **Estilização:** CSS3 (Custom Properties, Grid/Flexbox, Tema Claro/Escuro) + **Bootstrap 5.3**
* **Linguagem:** JavaScript ES6+ (ES Modules nativos)

### 🖥️ Back-end / BaaS & Banco de Dados

* **Plataforma BaaS:** **Supabase** (acessado via `@supabase/supabase-js@2`)
* **Banco de Dados:** **PostgreSQL 15+** com Constraints, Triggers de regras de negócio, RPC (`encerrar_periodo_matriculas`) e **Row Level Security (RLS)**
* **Autenticação:** **Supabase Auth** (`signInWithPassword`, `signUp`, `signOut`, `getSession`)
* **Fallback de Avaliação Local:** adapter `DataStore` em `localStorage` quando as chaves Supabase não estão configuradas

---

## 🏗 Arquitetura

O sistema segue uma **arquitetura em camadas no front-end acoplada ao BaaS Supabase**:

1. **Camada de Apresentação (`*.html`, `assets/css/styles.css`, `src/ui/`):** páginas dedicadas por perfil (`index.html`, `aluno.html`, `secretaria.html`, `professor.html`) e controladores de eventos DOM.
2. **Camada de Domínio (`src/models/`):** classes ES6 (`Usuario`, `Secretaria`, `Aluno`, `Professor`, `Curso`, `Disciplina`, `Curriculo`, `Matricula`, `NotificacaoCobranca`) espelhando 1:1 o Diagrama de Classes UML v2.
3. **Camada de Serviços (`src/services/`):** orquestração de regras de negócio (`AuthService`, `SecretariaService`, `MatriculaService`, `CobrancaService`, `ProfessorService`) isoladas do armazenamento pelo padrão **Adapter** (`DataStore`).
4. **Camada de Persistência e Segurança (`supabase/schema.sql`):** integridade garantida também no servidor PostgreSQL via triggers (`validar_regras_matricula`, `sincronizar_vagas_disciplina`), função transacional `encerrar_periodo_matriculas` e políticas RLS.

### Diagramas UML (v1 e v2)

| Versão Final (`v2` — Alinhada ao Código) | Versão Inicial (`v1` — Análise) |
| :---: | :---: |
| **Diagrama de Casos de Uso (v2)** | **Diagrama de Casos de Uso (v1)** |
| <img src="docs/uml/v2/casos-de-uso.svg" alt="Diagrama de Casos de Uso v2" width="480px"> | <img src="docs/uml/v1/casos-de-uso-v1.svg" alt="Diagrama de Casos de Uso v1" width="480px"> |
| **Diagrama de Classes (v2)** | **Diagrama de Classes (v1)** |
| <img src="docs/uml/v2/diagrama-de-classes.svg" alt="Diagrama de Classes v2" width="480px"> | <img src="docs/uml/v1/diagrama-de-classes-v1.svg" alt="Diagrama de Classes v1" width="480px"> |

### Alinhamento Modelo–Código e Evolução

| Versão | Alterações Realizadas | Justificativa Técnica |
| :--- | :--- | :--- |
| **v1 (Análise Inicial)** | Entidades conceituais puras com atributo `senha` diretamente em `Usuario`. | Levantamento inicial a partir do enunciado do Product Owner. |
| **v2 (Final)** | Delegação de senha para **Supabase Auth**; inclusão de `NotificacaoCobranca`, janela de datas em `Curriculo`, constantes `minAlunos = 3` / `maxAlunos = 60` em `Disciplina` e camada de serviços (`src/services/`). | O UML descreve o domínio, com detalhes de RLS e transações centralizados no SQL. |

---

## 🔧 Instalação e Execução

### Pré-requisitos

* Navegador moderno (Chrome, Edge, Firefox ou Safari)
* **Servidor HTTP local** (extensão **Live Server** do VS Code ou **Python 3**) para carregar ES Modules (`type="module"`)
* **Node.js v18+** (opcional, para rodar a suíte de testes automatizados `npm test`)
* Conta gratuita no [Supabase](https://supabase.com/) (para persistência em nuvem)

### Configuração do Supabase

Abra o arquivo [`src/config/supabase-config.js`](./src/config/supabase-config.js) e informe a URL e a chave pública (*anon key*) do seu projeto obtidas em **Project Settings → API**:

| Campo | Descrição | Exemplo |
| :--- | :--- | :--- |
| `SUPABASE_CONFIG.url` | URL do projeto Supabase | `https://seu-projeto.supabase.co` |
| `SUPABASE_CONFIG.anonKey` | Chave pública `anon` do projeto | `eyJhbGciOiJIUzI1NiIsInR5cCI6...` |

> [!NOTE]
> Enquanto `url` e `anonKey` estiverem vazios, o sistema inicia automaticamente em modo de demonstração local (`localStorage`), permitindo testar todos os perfis e regras sem configuração prévia.

### Inicialização do Banco de Dados (PostgreSQL / Supabase)

1. Acesse o **SQL Editor** no painel do seu projeto Supabase.
2. Execute o script [`supabase/schema.sql`](./supabase/schema.sql) para criar tipos enumerados, tabelas, triggers (`validar_regras_matricula`, `sincronizar_vagas_disciplina`), função RPC (`encerrar_periodo_matriculas`) e políticas **RLS**.
3. Execute o script [`supabase/seed.sql`](./supabase/seed.sql) para popular cursos, currículo `2026/2` e disciplinas iniciais.
4. Crie a primeira conta da secretaria em **Authentication → Users**. O trigger cria o perfil como aluno. No SQL Editor, atribua `perfil = 'secretaria'` ao UUID da conta que você acabou de provisionar.
6. Entre como secretaria, cadastre as contas de teste e atribua docentes às disciplinas pelo painel. Os vinte registros do seed formam uma grade de demonstração. Confira horários, salas e pré-requisitos com a coordenação antes de qualquer uso institucional.
7. O registro interno de cobranças e estornos é atômico no PostgreSQL. O laboratório simula a notificação via tabela `notificacoes_cobranca`. Uma integração com faturamento externo dependeria de API e credenciais próprias.

### Como Executar a Aplicação

1. Clone o repositório e entre na pasta do projeto:

```bash
git clone <URL_DO_SEU_REPOSITÓRIO>
cd sistema-matriculas-diw
```

2. Suba um servidor HTTP local (ou use o **Live Server** no VS Code):

```bash
python3 -m http.server 5500
```

3. Acesse `http://localhost:5500` no navegador. Para avaliação rápida no modo local, utilize as credenciais abaixo (ou os atalhos da tela de login):

| Perfil | E-mail | Senha |
| :--- | :--- | :--- |
| **Aluno** | `stefania.martins@aluno.edu.br` | `aluno123` |
| **Secretaria** | `secretaria@universidade.edu.br` | `secretaria123` |
| **Professor** | `joao.aramuni@prof.edu.br` | `prof123` |

---

## 🚀 Deploy

Por utilizar HTML5, CSS3, ES Modules e `supabase-js` via CDN sem etapa de build obrigatória, o projeto pode ser publicado diretamente em **GitHub Pages**, **Vercel** ou **Netlify**:

1. Configure `SUPABASE_CONFIG.url` e `SUPABASE_CONFIG.anonKey` em `src/config/supabase-config.js`.
2. Publique o repositório no GitHub e ative **Settings → Pages → Deploy from branch (`main`)** (ou importe na Vercel/Netlify apontando para a raiz do projeto).
3. No painel do Supabase (**Authentication → URL Configuration**), adicione a URL publicada em **Site URL / Redirect URLs**.

---

## 📂 Estrutura de Pastas

```text
sistema-matriculas-diw/
├── .gitignore                        # Arquivos ignorados no versionamento
├── LICENSE                           # Licença MIT
├── package.json                      # Manifesto ES Module e script de testes (`npm test`)
├── README.md                         # Documentação completa do projeto
├── index.html                        # Tela de login institucional (Supabase Auth)
├── aluno.html                        # Portal do Aluno (grade 4+2, cancelamento e cobranças)
├── secretaria.html                   # Painel da Secretaria (CRUD completo e quórum 3–60)
├── professor.html                    # Portal Docente (turmas e alunos matriculados)
├── assets/
│   ├── css/styles.css                # Estilos customizados sobre Bootstrap 5
│   └── img/
│       ├── brasao-pucminas.png       # Brasão oficial PUC Minas
│       └── campus-pucminas.jpg       # Fotografia arquitetônica do campus
├── src/
│   ├── config/supabase-config.js     # Cliente supabase-js + cliente auxiliar sem persistência
│   ├── models/                       # Classes de domínio 1:1 com o Diagrama de Classes v2
│   │   ├── Usuario.js
│   │   ├── Aluno.js
│   │   ├── Professor.js
│   │   ├── Secretaria.js
│   │   ├── Curso.js
│   │   ├── Disciplina.js
│   │   ├── Curriculo.js
│   │   ├── Matricula.js
│   │   ├── NotificacaoCobranca.js
│   │   └── index.js
│   ├── services/                     # Camada de serviços e persistência
│   │   ├── DataStore.js
│   │   ├── AuthService.js
│   │   ├── SecretariaService.js
│   │   ├── MatriculaService.js
│   │   ├── CobrancaService.js
│   │   └── ProfessorService.js
│   └── ui/                           # Controladores de interface e tema Claro/Escuro
│       ├── theme.js
│       ├── login-page.js
│       ├── aluno-page.js
│       ├── secretaria-page.js
│       └── professor-page.js
├── supabase/
│   ├── schema.sql                    # Tabelas, triggers de regras, RPC e políticas RLS
│   └── seed.sql                      # Dados iniciais (cursos, currículo 2026/2, disciplinas)
├── docs/
│   ├── screenshots/                  # Capturas das 4 telas principais
│   └── uml/
│       ├── v1/                       # Diagramas iniciais (PlantUML, SVG e PNG)
│       └── v2/                       # Diagramas finais alinhados ao código (PlantUML, SVG e PNG)
└── tests/
    └── regras-negocio.test.js        # Suíte automatizada com 10 blocos de validação
```

---

## 🎥 Demonstração

### 🌐 Aplicação Web

| Tela de Login (Supabase Auth) | Portal do Aluno (Grade 4 + 2 e Cobranças) |
| :---: | :---: |
| <img src="docs/screenshots/01-login.png" alt="Tela de Login PUC Minas" width="480px"> | <img src="docs/screenshots/02-aluno.png" alt="Portal do Aluno" width="480px"> |
| **Painel da Secretaria (CRUD & Quórum)** | **Portal do Professor (Alunos por Turma)** |
| <img src="docs/screenshots/03-secretaria.png" alt="Painel da Secretaria" width="480px"> | <img src="docs/screenshots/04-professor.png" alt="Portal do Professor" width="480px"> |

### 💻 Saída dos Testes no Terminal

```bash
npm test
```

Ao concluir, o terminal informa que as regras de negócio locais passaram.

---

## 🧪 Testes

A suíte automatizada em [`tests/regras-negocio.test.js`](./tests/regras-negocio.test.js) executa com Node.js nativo (sem dependências externas) validando:

1. Autenticação válida e rejeição de senha incorreta.
2. Limite máximo de **4 disciplinas obrigatórias** e **2 optativas**.
3. Notificação automática ao **Sistema de Cobranças** na inscrição e estorno no cancelamento.
4. Cancelamento de matrícula dentro do período aberto.
5. Consulta de alunos matriculados no **Portal do Professor**.
6. CRUD completo na **Secretaria** (Cursos, Disciplinas e Usuários).
7. Lotação no **60º aluno** (`ENCERRADA`), bloqueio do 61º e reabertura ao cancelar.
8. Validação da **janela de datas** (`inicioMatriculas` e `fimMatriculas`).
9. Processamento de quórum ao encerrar período (**>= 3 ATIVA** / **< 3 CANCELADA**).
10. Bloqueio de novas matrículas com o período encerrado.

```bash
npm test
```

---

### Testes de integração SQL


## 🔗 Documentações utilizadas

* 📖 **Interface (Front-end):** [Documentação Oficial do **Bootstrap 5**](https://getbootstrap.com/docs/5.3/getting-started/introduction/)
* 📖 **Banco de Dados e Plataforma (BaaS):** [Documentação Oficial do **Supabase**](https://supabase.com/docs)
* 📖 **Biblioteca JavaScript:** [Instalação e Uso do **supabase-js**](https://supabase.com/docs/reference/javascript/installing)
* 📖 **Autenticação:** [Guia Oficial do **Supabase Auth**](https://supabase.com/docs/guides/auth)
* 📖 **Identidade Institucional:** [Brasão Oficial da **PUC Minas**](https://www.pucminas.br/institucional/Paginas/brasao.aspx)
* 📖 **Matriz Curricular Oficial:** [Grade de **Engenharia de Software — PUC Minas Coração Eucarístico**](https://www.pucminas.br/campus/coracao-eucaristico/ensino/graduacao/Paginas/Engenharia-de-Software.aspx)

---

## 👥 Autores

| 👤 Nome | :octocat: GitHub |
|---------|------------------|
| **Stefânia Alves Martins** | [@stemrtns](https://github.com/stemrtns) |

---

## 🤝 Contribuição

1. Faça um `fork` do projeto.
2. Crie uma branch para sua feature (`git checkout -b feature/minha-feature`).
3. Commit suas mudanças (`git commit -m 'feat: adiciona nova funcionalidade'`) seguindo [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/).
4. Faça o `push` para a branch (`git push origin feature/minha-feature`).
5. Abra um **Pull Request (PR)**.

---

## 🙏 Agradecimentos

* [**Engenharia de Software PUC Minas**](https://www.instagram.com/engsoftwarepucminas/) — pela estrutura acadêmica e incentivo às boas práticas de engenharia de software.
* [**Prof. Dr. João Paulo Carneiro Aramuni**](https://github.com/joaopauloaramuni) — pela orientação na disciplina de **Desenvolvimento de Interfaces Web (DIW)** e disponibilização do template de documentação.

---

## 📄 Licença

Este projeto é distribuído sob a **[Licença MIT](./LICENSE)**.
