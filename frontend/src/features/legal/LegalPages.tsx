export function SobrePage() {
  return (
    <article className="prose-like mx-auto max-w-2xl space-y-3 rounded-2xl bg-white/80 p-6 shadow-soft">
      <h1 className="font-display text-3xl text-pineDeep">Sobre o Site</h1>
      <p>
        O Amigo Secreto é uma plataforma mobile-first para organizar sorteios com privacidade:
        sem vitrines comerciais embutidas, com revelação protegida e histórico claro.
      </p>
    </article>
  )
}

export function FaqPage() {
  return (
    <article className="mx-auto max-w-2xl space-y-4 rounded-2xl bg-white/80 p-6 shadow-soft">
      <h1 className="font-display text-3xl text-pineDeep">Ajuda / FAQ</h1>
      <section>
        <h2 className="font-semibold">Como cancelar e refazer o sorteio?</h2>
        <p className="text-sm text-ink/70">
          No painel Admin, use <b>Cancelar sorteio</b> (justificativa opcional). Todos são notificados.
          Ajuste membros/restrições e clique em <b>Realizar sorteio</b> novamente.
        </p>
      </section>
      <section>
        <h2 className="font-semibold">Como funcionam as restrições?</h2>
        <p className="text-sm text-ink/70">
          Só o Admin define quem não pode tirar quem. O limite é floor(n/4) restrições (ex.: 14 pessoas → 3).
          Casais contam como uma restrição mútua.
        </p>
      </section>
      <section>
        <h2 className="font-semibold">Por que a lista de desejos não gera e-mail imediato?</h2>
        <p className="text-sm text-ink/70">
          Para não revelar pares por timing. O aviso vai ao Sino e entra no resumo diário com assunto neutro.
        </p>
      </section>
    </article>
  )
}

export function ContatoPage() {
  return (
    <article className="mx-auto max-w-2xl space-y-3 rounded-2xl bg-white/80 p-6 shadow-soft">
      <h1 className="font-display text-3xl text-pineDeep">Contato / Suporte</h1>
      <p className="text-ink/70">Envie dúvidas para suporte@amigosecreto.local (placeholder MVP).</p>
    </article>
  )
}

export function PrivacidadePage() {
  return (
    <article className="mx-auto max-w-2xl space-y-3 rounded-2xl bg-white/80 p-6 shadow-soft">
      <h1 className="font-display text-3xl text-pineDeep">Privacidade & Cookies</h1>
      <p className="text-sm text-ink/70">
        Tratamos e-mails/telefones apenas para operação do grupo (visíveis ao Admin). Resultados do
        sorteio só são expostos ao próprio participante até a conclusão do grupo (D+2 da entrega).
        Cookies essenciais de sessão podem ser usados para autenticação.
      </p>
    </article>
  )
}
