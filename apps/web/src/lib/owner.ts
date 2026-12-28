/**
 * Who is responsible for the data (LGPD controller) and the contact
 * addresses shown on every page. Fill the bracketed fields before publishing.
 */
export const owner = {
  /** Person or company responsible for the data. */
  name: "[NOME COMPLETO OU RAZÃO SOCIAL]",
  /** CPF or CNPJ (a CNPJ is recommended for a published app). */
  document: "[CPF OU CNPJ]",
  city: "[CIDADE/UF]",
  /** Data protection officer (encarregado, LGPD art. 41). */
  dpo: "[NOME DO ENCARREGADO]",
  privacyEmail: "privacidade@userigor.xyz",
  supportEmail: "suporte@userigor.xyz",
  updated: "28 de dezembro de 2026",
};
export const controller = `${owner.name} (${owner.document}), ${owner.city}`;
