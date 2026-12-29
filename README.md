# Gestão de Fretado

## Cabeçalho

| Campo | Informação |
| --- | --- |
| Projeto | Gestão de Fretado |
| Descrição | Aplicação full-stack para gestão de transporte fretado de colaboradores |
| Tecnologias | React, Vite, FastAPI, SQLAlchemy e SQLite |
| Resumo documental | Visão funcional e técnica, instalação local, configuração, limitações e documentação complementar |
| Revisão | 2026-12-26 |

## Parte A — Visão geral do produto

### A.1 Cabeçalho e tecnologias

| Camada | Tecnologias verificadas |
| --- | --- |
| Frontend | React 18, React Router 7, Vite 6, Tailwind CSS 3, Leaflet |
| Backend | Python 3.11+, FastAPI, Uvicorn, Pydantic |
| Persistência | SQLAlchemy; SQLite por padrão |
| Planilhas | openpyxl e CSV |
| CI | GitHub Actions: compilação/importação do backend e build do frontend |

O driver `psycopg` e a normalização de URLs PostgreSQL existem no código, mas não há ambiente PostgreSQL hospedado configurado ou validado neste repositório.

### A.2 Resumo executivo

O sistema reúne cadastros de colaboradores, itinerários e solicitações operacionais em uma aplicação web. O painel apresenta indicadores; a central de operações aponta para áreas funcionais; a API mantém os dados em uma base relacional. O planejamento logístico utiliza dados de referência e estimativas que não substituem cálculo viário real.

Não há métricas formais de resultado, pesquisa com usuários ou implantação de produção documentadas.

> **Aviso:** use dados sintéticos em ambientes de desenvolvimento. Os servidores escutam em todas as interfaces de rede e não devem ser expostos publicamente.

### A.3 Preview do sistema

![Tela de planejamento logístico com pontos de referência](docs/assets/route-planning.png)

O mapa usa coordenadas de referência e tiles do OpenStreetMap. O painel indica que o destino operacional final não está configurado e que o cálculo viário real está indisponível.

### A.4 Características principais

- Painel de indicadores com volume e status de solicitações e adesão ao fretado.
- Central de operações e páginas de colaboradores, planejamento, trocas e cancelamentos.
- API para solicitações de inclusão e exclusão; não há telas frontend dedicadas para essas duas categorias.
- Relatórios, histórico/auditoria e importação/exportação CSV/XLSX.
- Backup e restauração de arquivo disponíveis quando o banco ativo é SQLite.

## Parte B — Documentação funcional

### 1. Identificação do projeto

- **Nome:** Gestão de Fretado.
- **Tipo:** aplicação de gestão operacional.
- **Estado:** desenvolvimento; implantação pública não configurada.
- **Responsável:** não identificado no repositório.

### 2. Visão geral

A aplicação tem uma SPA React, uma API FastAPI e uma base SQLAlchemy. Operadores podem consultar colaboradores e manter solicitações; o painel de indicadores agrega dados de uso e status. As páginas e permissões disponíveis dependem do perfil armazenado para o usuário.

### 3. Problema que o sistema resolve

O projeto busca reunir registros operacionais de transporte fretado e suas solicitações em uma aplicação única, em vez de depender exclusivamente de controles dispersos. Essa motivação consta na descrição do projeto; não há levantamento de usuários ou medição de impacto registrado.

### 4. Escopo e público-alvo

- **Em escopo:** cadastros, solicitações, indicadores, relatórios, auditoria, planilhas e planejamento de rotas por estimativa.
- **Público-alvo:** administração, operação, gestores e colaboradores, conforme os perfis declarados no código.
- **Fora de escopo:** dados reais de pessoas em desenvolvimento, otimização viária real, integração com RH/folha e operação pública de produção.

### 5. Módulos e funcionalidades

| Módulo | Situação observada |
| --- | --- |
| Painel de indicadores e central de operações | Implementados |
| Colaboradores, turnos, linhas e departamentos | Implementados |
| Trocas de endereço e turno | Telas frontend e endpoints implementados |
| Inclusões | Endpoint e modelo implementados; rota frontend redireciona para colaboradores |
| Exclusões | Endpoint e modelo implementados; rota frontend redireciona para a tela combinada de cancelamentos |
| Relatórios e auditoria | Implementados |
| Importação/exportação de planilhas | Implementadas para CSV/XLSX |
| Planejamento logístico | Estimativa de rotas com dados e coordenadas de referência |
| Implantação pública | Não identificada no repositório |

