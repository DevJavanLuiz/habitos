# Publicação do Hábitos

Produção: **https://habitos.warrantconnect.com** (servidor `root@213.199.49.148`, Ubuntu 24.04).
Um único processo Node serve a API (`/api/*`) e o front compilado (`web/dist`). O nginx faz proxy reverso e termina o HTTPS.

> Este arquivo não contém senhas nem segredos. O `JWT_SECRET` fica só em `/etc/habitos.env` no servidor.

## Publicar uma nova versão

**1. Carregue a chave SSH no agente** (uma vez por sessão do Windows; ela tem passphrase e o deploy roda sem terminal):

```powershell
Get-Service ssh-agent          # se estiver Stopped: Start-Service ssh-agent (PowerShell como Administrador)
ssh-add $env:USERPROFILE\.ssh\id_ed25519     # digite a passphrase; deve responder "Identity added"
ssh -o BatchMode=yes root@213.199.49.148 "echo ok"   # confirma o acesso
```

**2. Antes de mexer, rode os testes** (na pasta `api`):

```powershell
cd C:\Users\javan\projetos\habitos\api
npx vitest run
```

**3. (Recomendado) backup do banco antes do deploy:**

```powershell
ssh root@213.199.49.148 "cp /var/lib/habitos/db.sqlite /var/backups/habitos/db-antes-deploy-$(date +%F-%H%M).sqlite"
```

**4. Deploy:**

```powershell
cd C:\Users\javan\projetos\habitos
powershell -NoProfile -ExecutionPolicy Bypass -File deploy\deploy.ps1
```

O script `deploy/deploy.ps1`: compila o front (`web`) e a API (`api`), empacota em `.release/`, envia por `scp` e executa `deploy/remote-setup.sh` no servidor. Esse setup é idempotente: instala dependências (`npm ci`), gera o client do Prisma, aplica o schema com `prisma db push`, reinicia o serviço e recarrega o nginx. Termina com `{"ok":true} <- API ok`.

**5. Conferir:**

```powershell
curl.exe -s https://habitos.warrantconnect.com/api/health
ssh root@213.199.49.148 "systemctl is-active habitos; journalctl -u habitos -n 20 --no-pager"
```

Depois abra o site no celular e faça login. O front novo só aparece depois de recarregar a página (os arquivos têm hash no nome).

## O que o deploy preserva

- **Banco de dados:** `/var/lib/habitos/db.sqlite` (fora da pasta do app, não é sobrescrito).
- **Segredo e configuração:** `/etc/habitos.env` é criado só na primeira vez. O `JWT_SECRET` não muda, então as sessões continuam válidas.
- **Certificado HTTPS:** gerenciado pelo certbot, com renovação automática (expira em 02/03/2027 e renova antes).
- **Config do nginx do Hábitos:** `/etc/nginx/sites-available/habitos` é criado **só na primeira vez** a partir de `deploy/nginx.conf`. Depois disso o arquivo é do certbot (contém o bloco HTTPS) e o deploy **não o sobrescreve**. Para mudar o nginx, edite o arquivo direto no servidor, rode `nginx -t` e `systemctl reload nginx`.
- **Outros sites do servidor:** o deploy só toca no `habitos`. O servidor hospeda muitos outros sites e containers: **não altere o nginx global nem as portas deles.**

## Mudanças no banco (schema)

O projeto usa `prisma db push` (sem pasta de migrações). Ele **só adiciona** colunas e tabelas; se uma mudança for destrutiva (remover coluna, mudar tipo), o Prisma recusa e o deploy para.

- Para campos novos em tabelas com dados, use sempre `@default(...)` (como foi feito em `Habit.startDate`).
- **Nunca** rode `prisma db push --force-reset` nem `migrate reset` em produção: apagam todos os dados. (O Prisma bloqueia esse comando quando é um agente de IA que o executa, e o bloqueio não deve ser contornado.)
- Em desenvolvimento, para recriar o banco local, apague `api/prisma/dev.db` e rode `npx prisma db push`.

## Criar ou redefinir usuários

O script `api/src/seed.ts` cria o usuário ou atualiza a senha se ele já existir. A senha entra por variável de ambiente, lida da entrada padrão (não aparece na lista de processos).

Cuidado: o PowerShell envia um **BOM e `\r\n`** junto com o texto do pipe. O comando abaixo já os remove e confere o tamanho esperado. Troque `SENHA`, o número `11` (tamanho da senha) e os usuários:

```powershell
'SENHA' | ssh -o BatchMode=yes root@213.199.49.148 'read -r RAW; SEED_PASSWORD=$(printf %s "$RAW" | tr -d ''\357\273\277\r\n''); echo "tamanho: ${#SEED_PASSWORD}"; [ "${#SEED_PASSWORD}" -eq 11 ] || { echo "tamanho inesperado"; exit 1; }; set -a; . /etc/habitos.env; set +a; cd /opt/habitos/api && runuser -u habitos -- env HOME=/opt/habitos DATABASE_URL="$DATABASE_URL" SEED_PASSWORD="$SEED_PASSWORD" node dist/seed.js "Nome:email@exemplo.com"'
```

