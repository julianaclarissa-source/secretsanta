# Modo de teste / seed

Disponível apenas quando `ENABLE_TEST_SEED=true` e `APP_ENV` ≠ `production`.

## Script / API

```bash
cd backend
source .venv/bin/activate
export ENABLE_TEST_SEED=true ALLOW_TEST_AUTH=true APP_ENV=development
uvicorn app.main:app --reload --port 8000
```

```bash
curl -X POST http://localhost:8000/api/seed/demo \
  -H 'Content-Type: application/json' \
  -d '{"n_bots":8,"state":"pre_draw","with_exclusions":true}'
```

Resposta inclui `admin_id`, `bot_ids`, `demo_password`, `invite_code`.

Login no frontend (modo teste): botão **Criar grupo demo e continuar**, ou `Bearer test:<admin_id>`.

## UI Admin

Com seed habilitado, o Admin vê **Popular grupo com participantes de teste**.

## Produção

`ENABLE_TEST_SEED` deve ser omitido/false. CI cobre o kill-switch (`403` quando desabilitado).