### 6. Tipos de solicitações ou operações

- Troca de endereço e dados de embarque.
- Troca de turno.
- Inclusão e exclusão do fretado.
- Cancelamento voluntário do fretado e registro de desligamento.
- Mudanças de status das solicitações.

Os recursos de inclusão e exclusão existem na API; suas rotas frontend redirecionam, respectivamente, para `/colaboradores` e `/cancelamentos`.

### 7. Fluxos operacionais

1. O usuário autentica-se pela tela de login.
2. O frontend envia solicitações HTTP para a API, incluindo o token bearer.
3. O operador cadastra ou consulta um registro e pode alterar seu status.
4. O processamento de determinadas solicitações atualiza o colaborador relacionado.
5. O painel de indicadores e os relatórios consultam os dados persistidos.
6. Importação/exportação de planilhas e backup/restauração ficam nas funções administrativas.

Não foi identificado fluxo de aprovação em múltiplas etapas.

### 8. Regras de negócio

- Os status de evento definidos no código são `pendente`, `processado` e `cancelado`.
- Processar uma troca de endereço pode atualizar endereço, embarque, horário, linha ou turno do colaborador relacionado.
- Processar uma troca de turno pode atualizar o turno e dados de itinerário associados.
- Processar inclusão/exclusão pode alterar a flag de uso do fretado do colaborador relacionado.
- Um colaborador tem no máximo um itinerário, reforçado por restrição de unicidade.
- O seed é destinado a uma base nova e recusa sobrescrever um arquivo SQLite existente.

As regras detalhadas estão implementadas em `backend/app/routes.py`, `backend/app/models.py` e `backend/seed_database.py`.

### 9. Aprovações e responsabilidades, quando aplicável

O administrador ou operador altera o status pelas ações disponíveis na tela, de acordo com o perfil autorizado. Não foi identificado um mecanismo separado de aprovação, delegação ou dupla validação. Responsáveis de negócio não estão definidos no repositório.

### 10. Status e ciclo de vida

Solicitações usam os estados `pendente`, `processado` e `cancelado`. As telas de trocas filtram pendentes e cancelados; registros processados são direcionados para relatórios/histórico. Não há SLA ou política de expiração documentada.

### 11. Perfis e permissões

O modelo declara os perfis `admin`, `gestor`, `operacao`, `administrativo`, `usuario` e `colaborador`. Operação e administração acessam as rotas operacionais; gestores também podem consultar indicadores e relatórios. Administração de usuários e dados permanece restrita a administradores. As rotas de chamados de colaborador estão desativadas até existir associação segura entre conta e cadastro.

### 12. Notificações e comunicações

Não foram identificados envios de e-mail, SMS ou notificações push. A comunicação ocorre por mensagens da interface e mudanças de status. O painel atualiza periodicamente; páginas operacionais também usam polling.

### 13. Consultas e relatórios

- Painel de indicadores com volume por tipo/status.
- Fila de pendências.
- Relatórios operacionais e histórico/auditoria.
- Consultas filtráveis de colaboradores e solicitações.
- Exportação CSV/XLSX no formato da planilha original.

### 14. Situação atual do projeto

O repositório está organizado para operação local. A CI valida sintaxe, testes unitários e o build do frontend. Não há deploy, testes E2E ou suíte completa automatizada para todas as regras de negócio.

## Parte C — Documentação técnica

### 15. Arquitetura geral

```mermaid
flowchart LR
    User[Usuário] --> Browser[SPA React]
    Browser -->|/api em desenvolvimento| Vite[Vite]
    Vite -->|proxy HTTP :8073| API[FastAPI]
    API --> Auth[Autenticação]
    API --> Domain[Rotas de domínio]
    API --> Data[Planilhas e backup]
    Auth --> ORM[SQLAlchemy]
    Domain --> ORM
    Data --> ORM
    ORM --> DB[(SQLite padrão)]
    Browser -->|tiles do mapa| OSM[OpenStreetMap]
    Browser -->|mapas de localização| Google[Google Maps]
```

O Vite encaminha `/api` para o backend em desenvolvimento. OpenStreetMap e Google Maps são acessados pelo navegador, não pelo backend como serviços de geocodificação/roteamento.

