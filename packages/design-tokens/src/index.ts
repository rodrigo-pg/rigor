import tokens from "./tokens.json";

export { tokens };
export type Theme = "dark" | "light";
const names = {
  background: "fundo",
  surface: "superficie",
  raised: "superficie-2",
  border: "linha",
  text: "texto",
  muted: "texto-suave",
  primary: "vermelho",
  onPrimary: "sobre-vermelho",
  accent: "vermelho-texto",
  dangerSurface: "vermelho-suave",
  ice: "gelo",
  iceSurface: "gelo-suave",
  success: "sucesso",
  warning: "atencao",
} as const;
export type Color = keyof typeof names;
export function palette(theme: Theme): Record<Color, string> {
  return Object.fromEntries(
    Object.entries(names).map(([key, name]) => {
      const token = tokens.color.tokens.find((value) => value.name === name);
      if (!token) throw new Error(`Token não encontrado: ${name}`);
      return [key, token.value[theme]];
    }),
  ) as Record<Color, string>;
}
export const fonts = {
  regular: "Inter400",
  medium: "Inter500",
  semibold: "Inter600",
  display: "Barlow700",
  displayMedium: "Barlow600",
} as const;
