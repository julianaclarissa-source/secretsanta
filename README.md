# Amigo Secreto

Plataforma web mobile-first para amigo secreto com privacidade (hold-to-reveal), restrições no sorteio, listas de desejos e central de notificações.

## Stack

- **Frontend:** React + Vite + Tailwind → **Vercel**
- **API:** Neon Functions (Hono + Drizzle + `pg`) → branch-scoped HTTPS URL
- **DB:** Neon Lakebase Postgres (project `still-bird-33066252`)
- **Auth:** email/password JWT (HS256) — same claim shape as before
- **E-mail:** Resend (simulado em `development` / `test`)

O backend Python em `backend/` permanece como referência; produção usa a Function `api`.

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

### Frontend (Vercel)

1. Importe o repositório no Vercel (root = este monorepo; `vercel.json` já aponta o build para `frontend`).
2. Env vars:
   - `VITE_API_URL` = `{invocation_url}/api` (exemplo acima)
3. No Neon Function env (`CORS_ORIGIN` em `.env.local`, depois `neon deploy --env .env.local`), inclua a URL do Vercel (e previews se precisar), ex.: `https://seu-app.vercel.app,http://localhost:5188`.

## Testes (legado Python)

```bash
cd backend && pytest -q && ruff check app tests
cd frontend && npm test && npm run build
```

## Documentação

- [SPEC_MVP](docs/SPEC_MVP.md)
- [TEST_MODE](docs/TEST_MODE.md)
- [UAT_CHECKLIST](docs/UAT_CHECKLIST.md)
