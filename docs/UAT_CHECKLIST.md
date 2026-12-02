# Checklist UAT (manual)

1. Login (demo seed ou Supabase)
2. Criar grupo / ver disclaimer sem grupo ativo
3. Popular com bots (seed) ou convidar por e-mail/código
4. Aceitar convite via link `/?code=CODIGO` ou rota `/convite/<token>`
5. Adicionar restrição de casal; validar quota floor(n/4) (ex.: 14 → máx. 3)
6. Realizar sorteio; confirmar revelação (raspadinha **ou** face) + segure para ver
7. Contagem regressiva aparece quando `draw_at` está definido e ainda não houve sorteio
8. Como outro bot, ver que não consegue o mapa completo pré-conclusão
9. Atualizar wishlist; gifter vê no Sino (sem e-mail imediato de wishlist)
10. Cancelar sorteio e refazer
11. Admin: confirmação assistida + “Ver quem tirou (offline)” (audita no log)
12. Abrir FAQ (cancelar/refazer) e Privacidade
13. Preferências em User (Sino / digest)

Jobs internos (`/api/jobs/complete-groups`, digest diário) exigem header `X-Job-Secret`.
