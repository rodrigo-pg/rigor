# 0008 — Site público em SvelteKit (`apps/web`)

**Estado:** Aceito.

## Contexto

As lojas exigem páginas públicas: Política de Privacidade, Termos de Uso, Suporte e, no Google Play, uma página de exclusão de conta. O app também precisa desses links (`EXPO_PUBLIC_PRIVACY_URL` e `EXPO_PUBLIC_TERMS_URL`) no paywall e em Criar conta. Servir HTML pela API misturaria conteúdo institucional com o contrato da API e prenderia o site ao deploy do backend.

## Decisão

- Novo app `apps/web` com **SvelteKit 3** (Svelte 5) e `@sveltejs/adapter-static`: todas as páginas são pré-renderizadas no build; não há servidor de aplicação.
- Rotas em inglês: `/privacy`, `/terms`, `/support`, `/delete-account` e `/`. Conteúdo em pt-BR por enquanto.
- Identidade visual da marca: cores de `packages/design-tokens` viram variáveis CSS (tema escuro padrão, claro pelo sistema), fontes Barlow Condensed e Inter do mesmo pacote, logos de `docs/design/marca/logos`.
- Dados do controlador e e-mails de contato ficam em um só lugar: `apps/web/src/lib/owner.ts`.
- Deploy: `apps/web/Dockerfile` (build com Bun, nginx servindo os arquivos estáticos na porta 8080). No Coolify: Base Directory `/`, Dockerfile `/apps/web/Dockerfile`, domínio `userigor.xyz`.
- Typecheck com `svelte-check` dentro do `turbo typecheck`. O Biome ignora `*.svelte` (suporte ainda parcial).

## Consequências

O site é independente da API e pode crescer (landing page, blog) sem tocar no backend. Mudou um texto legal: novo deploy do `apps/web`, sem build do app. O app continua lendo as URLs das variáveis `EXPO_PUBLIC_*`, então trocar de domínio não exige build, só `eas update`.
