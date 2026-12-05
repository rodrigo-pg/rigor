export const methodology = [
  [
    "volume",
    "Volume semanal",
    "Mais séries por músculo, até certo ponto, tendem a dar mais hipertrofia.",
    "Schoenfeld, Ogborn & Krieger · J Sports Sci, 2017",
    "10.1080/02640414.2016.1210197",
    "O plano organiza o volume da semana em séries de trabalho.",
  ],
  [
    "frequencia",
    "Frequência",
    "Distribuir o volume em mais dias evita treinos muito longos.",
    "Schoenfeld et al. · J Sports Sci, 2019",
    "10.1080/02640414.2018.1555906",
    "A divisão segue os dias que você tem disponíveis.",
  ],
  [
    "carga",
    "Carga e repetições",
    "Força pede carga alta; hipertrofia acontece numa faixa ampla.",
    "Schoenfeld et al. · J Strength Cond Res, 2017",
    "10.1519/JSC.0000000000002200",
    "As repetições são escolhidas em função do seu objetivo.",
  ],
  [
    "esforco",
    "Esforço (Fácil, Ideal, Difícil)",
    "Repetições na reserva ajudam a avaliar a série.",
    "Helms et al. · Strength Cond J, 2016",
    "10.1519/SSC.0000000000000218",
    "Após cada exercício, diga quantas repetições ainda conseguiria fazer.",
  ],
  [
    "falha",
    "Sem ir à falha toda série",
    "Ir até a falha não é requisito para ganho de massa.",
    "Refalo et al. · Sports Med, 2023",
    "10.1007/s40279-022-01784-y",
    "Começamos com margem para você ajustar a carga com controle.",
  ],
  [
    "proteina",
    "Proteína",
    "A ingestão de proteína influencia o ganho de massa magra.",
    "Morton et al. · Br J Sports Med, 2018",
    "10.1136/bjsports-2017-097608",
    "O estudo é uma referência geral, não uma prescrição individual.",
  ],
] as const;

export const methodologyStudies = methodology.map(
  ([slug, title, summary, citation, doi, application]) => ({
    slug,
    title,
    summary,
    citation,
    doi,
    application,
  }),
);
