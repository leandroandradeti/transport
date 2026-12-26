# Auditoria de histórico Git e dados sensíveis

**Data da análise:** 2026-12-26  
**Repositório:** `transport` (Sistema RH / Gestão de Fretado)  
**Status:** inspeção local concluída; limpeza histórica local pendente de autorização explícita.

## A. Resumo executivo

Foram examinados os arquivos do checkout, arquivos locais ignorados relevantes, as referências Git disponíveis, blobs alcançáveis e blobs sem referência. Os valores de credenciais e dados pessoais não foram reproduzidos neste documento.

O checkout atual de `main` não contém planilhas de colaboradores versionadas, mas a referência local remote-tracking `test/main` alcança 53 versões de planilhas preenchidas com nomes, endereços e informações de fretado. Também foram encontrados dois arquivos JSON de diagnóstico com 51 registros cada e um relatório com 90 solicitações/ocorrências. No histórico de `main` foi localizado ainda um URL de conexão PostgreSQL não local, com usuário e senha não reconhecidos como placeholders; sua validade é desconhecida e ele não foi testado. Não foi possível determinar se todos os dados das planilhas são reais, sintéticos ou anonimizados; devem ser tratados como dados pessoais até confirmação.

Foram encontradas credenciais administrativas de desenvolvimento codificadas em versões históricas de scripts. O código atual foi corrigido para exigir credenciais locais e não imprimi-las. A correção no checkout não remove as versões antigas.

O usuário informou que excluiu o repositório remoto. Uma verificação somente de leitura não pôde ser autenticada e não foi repetida; portanto, a exclusão remota não foi confirmada independentemente, e a referência local `test/main` continua disponível. Não foram reescritos commits, removidas referências, executado `git gc` ou enviado qualquer alteração ao remoto. Essas operações exigem autorização. A presença dos dados no histórico, por si só, não constitui uma conclusão jurídica de violação da LGPD.

## B. Inventário de arquivos e dados

| Localização | Informação observada | Situação | Risco |
| --- | --- | --- | --- |
| `backup/*.xlsx`, `model.xlsx`, `model2.xlsx`, `test_export.xlsx`, `documents/*.xlsx`, `ITINERÁRIOS NAL BRASIL - ATUALIZADA.xlsx` e `logs/2026/*/*.xlsx` | 53 versões históricas. As planilhas contêm dados preenchidos sob campos de nome, endereço/local de embarque e informações de itinerário/trabalho; cópias maiores têm centenas ou mais de mil linhas preenchidas. Snapshots repetidos não representam pessoas únicas. | Ausentes do checkout atual, mas alcançáveis pela referência local `test/main`; existência do remoto não confirmada. | **Alto** |
| `debug_colaboradores_linha2.json` e `debug_colaboradores_linha2_after_restart.json` | 51 registros por arquivo; identificadores e nomes, com campos de endereço no segundo arquivo. | Históricos; removidos do checkout. | **Alto** |
| `backend/unlinked_records_report.json` | 5 trocas de endereço, 57 trocas de turno e 28 exclusões, com identificadores/nomes e dados de endereço em parte dos registros. | Histórico; removido do checkout. | **Alto** |
| `backend/transport_demo.db` | Banco local ignorado pelo Git: 541 colaboradores com nome e endereço preenchidos e 540 locais de embarque; os campos CPF e telefone estavam vazios nas linhas verificadas. A quantidade coincide com a base de demonstração documentada, mas a origem/anônimização dos registros não foi comprovada independentemente. | Apenas local; não aparece entre os arquivos versionados. Preservado para não afetar o sistema. | **Médio** |
| `.env` | Configuração local ignorada, com URL SQLite e credencial administrativa de desenvolvimento fraca. Não contém usuário/senha de banco remoto. | Apenas local; não foi encontrada como arquivo Git, somente `.env.example` está versionado. A credencial não foi usada nem testada. | **Médio** |
| `README.md` histórico | URL de conexão PostgreSQL para host não local, com usuário e senha que não correspondem a placeholders genéricos. A validade e o serviço proprietário não foram confirmados; nenhum acesso foi tentado. | Ausente do README atual, mas permanece no commit `65e12fab647f` de `main`. | **Alto**; crítico se ainda ativo |
| `.env.example` | URL SQLite local e senha administrativa vazia. | Versionado; sem segredo preenchido identificado. | **Baixo** |
| `backend/com_debug.log` | Arquivo de log versionado de 42 bytes; verificações de formato não encontraram CPF, e-mail ou cabeçalho de autorização. | Ainda presente no checkout; não há referência de execução encontrada. | **Baixo** |
| `backend/outlook_config.json` histórico e `documents/database.txt` | Configuração com limite/palavras-chave e documentação de schema; não foram identificados valores de credenciais ou registros pessoais nesses itens. | Falsos positivos/estrutura, não classificados como exposição de dados. | **Baixo** |

