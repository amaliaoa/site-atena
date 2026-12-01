# Site Atena Learning — como publicar

## Ver antes de publicar
Dê dois cliques em `index.html` (o site) ou em `admin/index.html` (Área da equipe) para abrir no navegador.
Na prévia:
- os formulários mostram a mensagem de sucesso, mas não enviam nada;
- a senha da IA não é conferida (isso só acontece com o site publicado);
- a Área da equipe abre direto, com alunos e mensagens fictícios.

## O que tem nesta pasta
- `index.html` — o site
- `admin/index.html` — Área da equipe (abas Agendamentos e Mensagens)
- `netlify/functions/agendamentos.mjs` — guarda os agendamentos
- `netlify/functions/mensagens.mjs` — guarda as mensagens do "Fale conosco"
- `netlify/functions/ia-acesso.mjs` — confere a senha da IA no servidor
- `netlify.toml` e `package.json` — configuração para a Netlify

## Passo a passo na Netlify (uma vez só)
1. **Publique a pasta inteira** pelo GitHub (conectado à Netlify) ou pelo Netlify CLI (`netlify deploy --prod`).
   Arrastar a pasta na tela da Netlify NÃO publica as funções do servidor.
2. **Senha da IA:** em *Site configuration > Environment variables*, crie a variável
   `IA_SENHA` com a senha que os alunos vão usar. Use uma senha NOVA: a antiga ficou visível no código do site.
   Depois de criar ou mudar a variável, faça um novo deploy (*Deploys > Trigger deploy*).
3. **Login da equipe:** *Identity > Enable Identity*. Em *Registration*, escolha **Invite only**
   (importante: sem isso qualquer pessoa poderia criar conta). Em *Invite users*, convide a equipe.
4. **Aviso por e-mail do "Fale conosco":**
   - *Forms* > **Enable form detection** e faça um novo deploy;
   - o formulário **contato** vai aparecer na lista. Depois vá em *Forms > Form notifications* >
     *Add notification* > *Email notification*, escolha o formulário "contato" e coloque
     `atenalearning.contato@gmail.com`.
   Mesmo sem o aviso por e-mail, todas as mensagens ficam salvas na aba **Mensagens** da Área da equipe.
5. (Opcional) Crie a variável `ADMIN_EMAILS` com os e-mails da equipe separados por vírgula.
   Assim só esses e-mails conseguem ver os dados.

## Como a equipe usa
Acesse `seusite.com.br/admin/` (ou "Área da equipe" no rodapé) e entre com e-mail e senha.
- **Agendamentos:** nome, e-mail e WhatsApp de quem marcou aula. Dá para buscar, filtrar,
  marcar quem já foi contatado, abrir o WhatsApp com uma mensagem pronta, copiar e-mails,
  baixar planilha (CSV) e apagar.
- **Mensagens:** tudo que chegou pelo "Fale conosco". Dá para responder por e-mail ou WhatsApp,
  marcar como respondida, baixar planilha e apagar.
  Atualizado em dezembro de 2026.
