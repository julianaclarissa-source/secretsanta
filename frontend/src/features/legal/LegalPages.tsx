export function SobrePage() {
  return (
    <article className="panel mx-auto max-w-2xl space-y-3 p-6">
      <h1 className="font-display text-3xl font-bold text-ink">Sobre o Site</h1>
      <p className="text-muted">
        O Amigo Secreto é uma plataforma mobile-first para organizar sorteios com privacidade:
        sem vitrines comerciais, com revelação protegida, chat do grupo e histórico claro.
      </p>
    </article>
  )
}

export function FaqPage() {
  return (
    <article className="panel mx-auto max-w-2xl space-y-4 p-6">
      <h1 className="font-display text-3xl font-bold text-ink">Ajuda / FAQ</h1>
      <section>
        <h2 className="font-semibold text-berryDeep">Como cancelar e refazer o sorteio?</h2>
        <p className="text-sm text-muted">
          No painel Admin, use <b>Cancelar sorteio</b> (justificativa opcional). Todos são notificados.
          Ajuste membros/restrições e clique em <b>Realizar sorteio</b> novamente.
        </p>
      </section>
      <section>
        <h2 className="font-semibold text-berryDeep">Onde fica o fórum / Chat?</h2>
        <p className="text-sm text-muted">
          No menu <b>Chat</b>: mensagens para todos, para quem você tirou, ou para alguém específico —
          com opção de envio anônimo. Após D+2 da entrega o envio fecha e o histórico permanece.
        </p>
      </section>
      <section>
        <h2 className="font-semibold text-berryDeep">Como funcionam as restrições?</h2>
        <p className="text-sm text-muted">
          Só o Admin define quem não pode tirar quem. O limite é floor(n/4) restrições (ex.: 14 pessoas → 3).
        </p>
      </section>
    </article>
  )
}

export function ContatoPage() {
  return (
    <article className="panel mx-auto max-w-2xl space-y-3 p-6">
      <h1 className="font-display text-3xl font-bold text-ink">Contato / Suporte</h1>
      <p className="text-muted">Envie dúvidas para suporte@amigosecreto.local (placeholder MVP).</p>
    </article>
  )
}

export function PrivacidadePage() {
  return (
    <article className="panel mx-auto max-w-2xl space-y-3 p-6">
      <h1 className="font-display text-3xl font-bold text-ink">Privacidade & Cookies</h1>
      <p className="text-sm text-muted">
        Tratamos e-mails/telefones apenas para operação do grupo (visíveis ao Admin). Resultados do
        sorteio só são expostos ao próprio participante até a conclusão do grupo (D+2 da entrega).
      </p>
    </article>
  )
}
