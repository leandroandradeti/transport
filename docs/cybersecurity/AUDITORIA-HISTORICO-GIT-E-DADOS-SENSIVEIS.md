# Revisão de segurança: histórico e dados sensíveis

**Data da revisão:** 2026-12-26

**Escopo:** arquivos e referências Git disponíveis no clone local.

## Resultado atual

Não foi confirmada exposição de segredos ou dados pessoais nos arquivos rastreados nem no histórico acessível neste clone. O histórico local contém apenas os commits atuais do projeto, e não há objetos Git inalcançáveis reportados na revisão.

Uma revisão anterior deste projeto identificou possíveis dados pessoais e credenciais em um histórico remoto antigo. Esses objetos não estão presentes no clone atualmente disponível. Uma consulta somente leitura ao remoto anunciou apenas `main`, apontando para o mesmo commit que este clone; isso não comprova a ausência de objetos não referenciados, forks, caches ou clones de terceiros.

## Medidas locais

- A senha administrativa configurada no `.env` local foi substituída por uma senha aleatória e exclusiva. O arquivo permanece ignorado pelo Git e não foi incluído neste documento.
- O script de smoke test usa localhost por padrão, não contém credenciais fixas e não imprime respostas nem tokens; as verificações de banco exibem somente o tipo de backend, não a URL de conexão.
- Os arquivos de configuração local, bases de dados e arquivos de importação/exportação continuam cobertos pelas regras de exclusão do Git.
- Nenhum valor de credencial ou dado pessoal é reproduzido aqui.
- Nenhuma credencial externa foi testada e nenhuma alteração foi enviada ao remoto.

## Ações pendentes

1. Se a credencial de banco mencionada na revisão anterior pertencer a um serviço real, revogue-a ou rotacione-a diretamente no serviço. A recriação do repositório não invalida uma credencial que continue ativa.
2. Confirme no GitHub que o repositório recriado não contém os objetos antigos e verifique forks, clones e cópias sob controle da organização.
3. Mantenha dados reais fora de ambientes de desenvolvimento e use uma varredura de segredos antes de commits e no CI.

## Limitações

Esta revisão abrange somente o clone local acessível. Não confirma a validade de credenciais antigas, o conteúdo do banco local, o estado atual do remoto nem a remoção de cópias externas.
