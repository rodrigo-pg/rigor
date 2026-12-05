# Rigor

Diário de musculação. Este repositório contém uma **prévia funcional**, ainda não a v1 completa descrita em [`docs/`](docs/README.md).

## Rodar a prévia local

Requer Bun 1.4 e Node.js compatível com o Expo SDK 58.

```sh
bun install --frozen-lockfile
cd apps/mobile
bun run web
```

Sem variáveis `EXPO_PUBLIC_*`, a prévia roda sem conta: responda ao onboarding, abra **Salvar plano e começar → Continuar na prévia local** e registre o primeiro treino. Dados da prévia ficam neste navegador/aparelho, não são enviados e não são migrados para uma conta. Use dados de teste nesta versão.

Para rodar em iOS ou Android, gere um development build (`bunx expo run:ios` ou `bunx expo run:android`, a partir de `apps/mobile`) e use `bun run dev:mobile` na raiz. Expo Go não inclui o MMKV da aplicação.

## Conectar a API

1. Use um projeto Supabase de teste com login anônimo habilitado e template de e-mail de OTP (`{{ .Token }}`). A autenticação exploratória não substitui a configuração de privacidade e publicação.
2. Copie `apps/api/.env.example` para `apps/api/.env` e configure Postgres e Supabase. Aplique as migrações: `bun run db:migrate` e carregue a TACO com `bun run db:seed`.
3. Execute `bun run dev:api` e, em outro terminal, `bun --cwd apps/api worker` para processar assinaturas, resumos de treino e lembretes. Para enviar push, defina `PUSH_ENABLED=true` (e, se usar segurança de push no Expo, `EXPO_ACCESS_TOKEN`) e ative os lembretes em **Perfil → Minha conta** num development build ou na build `preview`. `GET /health` verifica se o HTTP está respondendo; `/docs` fica habilitado fora de produção.
4. Copie `apps/mobile/.env.example` para `apps/mobile/.env`, configure endereço acessível pelo aparelho, URL do Supabase e a chave pública. Reinicie o Metro. Nesse modo, o app usa identidade anônima para gerar o plano, e-mail OTP para registrar/vincular a conta, e Eden Treaty para sincronizar as séries.

Usar a URL direta apenas para a migração. Em staging, configure o usuário de banco exclusivo da API para acesso às tabelas com RLS e não use as credenciais de migração como credenciais do servidor. Não colocar chaves privadas no app.

## Assinatura, alimentação e resumo por IA

- As compras usam o offering atual do RevenueCat com pacotes anual/mensal e entitlement `premium`. Configure as chaves públicas no app e a chave privada no servidor. Configure o webhook `/v1/billing/webhooks/revenuecat` com o valor exato de `REVENUECAT_WEBHOOK_AUTH`. Ative `BILLING_ENFORCE_QUOTA=true` somente após testar compra e restauração no sandbox das duas lojas.
- Em **Hoje → Alimentação**, configure metas, monte o cardápio do dia, confira a lista de compras e registre as refeições. No app conectado, a busca por código de barras consulta o Open Food Facts. É possível apagar seus dados de alimentação. As estimativas são para adultos e ainda precisam de validação profissional para lançamento.
- Em **Social → Feed**, publique texto e anexe um treino concluído a um grupo privado. No resumo de treino, **Compartilhar treino** abre o editor de cards. As fotos usadas no editor não são enviadas à API. Para o botão "Postar no Instagram Stories", defina `EXPO_PUBLIC_META_APP_ID` (ID do app na Meta) e gere uma nova build. O responsável pelo grupo pode revisar denúncias no menu do desafio. Para habilitar a triagem automática de texto, configure `OPENAI_API_KEY` e `OPENAI_MODEL_MODERATION` na API.
- Para habilitar o resumo opcional por IA, configure `OPENAI_API_KEY` e `OPENAI_MODEL_TEXT` na API. O resumo determinístico continua disponível sem chave ou em caso de falha. A leitura de refeições por foto também precisa de `OPENAI_MODEL_VISION` e de uma conta Premium.
- Apple e Google usam um development build e provedores configurados no Supabase. Configure os IDs do Google no `.env` mobile e as chaves de troca/revogação Apple apenas na API, conforme os arquivos `.env.example`. A exclusão no app requer `SUPABASE_SERVICE_ROLE_KEY` na API. A mesma chave habilita fotos privadas: a migração cria o bucket `progress-photos` no Supabase; execute também o worker para limpar envios incompletos.

## Verificar

```sh
bun run check
bun test
TEST_DATABASE_URL=postgres://postgres:postgres@localhost:5432/rigor_test bun test
```

Use um banco descartável para os testes de integração: eles aplicam migração e escrevem registros. Sem `TEST_DATABASE_URL`, a suíte Postgres é pulada.

Consulte [`docs/progresso.md`](docs/progresso.md) para escopo entregue e pendências. Esta prévia não deve ser publicada nas lojas nem usada para coletar dados reais de saúde.