### 16. Stack tecnológica

| Componente | Implementação |
| --- | --- |
| Interface | React 18, React Router, Vite, Tailwind CSS e Leaflet |
| API | Python, FastAPI, Uvicorn e Pydantic |
| Persistência | SQLAlchemy e SQLite |
| Driver opcional | `psycopg`; PostgreSQL não configurado/validado como ambiente |
| Planilhas | openpyxl |
| CI | GitHub Actions, Python 3.11 e Node.js 20 |

As versões declaradas estão em `frontend/package.json` e `backend/requirements.txt`.

### 17. Estrutura de diretórios e arquivos

| Caminho | Responsabilidade |
| --- | --- |
| `frontend/src/pages/` | Painel de indicadores e páginas operacionais |
| `frontend/src/components/` | Layout, formulários, tabelas e mapas compartilhados |
| `frontend/src/api.js` | Cliente HTTP e funções de chamada da API |
| `backend/app/main.py` | Inicialização FastAPI, CORS e registro de routers |
| `backend/app/routes.py` | Rotas de domínio e relatórios |
| `backend/app/auth.py` | Login, tokens e senhas |
| `backend/app/data_management.py` | Importação, exportação e backup/restauração |
| `backend/app/models.py`, `schemas.py` | Modelos SQLAlchemy e contratos Pydantic |
| `backend/app/database.py` | Engine e sessões do banco |
| `backend/seed_database.py` | Criação de dados sintéticos de desenvolvimento |
| `docs/` | Documentação complementar |
| `.github/workflows/ci.yml` | Verificações da CI |

### 18. Frontend

O frontend é uma SPA React com roteamento em `frontend/src/App.jsx`. `Layout.jsx` apresenta navegação por perfil; `AuthContext.jsx` lê o usuário armazenado; `api.js` inclui o bearer token nas chamadas. Em uma resposta `401`, o cliente remove os dados de autenticação e retorna ao login.

`/inclusoes` redireciona para `/colaboradores`; `/exclusoes` e `/desligados` redirecionam para `/cancelamentos`.

### 19. Backend

`backend/app/main.py` configura a aplicação, CORS e rotas. `auth.py` cuida de autenticação; `routes.py` concentra domínio e relatórios; `data_management.py` oferece operações de planilha e banco. `models.py`, `schemas.py` e `database.py` definem persistência, validação e sessões.

### 20. Rotas e endpoints

A API usa o prefixo `/api`. Exemplos representativos:

| Área | Endpoints |
| --- | --- |
| Autenticação | `POST /api/auth/login`, `GET /api/auth/me` |
| Indicadores | `GET /api/dashboard/stats`, `GET /api/dashboard/pendencias` |
| Colaboradores | `/api/colaboradores` |
| Solicitações | `/api/trocas-endereco`, `/api/trocas-turno`, `/api/inclusoes`, `/api/exclusoes` |
| Cancelamentos | `/api/cancelamentos-fretado` |
| Dados | `/api/data/import/*`, `/api/data/export/*`, `/api/data/database/*` |

Rotas operacionais exigem perfil autorizado; rotas de gestão de dados exigem administrador. O contrato OpenAPI pode ser consultado em `/docs` com a API em execução; a [referência da API](docs/api/API_REFERENCE.md) resume os grupos e as permissões.

### 21. Banco de dados

O padrão é `backend/transport.db`, um arquivo SQLite. Entidades principais incluem `users`, `colaboradores`, `itinerarios`, `linhas`, `turnos`, `departamentos`, `centros_custo`, `trocas_endereco`, `trocas_turno`, `inclusoes`, `exclusoes`, `desligados`, `cancelamentos_fretado` e `audit_log`.

O seed cria 541 colaboradores sintéticos, seis linhas operacionais de referência e dados de apoio, apenas para ambientes de desenvolvimento; ele recusa execução com `APP_ENV=production`, arquivo SQLite existente e tabelas que já contenham dados. Backups de arquivo são suportados somente para SQLite; o diretório de saída é `backups/` na raiz do repositório. Consulte o [modelo de dados](docs/database/DATABASE_SCHEMA.md) para entidades, relações e migrações.

### 22. Segurança

