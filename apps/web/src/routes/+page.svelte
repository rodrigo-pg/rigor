<svelte:head>
  <title>Rigor · seu diário de treino</title>
  <meta
    name="description"
    content="O Rigor monta seu treino e sua alimentação, registra cada série e diz quanto subir na próxima."
  />
</svelte:head>

<section class="hero">
  <p class="eyebrow">Seu diário de treino</p>
  <h1>Motivação acaba.<br /><span>Rigor fica.</span></h1>
  <p class="lead">
    O Rigor monta seu treino e sua alimentação, registra cada série e diz
    exatamente quanto subir na próxima.
  </p>
</section>

<div class="links">
  <a class="card" href="/support">
    <h3>Suporte</h3>
    <span class="muted">Assinatura, conta e dados</span>
  </a>
  <a class="card" href="/privacy">
    <h3>Privacidade</h3>
    <span class="muted">Como cuidamos dos seus dados</span>
  </a>
  <a class="card" href="/terms">
    <h3>Termos de Uso</h3>
    <span class="muted">Regras do app e da assinatura</span>
  </a>
</div>

<style>
  .hero {
    padding: 24px 0 16px;
  }
  .eyebrow {
    color: var(--vermelho-texto);
    font-weight: 600;
    font-size: 13px;
    letter-spacing: 0.12em;
    text-transform: uppercase;
  }
  h1 {
    font-size: clamp(48px, 12vw, 80px);
  }
  h1 span {
    color: var(--vermelho);
  }
  .lead {
    color: var(--texto-suave);
    font-size: 18px;
    max-width: 520px;
  }
  .links {
    display: grid;
    gap: 12px;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    margin-top: 24px;
  }
  .links a {
    color: var(--texto);
    text-decoration: none;
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin: 0;
    transition: border-color 0.15s;
  }
  .links a:hover {
    border-color: var(--vermelho);
  }
</style>
