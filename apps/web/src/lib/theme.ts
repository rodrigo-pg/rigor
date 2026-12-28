import { tokens } from "@rigor/design-tokens";

/**
 * CSS custom properties from the shared design tokens: dark by default
 * (the app's theme), light when the system asks for it.
 */
const vars = (theme: "dark" | "light") =>
  tokens.color.tokens
    .map((token) => `--${token.name}:${token.value[theme]};`)
    .join("");
export const themeCss = `:root{${vars("dark")}}@media (prefers-color-scheme: light){:root{${vars("light")}}}`;