- O projeto está configurado para operação local; não há configuração de produção/HTTPS.
- Senhas são armazenadas como hashes PBKDF2-HMAC-SHA256 com salt.
- Tokens têm assinatura HMAC-SHA256 e chave aleatória em memória do processo.
- A chave muda ao reiniciar a API; tokens existentes deixam de funcionar.
- Os servidores de desenvolvimento escutam em `0.0.0.0`.
- Visualizações de mapas podem enviar coordenadas/endereço a provedores externos.
- O log de requisições guarda somente metadados operacionais; não registra corpos, query strings, cabeçalhos, IPs ou valores de formulário.
- O `audit_log` do banco mantém snapshots antes/depois e pode conter dados pessoais; restrinja o acesso e use somente dados sintéticos.
- Nunca use dados reais nem versione `.env`.

Veja [docs/security/SECURITY.md](docs/security/SECURITY.md).

### 23. Autenticação e autorização

`POST /api/auth/login` verifica o usuário e a senha; o frontend guarda o token bearer em `localStorage` e valida a sessão na API ao iniciar. A API valida assinatura, validade, usuário ativo e permissões. Administração de usuários e rotas de dados exigem administrador; as rotas operacionais e de relatórios têm permissões por perfil.

### 24. Variáveis de ambiente

O loader lê `.env` na raiz e depois `backend/.env`, sem sobrescrever variáveis já existentes no processo.

| Variável | Uso |
| --- | --- |
| `DATABASE_URL` | URL SQLAlchemy; SQLite é o padrão |
| `AUTO_CREATE_SCHEMA` | Criação de schema/migrações; padrão habilitado para SQLite |
| `CORS_ALLOWED_ORIGINS` | Lista de origens permitidas separadas por vírgula |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | Cria/sincroniza o administrador quando ambos estão definidos |
| `AUTH_TOKEN_SECRET` | Chave privada de assinatura dos tokens; mínimo de 32 bytes e obrigatória com `APP_ENV=production` |
| `PORT` | Porta da API; padrão `8073` |
| `VITE_API_BASE_URL` | URL base de API no frontend; padrão `/api` |
| `APP_ENV` | Com o valor `production`, exige chave estável de token e validações adicionais do seed |

Em desenvolvimento local sem `AUTH_TOKEN_SECRET`, uma chave efêmera é criada e sessões expiram após reiniciar a API. Em produção, configure a chave via gerenciador de segredos e mantenha o mesmo valor entre processos.

### 25. Dependências e ferramentas

- Backend: `backend/requirements.txt`.
- Frontend: `frontend/package.json` e `frontend/package-lock.json`.
- Python 3.11 (CI) e Node.js 20 (CI).
- GitHub Actions para checks de importação/sintaxe e build.
- Os testes automatizados usam `unittest` da biblioteca padrão; não há lint, type-check ou testes de domínio/E2E configurados.

### 26. Integrações

- Vite faz proxy de `/api` para a API durante desenvolvimento.
- Leaflet usa tiles do OpenStreetMap.
- Telas de localização abrem ou incorporam Google Maps com uma consulta de localização selecionada.
- Nenhum serviço backend de geocodificação, trânsito ou roteamento real foi identificado.
- O CSV/XLSX é processado localmente pela API; `openpyxl` atende XLSX.

### 27. Logs e monitoramento

O backend grava uma linha JSON por requisição HTTP em `logs/application.jsonl`, incluindo ID de correlação, método, rota, status e duração; também registra início e encerramento da aplicação. A resposta inclui `X-Request-ID`. Corpos, query strings, cabeçalhos, IPs e parâmetros de rota não são gravados. A rotação mantém até 10 arquivos de 10 MiB (arquivo atual mais nove backups). Eventos do Uvicorn continuam no terminal; erros do frontend ficam no console do navegador. Não há métricas ou tracing. `GET /` retorna uma mensagem da API, mas não verifica a disponibilidade do banco. Navegação frontend que não chama a API não é registrada.

### 28. Testes e qualidade

O workflow `.github/workflows/ci.yml` executa `python -m compileall app`, `python -m unittest discover -s tests`, importa `app.main:app`, roda `npm ci` e `npm run build`. Os testes unitários cobrem configuração de autenticação e middleware de logs. Não há testes de domínio abrangentes, cobertura, lint, type-check ou testes de navegador configurados. Os scripts de diagnóstico avulsos não fazem parte da CI. Veja [CI/CD](docs/devops/CI_CD.md) e a [estratégia de testes](docs/testing/TESTING_STRATEGY.md).

