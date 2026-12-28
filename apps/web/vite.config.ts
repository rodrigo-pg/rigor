import adapter from "@sveltejs/adapter-static";
import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    // Static site: every page is prerendered to HTML at build time.
    sveltekit({
      adapter: adapter({ pages: "build", assets: "build", strict: true }),
    }),
  ],
  // Fonts come from packages/design-tokens, outside this app.
  server: { fs: { allow: ["../../packages/design-tokens"] } },
});
