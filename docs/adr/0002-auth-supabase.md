# 0002 — Supabase Auth com JWT validado na API

**Estado:** Aceito.

## Contexto

A pessoa pode começar sem cadastro e depois vincular uma conta, sem copiar dados por meio de um cliente não confiável.

## Decisão

Usar Supabase Auth como autoridade de identidade. A API valida assinatura, emissor, audiência e expiração; aceita JWKS ou o segredo legado explicitamente configurado. O `sub` passa a identificar a pessoa nas operações, e as ações exclusivas de conta usam guarda de registro. A transferência requer prova válida das duas identidades.

## Consequências

Rotas filtram dados pelo usuário autenticado. RLS e ausência de privilégios de cliente nas tabelas de serviço protegem o acesso direto. Credenciais administrativas ficam exclusivamente no servidor. O bloqueio no banco para contas em exclusão impede que um JWT ainda válido recrie o cadastro.