Nas planilhas históricas não foi detectado CPF válido pelo verificador de dígitos verificadores usado na varredura. Isso não elimina o risco: nomes, endereços e rotas continuam sendo dados pessoais, e formatos alternativos podem escapar de verificações automáticas.

## C. Histórico Git

### Referências e alcance

- `main` local: `dca9ba3`.
- `test/main` remoto-tracking: `fece18d`; `test/HEAD` é apenas o alias simbólico dessa referência.
- 69 commits alcançáveis pelas referências locais disponíveis, no período de 2026-04-15 a 2026-12-26.
- As referências compartilham o ancestral `8381312d3c9c`, mas divergem em 35 commits exclusivos de `main` e 33 exclusivos de `test/main`.
- Nenhuma tag encontrada.
- 81 blobs sem referência; nenhum commit ou tree sem referência foi reportado por `git fsck`.
- O remoto configurado localmente é `test`. O usuário informou que o repositório remoto foi excluído, mas a tentativa de leitura não pôde ser autenticada; a existência e o estado do remoto não foram confirmados. Visibilidade, políticas de proteção, colaboradores ativos, forks, caches e clones externos não foram verificados.

### Commits com arquivos de planilha

Os seguintes commits, todos alcançáveis pela referência local `test/main`, adicionaram, reorganizaram ou removeram arquivos de planilha com dados:

`8f3821b16760`, `87cb1fcc8b18`, `d1fbab34fcd2`, `1d139ccf454a`, `36fbd7c50225`, `c75a1ab7dbf9`, `97f6682ea3d3`, `11fd6a7cf62f` e `5473ca8c9d9f`.

Os JSONs de diagnóstico foram adicionados em `ef1049d02496`; o relatório de solicitações e grande parte das planilhas aparecem em `97f6682ea3d3`. Os arquivos não estão presentes no checkout atual, mas a simples exclusão em commits posteriores não os remove da referência remota.

### Credenciais em código

- `backend/create_admin.py`: versões históricas continham senha administrativa fraca em literal e a imprimiam ao criar usuário. O padrão esteve presente em 40 snapshots de commits alcançáveis entre `main` e `test/main`.
- `backend/seed_demo_database.py`: uma senha fixa de demonstração era usada como fallback SQLite nos commits `18f98b42f52f`, `65e12fab647f` e `dca9ba313428`, todos em `main`.
- `README.md`: o commit `65e12fab647f` contém um URL PostgreSQL com usuário/senha não reconhecidos como placeholders e host não local. O serviço e a validade não foram confirmados; não foi feita tentativa de conexão. O URL não está no README atual.
- Snapshots históricos com literal em `backend/create_admin.py` — `main`: `056a5c2e6a11`, `05e5f406784a`, `18f98b42f52f`, `1c7dca41b998`, `1de6e62875ac`, `2805d3ae0a7e`, `319b2380e708`, `4215e300a37a`, `49cf9f583acb`, `5720614dca18`, `5d5539d63e92`, `65e12fab647f`, `7bbc1a0efbd9`, `814f0181221f`, `90876cf5dad8`, `90aa9ffce28d`, `9626fc935d43`, `b980c34006bb`, `ba8ecb4b96c8`, `c0353b6409aa`, `cbee8d01a464`, `dca9ba313428`; `test/main`: `05465a28e9e9`, `0d8faf46d5ad`, `11fd6a7cf62f`, `1ecf1b2d5791`, `36fbd7c50225`, `3fcf3f78aa7f`, `5473ca8c9d9f`, `5b1b6efce060`, `61ca0f7d7176`, `6c93bdbd84bf`, `86efedbf0dd2`, `97f6682ea3d3`, `9a04fdc7c335`, `bca639b61f3d`, `c75a1ab7dbf9`, `de2e2d84cdda`, `ef1049d02496`, `fece18dd949b`.
- Os blobs sem referência são 80 blobs de texto e um blob JSON-like sem caminho. 61 textos contêm termos de schema/campos pessoais; a varredura não confirmou registros pessoais nesses objetos nem encontrou padrões de token conhecido, chave privada, e-mail ou CPF válido. Como não têm caminho ou commit associado e um objeto JSON-like não pôde ser interpretado, permanecem uma limitação da análise.