Usuários atuais: `ketylen@habitos.com` e `javan@habitos.com`. Troque as senhas iniciais.

## Estrutura no servidor

| O quê | Onde |
|---|---|
| Código da API compilada | `/opt/habitos/api` (`dist/`, `node_modules/`, `prisma/`) |
| Front compilado | `/opt/habitos/web/dist` |
| Banco SQLite | `/var/lib/habitos/db.sqlite` |
| Configuração/segredos | `/etc/habitos.env` (permissão 600) |
| Serviço | `systemctl {status,restart,stop} habitos` (usuário `habitos`, sem login) |
| Porta | `127.0.0.1:3100` (só local; o nginx expõe 80/443) |
| nginx | `/etc/nginx/sites-available/habitos` (+ link em `sites-enabled`) |
| Backup diário | `/etc/cron.daily/habitos-backup` → `/var/backups/habitos` (14 dias) |
| Logs | `journalctl -u habitos -f` |

Variáveis em `/etc/habitos.env`: `NODE_ENV=production`, `PORT`, `HOST=127.0.0.1`, `COOKIE_SECURE=true`, `JWT_SECRET`, `DATABASE_URL`, `WEB_DIST`.

## Restaurar um backup

```powershell
ssh root@213.199.49.148 "ls -lh /var/backups/habitos"
ssh root@213.199.49.148 "systemctl stop habitos && cp /var/backups/habitos/db-AAAA-MM-DD.sqlite /var/lib/habitos/db.sqlite && chown habitos:habitos /var/lib/habitos/db.sqlite && systemctl start habitos"
```

O servidor não guarda versões anteriores do código. Para voltar atrás, reverta o código localmente e rode o deploy de novo.

## Problemas conhecidos e soluções

- **`Permission denied (publickey,password)`:** a chave não está no agente. Refaça o passo 1.
- **`Error connecting to agent: No such file or directory`:** o serviço `ssh-agent` está parado. Inicie-o (PowerShell como Administrador) e rode o `ssh-add` depois, não antes.
- **O Git Bash não enxerga o agente do Windows.** Rode o `ssh`/`scp`/deploy a partir do **PowerShell**.
- **O domínio abre OUTRO site (ex.: redireciona para `/login` com `x-robots-tag: noindex`) ou o HTTPS some:** o bloco `listen 443` do certbot foi apagado de `/etc/nginx/sites-available/habitos` e o HTTPS caiu no site padrão do servidor. Já aconteceu uma vez (um deploy sobrescrevia o arquivo; corrigido). Confira com `grep -c 'listen 443' /etc/nginx/sites-available/habitos` (deve dar 1) e restaure com `certbot --nginx -d habitos.warrantconnect.com --non-interactive --agree-tos --redirect` (reaproveita o certificado, não emite outro). Depois de todo deploy, teste `curl.exe -s -o NUL -w "%{http_code}" https://habitos.warrantconnect.com/` (deve dar 200) e o `{"ok":true}` de `/api/health`.
- **Login recusado para um usuário criado via seed:** quase sempre é BOM/`\r` na senha (veja a seção de usuários).
- **`EADDRINUSE` ao subir a API local:** sobrou um processo antigo na porta 3100. Encerre-o (`Get-NetTCPConnection -LocalPort 3100`) antes de subir outro. No `tsx watch`, encerre também o processo pai.
- **`prisma generate` falha com EPERM no Windows:** pare a API local antes (a DLL do client fica travada).
- **Datas/fuso:** o cliente sempre envia a data local (`today`). O servidor nunca deve usar `createdAt` (UTC) para decidir o dia de início de um hábito; use `Habit.startDate`.
- **Avisos `protocol options redefined` / `conflicting server name "baseleven.com"` no `nginx -t`:** já existiam em outros sites do servidor. Não são do Hábitos e não impedem o deploy.

## Desenvolvimento local

```powershell
# API (porta 3100): cria/usa api/prisma/dev.db, lê api/.env
cd api; npm install; npx prisma generate; npx prisma db push; npm run dev
# Front (porta 5173, com proxy para /api)
cd web; npm install; npm run dev
```

O arquivo `api/.env` (local) tem `DATABASE_URL`, `JWT_SECRET` (valor de desenvolvimento) e `PORT`. Em produção o servidor **recusa** iniciar com um `JWT_SECRET` que comece com `dev-`.

## Pendências sugeridas

- Limite de tentativas de login (`@fastify/rate-limit`): hoje a API não bloqueia tentativas repetidas.
- Tela/botão "trocar senha" no Perfil.
- Trocar a senha de root do servidor e desativar o login SSH por senha.