### 29. Engenharia e decisões técnicas

Há uma SPA, uma aplicação FastAPI com routers por área e persistência SQLAlchemy. SQLite, token em memória e proxy local são escolhas observadas no código; não há ADR registrado aprovando essas decisões. Pontos de atenção: alinhamento de permissões, persistência de sessão, teste automatizado e implantação.

## Parte D — Instalação, operação e manutenção

### 30. Pré-requisitos

- Python 3.11 ou superior.
- Node.js 20 ou superior.
- PowerShell para os comandos abaixo.
- Rede confiável; os servidores de desenvolvimento vinculam `0.0.0.0`.

### 31. Instalação

Na raiz do repositório:

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r backend\requirements.txt
if (-not (Test-Path .\.env)) {
    Copy-Item .env.example .env
}
```

Em um banco novo, após configurar credenciais locais:

```powershell
if (-not (Test-Path .\backend\transport.db)) {
    python .\backend\seed_database.py
}
```

O seed exige `ADMIN_PASSWORD` configurada no `.env`; não há senha padrão embutida. Ele não sobrescreve base existente. Não remova o banco atual para executar novamente.

### 32. Configuração inicial

Edite o `.env` local para definir `ADMIN_USERNAME` e `ADMIN_PASSWORD`. Não compartilhe nem versione esse arquivo. Defina `DATABASE_URL` apenas se for intencional usar outra base. Antes de iniciar com `AUTO_CREATE_SCHEMA=true`, considere que as migrações SQLite alteram o schema e removem itinerários duplicados.

### 33. Primeiro acesso

Configure `ADMIN_USERNAME` e `ADMIN_PASSWORD` antes de iniciar a API. Quando ambos estão definidos, a API cria ou sincroniza a conta administradora no startup. Entre com essas credenciais locais; este README não publica valores.

### 34. Execução e utilização

Terminal 1, a partir da raiz:

```powershell
python .\backend\run.py
```

Terminal 2:

```powershell
Set-Location frontend
npm ci
npm run dev
```

Acesse `http://localhost:5173`; API em `http://localhost:8073`; OpenAPI em `http://localhost:8073/docs`.

### 35. Comandos operacionais

Execute cada grupo no diretório indicado; use terminais separados para manter os servidores em execução.

No diretório `frontend/`:

```powershell
npm ci
npm run dev
npm run build
```

Na raiz do repositório, com o ambiente virtual ativado:

```powershell
python .\backend\run.py
```

Para os checks, também na raiz:

```powershell
Set-Location .\backend
python -m compileall app
python -c "from app.main import app; print('ok')"
```

Para parar cada servidor, use `Ctrl+C` no terminal correspondente. Reinicie a API após editar as variáveis administrativas.

### 36. Guia de utilização

1. Autentique-se.
2. Use o painel de indicadores para acompanhar solicitações e a central de operações para acessar módulos.
3. Use as telas de troca de endereço/turno para registrar e acompanhar solicitações.
4. Use `/cancelamentos` para exclusões, desligamentos e cancelamentos.
5. Use `/colaboradores` para cadastros e consulte `/docs` para recursos API, inclusive inclusão.
6. Não processe solicitações vinculadas a colaboradores reais; a ação pode alterar seus dados de rota/status.
7. Faça backup antes de importar planilhas ou restaurar banco.

### 37. Infraestrutura e implantação

A topologia configurada é local: Vite em `0.0.0.0:5173`, API em `0.0.0.0:8073` (porta `PORT` configurável) e SQLite em arquivo. Há CI para validação, mas não há configuração Docker, workflow de deploy ou alvo de cloud configurado. PostgreSQL aparece no driver/código de conexão, mas não foi validado como implantação; veja [CI/CD](docs/devops/CI_CD.md).

### 38. Manutenção e sustentação

- Faça backup SQLite pela tela **Configurações** antes de operações que substituam ou migrem dados.
- Backups manuais são gravados em `backups/`; retenção automática não está implementada.
- Os eventos HTTP ficam em `logs/application.jsonl`; rotação limitada a 10 arquivos de 10 MiB. O diretório é ignorado pelo Git e deve permanecer protegido localmente.
- Restauração cria cópia anterior antes de substituir o banco.
- Mantenha dependências alinhadas aos manifests e confira CI após mudanças.
- Migrações automáticas rodam para SQLite quando `AUTO_CREATE_SCHEMA` está habilitado.

