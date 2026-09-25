# Deploying Medora Care on a VPS — Step-by-Step Guide

This guide takes you from a fresh VPS to a running, HTTPS-secured store.
Recommended VPS: **Ubuntu 24.04 (or 22.04)**, 2 vCPU / 2–4 GB RAM / 20 GB+ disk.

Two paths are covered:
- **Path A — Docker (recommended)**: simplest, uses the included `docker-compose.yml`.
- **Path B — Bare metal**: Node.js + PM2 + PostgreSQL directly on the host.

Before starting, point your domain's **A record** to the VPS IP (e.g. `store.example.ir → 203.0.113.10`).
DNS propagation can take up to a few hours.

---

## 0. Connect and harden the server

```bash
# From YOUR machine — log in as root with the credentials from your VPS provider
ssh root@YOUR_SERVER_IP
```

Everything below runs **on the VPS** unless marked otherwise.

```bash
# Update packages
apt update && apt upgrade -y

# Set the server timezone (app cron jobs are configured in Asia/Tehran inside the app;
# the OS timezone is for your own convenience)
timedatectl set-timezone Asia/Tehran

# Create a deploy user with sudo
adduser deploy
usermod -aG sudo deploy

# Copy your SSH key to the new user (run this from YOUR machine in a second terminal):
#   ssh-copy-id deploy@YOUR_SERVER_IP

# Basic firewall: SSH, HTTP, HTTPS only
apt install -y ufw
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw enable
ufw status

# Optional but recommended: brute-force SSH protection
apt install -y fail2ban
systemctl enable --now fail2ban
```

Optionally disable root SSH password login:

```bash
sed -i 's/^#\?PermitRootLogin.*/PermitRootLogin prohibit-password/' /etc/ssh/sshd_config
sed -i 's/^#\?PasswordAuthentication.*/PasswordAuthentication no/' /etc/ssh/sshd_config
systemctl restart ssh
```

> ⚠️ Only do this **after** confirming you can SSH in as `deploy` with your key.

Log out and back in as the new user:

```bash
ssh deploy@YOUR_SERVER_IP
```

---

## PATH A — Docker (recommended)

### 1. Install Docker Engine + Compose plugin

```bash
# Official Docker install script
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER

# Apply the group change — log out and back in:
exit
# then reconnect:
# ssh deploy@YOUR_SERVER_IP

docker --version && docker compose version
```

### 2. Get the project onto the server

**Option 1 — with Git (recommended):** push this project to a private repo
(GitHub/GitLab), then:

```bash
sudo apt install -y git
git clone https://github.com/YOUR_USER/medora-care.git
cd medora-care
```

**Option 2 — upload the folder** (run from YOUR machine, not the VPS):

```bash
rsync -av --exclude node_modules --exclude .next --exclude .env --exclude dev-sms \
      --exclude dev-emails --exclude backups \
      "/c/Users/Kia/OneDrive/Desktop/site/" deploy@YOUR_SERVER_IP:~/medora-care/
```

Then on the VPS: `cd ~/medora-care`

### 3. Configure secrets

```bash
# Generate strong values:
openssl rand -hex 32   # → APP_SECRET
openssl rand -hex 32   # → SECRETS_ENCRYPTION_KEY
openssl rand -base64 18 # → POSTGRES_PASSWORD

cp .env.docker.example .env
nano .env
```

Fill in `.env` at minimum:

```ini
POSTGRES_PASSWORD=<generated password>
APP_SECRET=<generated hex>
APP_URL=https://store.example.ir      # your real domain — used for payment callbacks & emails
ADMIN_EMAIL=you@yourdomain.ir
ADMIN_PASSWORD=<strong admin password>
SECRETS_ENCRYPTION_KEY=<generated hex>
SMS_PROVIDER=dev                      # switch to smsir/payamresan/melipayamak later
PAYMENT_PROVIDER=sandbox              # switch to the real PSP adapter when credentials arrive
```

> `ADMIN_PASSWORD` must be 8+ chars with uppercase, lowercase, digit and symbol.

### 4. Build and start

```bash
docker compose up -d --build

# Watch the boot (migrations → seed → server)
docker compose logs -f app
```

When you see the app listening, verify from the server:

```bash
curl -s http://localhost:3000/api/health
# {"status":"ok","db":"ok",...}
```

The site is now running — but only on HTTP. Continue to the HTTPS step.

### 5. Nginx reverse proxy + free HTTPS (Certbot)

```bash
sudo apt install -y nginx certbot python3-certbot-nginx

# Reverse proxy for the app
sudo tee /etc/nginx/sites-available/medora <<'EOF'
server {
    listen 80;
    server_name store.example.ir;      # ← your domain

    client_max_body_size 20m;          # product image uploads

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
EOF

sudo ln -s /etc/nginx/sites-available/medora /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx

# HTTPS certificate (automatic renewal is installed with certbot)
sudo certbot --nginx -d store.example.ir
```

