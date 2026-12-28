<script lang="ts">
  import type { Snippet } from "svelte";
  import barlow600 from "@rigor/design-tokens/fonts/barlow-condensed-latin-600-normal.ttf?url";
  import barlow700 from "@rigor/design-tokens/fonts/barlow-condensed-latin-700-normal.ttf?url";
  import inter400 from "@rigor/design-tokens/fonts/inter-latin-400-normal.ttf?url";
  import inter500 from "@rigor/design-tokens/fonts/inter-latin-500-normal.ttf?url";
  import inter600 from "@rigor/design-tokens/fonts/inter-latin-600-normal.ttf?url";
  import { page } from "$app/state";
  import logoDark from "#lib/logo-dark.svg";
  import logoLight from "#lib/logo-light.svg";
  import { themeCss } from "#lib/theme.ts";

  let { children }: { children: Snippet } = $props();
  const fonts = [
    ["Barlow Condensed", 600, barlow600],
    ["Barlow Condensed", 700, barlow700],
    ["Inter", 400, inter400],
    ["Inter", 500, inter500],
    ["Inter", 600, inter600],
  ] as const;
  const faces = fonts
    .map(
      ([family, weight, url]) =>
        `@font-face{font-family:"${family}";font-weight:${weight};font-display:swap;src:url(${url}) format("truetype")}`,
    )
    .join("");
  const links = [
    ["/support", "Suporte"],
    ["/privacy", "Privacidade"],
    ["/terms", "Termos"],
  ] as const;
</script>

<svelte:head>
  {@html `<style>${themeCss}${faces}</style>`}
</svelte:head>

<header>
  <a class="brand" href="/" aria-label="Rigor">
    <picture>
      <source srcset={logoLight} media="(prefers-color-scheme: light)" />
      <img src={logoDark} alt="Rigor" height="28" />
    </picture>
  </a>
  <nav>
    {#each links as [href, label] (href)}
      <a {href} aria-current={page.url.pathname === href ? "page" : undefined}
        >{label}</a
      >
    {/each}
  </nav>
</header>

<main>
  {@render children()}
</main>

<footer>
  <span>© {new Date().getFullYear()} Rigor</span>
  <a href="/privacy">Privacidade</a>
  <a href="/terms">Termos</a>
  <a href="/delete-account">Excluir conta</a>
</footer>

<style>
  :global(*) {
    box-sizing: border-box;
  }
  :global(body) {
    margin: 0;
    background: var(--fundo);
    color: var(--texto);
    font:
      400 16px/1.65 Inter,
      -apple-system,
      BlinkMacSystemFont,
      "Segoe UI",
      sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  :global(a) {
    color: var(--vermelho-texto);
    text-underline-offset: 3px;
  }
  :global(h1),
  :global(h2) {
    font-family: "Barlow Condensed", Inter, sans-serif;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.01em;
    line-height: 1.05;
  }
  :global(h1) {
    font-size: clamp(40px, 9vw, 56px);
    margin: 0 0 8px;
  }
  :global(h2) {
    font-size: 26px;
    margin: 40px 0 12px;
  }
  :global(h3) {
    font-size: 16px;
    font-weight: 600;
    margin: 0 0 4px;
  }
  :global(p),
  :global(li) {
    margin: 0 0 12px;
  }
  :global(strong) {
    font-weight: 600;
  }
  :global(.muted) {
    color: var(--texto-suave);
    font-size: 14px;
  }
  :global(.card) {
    background: var(--superficie);
    border: 1px solid var(--linha);
    border-radius: 16px;
    padding: 20px;
    margin: 12px 0;
  }
  :global(.card > :last-child) {
    margin-bottom: 0;
  }
  :global(table) {
    width: 100%;
    border-collapse: collapse;
    font-size: 14px;
    margin: 12px 0;
    background: var(--superficie);
    border: 1px solid var(--linha);
    border-radius: 16px;
    overflow: hidden;
  }
  :global(th),
  :global(td) {
    text-align: left;
    vertical-align: top;
    padding: 12px;
    border-bottom: 1px solid var(--linha);
  }
  :global(tr:last-child td) {
    border-bottom: 0;
  }
  :global(th) {
    color: var(--texto-suave);
    font-weight: 600;
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 0.08em;
  }
  header,
  main,
  footer {
    max-width: 760px;
    margin: 0 auto;
    padding: 0 20px;
  }
  header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding-top: 28px;
    padding-bottom: 28px;
  }
  .brand {
    display: flex;
  }
  nav {
    display: flex;
    gap: 20px;
  }
  nav a {
    color: var(--texto-suave);
    text-decoration: none;
    font-weight: 500;
    font-size: 15px;
  }
  nav a[aria-current="page"] {
    color: var(--texto);
    box-shadow: inset 0 -2px var(--vermelho);
  }
  main {
    padding-bottom: 48px;
  }
  footer {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 20px;
    border-top: 1px solid var(--linha);
    padding-top: 24px;
    padding-bottom: 40px;
    color: var(--texto-suave);
    font-size: 14px;
  }
  footer a {
    color: var(--texto-suave);
  }
</style>