### 39. Troubleshooting

| Sintoma | Causa provável | Ação |
| --- | --- | --- |
| `401` após reiniciar API | Chave de token em memória foi regenerada | Faça login novamente |
| Requisição falhou | Consulte o evento correspondente em `logs/application.jsonl` pelo `X-Request-ID` | O log não inclui corpo nem query string; reproduza com dados sintéticos |
| Frontend não acessa API | Backend parado, porta indisponível ou CORS | Verifique terminal/porta e `CORS_ALLOWED_ORIGINS` |
| Seed recusa iniciar | Banco SQLite já existe | Preserve-o; não apague para reseed |
| Painel sem indicadores | Base ativa sem solicitações ou URL de banco diferente | Confira `DATABASE_URL` e a base selecionada |
| Backup não disponível | Engine não é SQLite | Use backup do provedor do banco |
| Dados de itinerário mudam ao iniciar | Migração SQLite remove duplicatas | Pare alterações, verifique backup e `AUTO_CREATE_SCHEMA` |

### 40. FAQ

**O mapa calcula rotas reais?** Não. Usa pontos gerados e estimativas; não consulta tráfego nem navegação viária.

**Posso usar dados reais de colaboradores?** Use apenas em um ambiente autorizado e configurado com controles de privacidade; o banco de desenvolvimento não deve receber dados pessoais reais.

**Por que preciso entrar novamente após reiniciar a API?** A chave que assina tokens é gerada em memória a cada processo.

**Há tela dedicada para inclusões?** Não identificada; `/inclusoes` redireciona para `/colaboradores`.

**Existe implantação pública?** Não documentada ou configurada no repositório.

## Parte E — Governança e referências

### 41. Pendências e melhorias futuras

As seguintes melhorias são propostas, não funcionalidades implementadas:

- Alinhar permissões frontend e backend por perfil.
- Criar telas dedicadas para inclusão e, se necessário, para exclusão.
- Adicionar testes unitários, integração e navegador.
- Definir autenticação/sessões apropriadas antes de qualquer exposição pública.
- Definir deploy, backup e monitoramento somente após decisão de produto.
- Validar integração de roteamento real se esse requisito for aprovado.

### 42. Roadmap e evolução

Não foram identificados roadmap aprovado, cronograma ou responsável por priorização.

### 43. Versionamento

O pacote frontend declara versão `1.0.0` e a aplicação FastAPI declara `1.0.0`. Política de tags, releases ou compatibilidade não está documentada.

### 44. Changelog

Não foi identificado changelog dedicado no inventário atual. Consulte o histórico Git para alterações; mudanças de release devem registrar data e escopo.

### 45. Contribuição

Não foi identificado `CONTRIBUTING.md` ou processo formal de revisão. Como verificação mínima para alterações, execute os checks de backend e frontend da seção 28 e mantenha dados de teste sintéticos.

### 46. Licença

Licença não identificada nos arquivos analisados. O uso/distribuição permanece pendente de confirmação do responsável.

### 47. Responsáveis e contatos

Responsável pelo produto e contato técnico não estão identificados no repositório.

### 48. Documentação complementar e referências

- [Índice de documentação](docs/README.md)
- [Visão geral do projeto](docs/project/PROJECT_OVERVIEW.md)
- [Arquitetura](docs/architecture/ARCHITECTURE.md)
- [Guia de desenvolvimento](docs/development/DEVELOPMENT_GUIDE.md)
- [Estratégia de testes](docs/testing/TESTING_STRATEGY.md)
- [Segurança e privacidade](docs/security/SECURITY.md)
- [Runbook local](docs/operations/RUNBOOK.md)
- [CI/CD](docs/devops/CI_CD.md)
- [Referência da API](docs/api/API_REFERENCE.md)
- [Modelo de dados](docs/database/DATABASE_SCHEMA.md)
- [Inventário documental](docs/inventory/DOCUMENTATION-INVENTORY.md)
- [Status da documentação](docs/inventory/STATUS-DOCUMENTACAO.md)