Answer certbot's prompt to **redirect HTTP → HTTPS**. Done — open
`https://store.example.ir` 🎉

### 6. First login and settings

1. Go to `https://store.example.ir/admin/login`
2. Log in with `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env`
3. **Immediately change the password**: Admin → حساب مدیر
4. Configure: تنظیمات فروشگاه (brand, colors, contact), درگاه پرداخت و پیامک (SMS provider keys), ایمیل (SMTP), ارسال (shipping rates)
5. Delete the sample products: محصولات → «حذف محصولات نمونه»

### 7. Backups

The app backs up the database daily into the `backups` volume (7-day retention).
Copy backups off the server with a host cron job:

```bash
crontab -e
# add (daily 04:30, keep a local copy in /opt/backups):
30 4 * * * docker compose -f /home/deploy/medora-care/docker-compose.yml \
    exec -T db pg_dump -U medora medora | gzip > /opt/backups/medora-$(date +\%F).sql.gz && find /opt/backups -mtime +14 -delete
```

```bash
sudo mkdir -p /opt/backups
```

For real safety, also sync `/opt/backups` to an off-server location
(object storage / another machine).

### 8. Updating the site later

```bash
cd ~/medora-care
git pull                 # or rsync the changed files again
docker compose up -d --build
docker compose logs -f app
```

Migrations apply automatically on container start.

### Useful commands

```bash
docker compose ps                     # status
docker compose logs -f app            # app logs
docker compose restart app            # restart the app only
docker compose down                   # stop everything (data persists in volumes)
docker compose exec db pg_dump -U medora medora > backup.sql   # manual DB dump
```

---

## PATH B — Bare metal (Node.js + PM2 + PostgreSQL)

Use this only if you prefer no Docker.

### 1. Install Node.js 22, PostgreSQL, Nginx

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs postgresql nginx
sudo npm i -g pm2

# Create the database
sudo -u postgres psql <<'EOF'
CREATE USER medora WITH PASSWORD 'STRONG_DB_PASSWORD';
CREATE DATABASE medora OWNER medora;
EOF
```

### 2. Get the code + configure

```bash
cd ~/medora-care
npm ci

# Switch the schema to PostgreSQL (the repo keeps SQLite for local dev)
cp prisma/schema.postgres.prisma prisma/schema.prisma

# Create the environment
nano .env
```

`.env` essentials:

```ini
DATABASE_URL="postgresql://medora:STRONG_DB_PASSWORD@localhost:5432/medora"
APP_URL="https://store.example.ir"
APP_SECRET="<openssl rand -hex 32>"
ADMIN_EMAIL="you@yourdomain.ir"
ADMIN_PASSWORD="Strong#Admin1"
SMS_PROVIDER="dev"
PAYMENT_PROVIDER="sandbox"
```

### 3. Migrate, seed, build

```bash
npx prisma migrate deploy
node prisma/seed.mjs
npm run build
```

### 4. Run with PM2 (auto-start on boot)

```bash
pm2 start "npx next start -p 3000" --name medora
pm2 save
pm2 startup systemd    # run the command it prints (with sudo)
```

Then follow **step 5 of Path A** (Nginx + Certbot — identical).

### 5. Backups (bare metal)

```bash
crontab -e
# daily 03:30 via the app's built-in backup, plus a DB dump:
30 3 * * * cd /home/deploy/medora-care && pg_dump "$DATABASE_URL" | gzip > /opt/backups/medora-$(date +\%F).sql.gz && find /opt/backups -mtime +14 -delete
```

The app also runs its own daily backup job (into `backups/`, 7-day retention).

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `502 Bad Gateway` from Nginx | App not running: `docker compose ps` / `pm2 status`; check `docker compose logs app` |
| Certbot fails | DNS not pointing to the VPS yet, or port 80 blocked (`ufw status`) |
| Payment callback fails | `APP_URL` must be the real HTTPS domain and match the gateway's registered callback |
| Emails not sending | Configure SMTP in Admin → ایمیل و اطلاع‌رسانی (or `SMTP_*` in `.env`) |
| OTP codes "not arriving" | SMS provider still `dev` (codes go to `dev-sms/`) — set real provider keys in the admin panel |
| Health check fails | `curl http://localhost:3000/api/health` on the server; check DB connectivity |
| Disk filling up | `docker system prune -f`, check `/opt/backups` retention |

## Security checklist

- [ ] SSH login with key only, root password login disabled
- [ ] `ufw` allows only 22/80/443
- [ ] `APP_SECRET`, `SECRETS_ENCRYPTION_KEY`, `POSTGRES_PASSWORD` are unique random values
- [ ] Admin password changed from the seeded value
- [ ] HTTPS active (certbot auto-renewal: `certbot renew --dry-run`)
- [ ] Off-server backup copy configured
- [ ] `.env` never committed to Git
