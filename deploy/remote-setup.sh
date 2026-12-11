#!/usr/bin/env bash
# Roda NO servidor, depois que /tmp/habitos-release.tgz foi enviado.
# Idempotente: pode ser executado a cada deploy. Não toca em outros sites do nginx.
set -euo pipefail

APP=/opt/habitos
DATA=/var/lib/habitos
DOMAIN=habitos.warrantconnect.com

# Usuário de serviço sem login e pastas
id habitos &>/dev/null || useradd --system --home "$APP" --shell /usr/sbin/nologin habitos
mkdir -p "$APP" "$DATA"
chown habitos:habitos "$DATA"

# Código novo (preserva node_modules para acelerar)
mkdir -p "$APP/api" "$APP/web"
tar -xzf /tmp/habitos-release.tgz -C "$APP"
chown -R habitos:habitos "$APP"

# Segredo e configuração (gerados uma única vez; o JWT_SECRET não muda nos próximos deploys)
if [ ! -f /etc/habitos.env ]; then
  umask 077
  cat > /etc/habitos.env <<EOF
NODE_ENV=production
PORT=3100
HOST=127.0.0.1
COOKIE_SECURE=true
JWT_SECRET=$(openssl rand -hex 32)
DATABASE_URL=file:$DATA/db.sqlite
WEB_DIST=$APP/web/dist
EOF
fi

# Dependências, client do Prisma e schema do banco (db push só adiciona; não apaga dados)
cd "$APP/api"
runuser -u habitos -- env HOME="$APP" npm ci --no-audit --no-fund
set -a; . /etc/habitos.env; set +a
runuser -u habitos -- env HOME="$APP" DATABASE_URL="$DATABASE_URL" npx prisma generate
runuser -u habitos -- env HOME="$APP" DATABASE_URL="$DATABASE_URL" npx prisma db push --skip-generate

# Serviço
install -m 644 "$APP/deploy/habitos.service" /etc/systemd/system/habitos.service
systemctl daemon-reload
systemctl enable habitos >/dev/null 2>&1
systemctl restart habitos

# nginx: só cria o site na PRIMEIRA vez. Depois disso o arquivo pertence ao certbot (bloco HTTPS):
# sobrescrevê-lo a cada deploy apagaria o HTTPS e o domínio cairia no site padrão do servidor.
if [ ! -f /etc/nginx/sites-available/habitos ]; then
  install -m 644 "$APP/deploy/nginx.conf" /etc/nginx/sites-available/habitos
  NEW_SITE=1
fi
ln -sf /etc/nginx/sites-available/habitos /etc/nginx/sites-enabled/habitos
nginx -t
systemctl reload nginx
if [ "${NEW_SITE:-0}" = "1" ]; then
  echo "Site novo: rode 'certbot --nginx -d $DOMAIN --redirect' para ativar o HTTPS."
fi

# Backup diário do SQLite (mantém 14 dias)
cat > /etc/cron.daily/habitos-backup <<'EOF'
#!/bin/sh
mkdir -p /var/backups/habitos
sqlite3 /var/lib/habitos/db.sqlite ".backup /var/backups/habitos/db-$(date +%F).sqlite" 2>/dev/null || cp /var/lib/habitos/db.sqlite /var/backups/habitos/db-$(date +%F).sqlite
find /var/backups/habitos -name 'db-*.sqlite' -mtime +14 -delete
EOF
chmod +x /etc/cron.daily/habitos-backup

sleep 2
curl -fsS http://127.0.0.1:3100/api/health && echo " <- API ok"
echo "Deploy concluído."