## D. Credenciais e segredos

Não foram identificados padrões de chaves privadas PEM, tokens AWS/GitHub ou JWT nos arquivos de projeto examinados. A varredura de texto encontrou:

1. A credencial fraca local em `.env`, fora do Git e não utilizada durante a auditoria.
2. Credenciais administrativas de desenvolvimento embutidas nos scripts históricos listados acima.
3. Um URL PostgreSQL histórico com usuário/senha não-placeholder em `README.md`, commit `65e12fab647f`; seu status de validade é desconhecido.
4. Nenhuma senha preenchida no `.env.example`.

Não há evidência suficiente para afirmar que as credenciais locais ou históricas ainda estão ativas. O proprietário do banco relacionado ao URL histórico deve verificar e, se a conexão corresponder a um serviço real, revogar/rotacionar a senha imediatamente. Não tente reutilizar ou testar o valor histórico. Credenciais não devem ser consideradas seguras apenas porque foram removidas do código atual.

## E. Correções executadas

- `backend/create_admin.py` agora exige `ADMIN_USERNAME` e `ADMIN_PASSWORD` do ambiente e não imprime a senha.
- `backend/seed_demo_database.py` não possui mais senha padrão embutida; a senha deve ser configurada antes da criação da base.
- `.gitignore` agora cobre ambientes virtuais, `.env.*` com exceção de `.env.example`, chaves/certificados, planilhas/CSVs, backups e logs.
- README e guia de desenvolvimento esclarecem que o seed exige credenciais locais.
- Nenhum banco local foi apagado e nenhum arquivo necessário ao funcionamento foi removido.
- O histórico não foi reescrito e não houve push, exclusão de branch/tag ou limpeza de objetos.

## F. Validação e limitações

- `python -m compileall -q app tests`: aprovado.
- `python -m unittest discover -s tests -v`: 5 testes aprovados.
- Diagnósticos Pylance nos módulos Python alterados: nenhum.
- `git diff --check`: aprovado.
- Os scripts de administração/seed foram executados com configuração SQLite em memória e sem senha; ambos recusaram prosseguir.
- A checagem atual não encontra arquivos de planilha, CSV, banco, backup ou chave privada versionados fora dos diretórios de dependências.
- Foram examinados 3.208 blobs históricos relevantes por extensão/tamanho, planilhas `.xlsx` foram lidas como planilhas, e os 81 blobs sem referência foram verificados por padrões e estrutura. Extensões binárias não interpretáveis, objetos sem nome e padrões não cobertos por regex não podem ser declarados limpos.
- `gitleaks`, `trufflehog` e `pdftotext` não estavam disponíveis; foi usada varredura local por padrões e inspeção estrutural, sem enviar dados a serviços externos.
- `main` ainda versiona 2.616 arquivos de `.venv/`. Eles não foram identificados como dados pessoais da aplicação, mas permanecem rastreados apesar das novas regras de ignore; sua remoção do índice deve ser planejada separadamente.

## G. Recomendações e pendências

1. Avaliar formalmente, com Segurança/Encarregado de Dados, se as planilhas e relatórios históricos continham dados reais, quem teve acesso ao remoto e se é necessário abrir processo de resposta a incidente. Não concluir violação legal apenas pela presença dos arquivos.
2. Se o repositório remoto realmente foi excluído, decidir se também deseja reescrever/prunar as referências e objetos do clone local. Essa operação é destrutiva e ainda depende de autorização explícita.
3. Não enviar alterações ao remoto sem confirmar que ele existe, verificar proteção/colaboradores e obter autorização explícita. Nenhum `push --force` ou `--force-with-lease` foi executado. Mesmo após a exclusão/reescrita, forks, caches e clones antigos podem preservar cópias.
4. Verificar com o proprietário do banco o URL histórico e rotacionar a credencial sem testar o valor encontrado; trocar também a credencial local se houver reutilização ou possibilidade de acesso externo. Usar senha forte e exclusiva em ambientes compartilhados/produção.
5. Planejar a retirada de `.venv/` do controle de versão em alteração própria, mantendo a instalação reproduzível por meio dos arquivos de dependências.
6. Adicionar uma varredura automatizada de segredos no CI e antes de commits, além de orientar o uso de planilhas anonimizadas em testes e armazenamento restrito para dados de produção.
