# Amigo Secreto

Plataforma web mobile-first para amigo secreto com privacidade (hold-to-reveal), restrições no sorteio, listas de desejos e central de notificações.

## Stack

- **Frontend:** React + Vite + Tailwind → **Vercel**
- **API:** Neon Functions (Hono + Drizzle + `pg`) → branch-scoped HTTPS URL
- **DB:** Neon Lakebase Postgres (project `still-bird-33066252`)
- **Auth:** email/password JWT (HS256) — same claim shape as before
- **E-mail:** Resend, sender `Amigo Secreto <noreply@luaws.pl>` (simulado em `development` / `test`)

O backend Python em `backend/` permanece como referência; produção usa a Function `api`.

## E-mail (Resend + domínio `luaws.pl`)

Notificações operacionais (convite, sorteio, …) e o digest diário saem pela Function via Resend. Em `development`/`test` o envio é só logado (`simulated`); em produção precisa de domínio verificado + API key.

1. Conta em [resend.com](https://resend.com) → **Domains** → Add `luaws.pl`.
2. No DNS do domínio, adicionar os registros que o Resend mostrar (DKIM / SPF / opcional DMARC). Esperar status **Verified**.
3. Em **API Keys**, criar uma key e colocar em `.env.local`:

```bash
RESEND_API_KEY=re_...
EMAIL_FROM=Amigo Secreto <noreply@luaws.pl>
APP_ENV=production   # só na Function de produção — senão o envio continua simulado
```

4. Redeploy da API: `neon deploy --env .env.local`.

Qualquer endereço `@luaws.pl` funciona depois da verificação (ex.: `noreply@`, `amigo@`). O From tem de bater com o domínio verificado no Resend.

Cadastro por e-mail exige confirmação: o link aponta para a API (`/api/auth/verify-email?token=…`), que redireciona para o app. Contas antigas já entram como verificadas.

**Entrega / spam:** o SPF do apex `luaws.pl` hoje é só `home.pl`. Resend assina via DKIM e usa `send.luaws.pl` (SPF `amazonses.com`). Para alinhar melhor com Gmail, no DNS do apex atualize o TXT SPF para incluir os dois:

`v=spf1 ip4:46.242.242.81 include:_spf.home.pl include:amazonses.com ~all`

(um único registro SPF por domínio). Marque o remetente como confiável na primeira mensagem.

## Desenvolvimento local

```bash
# 1) API (Neon Function) — injeta DATABASE_URL da branch linkada
npm install
neon dev
# → http://localhost:8787

# 2) Frontend
cd frontend
cp .env.example .env   # VITE_API_URL=http://localhost:8787/api
npm install
npm run dev
# → http://localhost:5188
```

Secrets da Function ficam em `.env.local` (`JWT_SECRET`, `JOB_SECRET`, `CORS_ORIGIN`, …). Vars gerenciadas pelo Neon (`DATABASE_URL`, …) vêm de `neon env pull` / `neon link`.

Schema idempotente roda no boot da Function; para forçar localmente:

```bash
npm run ensure-schema
```

## Deploy

### API (Neon Function)

```bash
# Garantir secrets em .env.local, depois:
neon deploy --env .env.local
neon functions get api   # invocation_url
```

Production Function (branch `production`):

`https://br-wild-sun-bgf4lter-api.compute.c-9.eu-central-1.aws.neon.tech/`

Set Vercel `VITE_API_URL` to that URL + `api` →  
`https://br-wild-sun-bgf4lter-api.compute.c-9.eu-central-1.aws.neon.tech/api`

Triggers de cron (complete-groups horário, daily-digest 12:00 UTC) estão em `neon.ts`.

### Frontend (Vercel Services)

`vercel.json` defines a single public service `frontend` (`root: frontend`, Vite). The API is **not** a Vercel service — the browser calls Neon directly.

1. Import the monorepo in Vercel (root = repo root).
2. Project env (Production / Preview):
   - `VITE_API_URL` = `{invocation_url}/api` (example above)
3. After you have the Vercel domain, add it to Neon Function `CORS_ORIGIN` in `.env.local`, then `neon deploy --env .env.local` (include `http://localhost:5188` for local).

Local multi-service check: `npx vercel dev` (frontend only). API still via `neon dev`.

## Testes (legado Python)

```bash
cd backend && pytest -q && ruff check app tests
cd frontend && npm test && npm run build
```

## Documentação

- [SPEC_MVP](docs/SPEC_MVP.md)
- [TEST_MODE](docs/TEST_MODE.md)
- [UAT_CHECKLIST](docs/UAT_CHECKLIST.md)
