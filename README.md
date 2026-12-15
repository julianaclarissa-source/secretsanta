# Amigo Secreto

Plataforma web mobile-first para amigo secreto com privacidade (hold-to-reveal), restrições no sorteio, listas de desejos e central de notificações.

## Stack

- **Frontend:** React + Vite + Tailwind → Cloudflare Pages
- **Backend:** FastAPI (Python 3.12) → Cloud Run
- **DB/Auth:** Supabase (Postgres + Auth) — local/dev pode usar SQLite + auth de teste
- **E-mail:** Resend (simulado em development/test)

## Desenvolvimento local

```bash
# Backend
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8088

# Frontend
cd frontend
cp .env.example .env
npm install
npm run dev
```

Ou num comando só: `./dev.sh`

Abra **http://localhost:5188** (porta dedicada; API em **:8088**) — em modo teste, use **Criar grupo demo e continuar**.

## Testes

```bash
cd backend && pytest -q && ruff check app tests
cd frontend && npm test && npm run build
```

Habilite o hook: `git config core.hooksPath .githooks`

## Documentação

- [SPEC_MVP](docs/SPEC_MVP.md)
- [TEST_MODE](docs/TEST_MODE.md)
- [UAT_CHECKLIST](docs/UAT_CHECKLIST.md)

## Deploy (staging)

CI is green on `main`. Cloud Run / Cloudflare Pages workflows are gated on `ci.yml` and need repo secrets/vars copied from your MacroZap standard (`GCP_*`, `CLOUDFLARE_*`, Supabase, `DATABASE_URL`, `VITE_*`, etc.). Until those are set, local UAT is the path:

```bash
./dev.sh
```

Then open **http://localhost:5188** → **Criar grupo demo e continuar** (API on `:8088`).
