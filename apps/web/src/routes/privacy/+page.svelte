<script lang="ts">
  import Mail from "#lib/Mail.svelte";
  import { controller, owner } from "#lib/owner.ts";
</script>

<svelte:head>
  <title>Política de Privacidade · Rigor</title>
  <meta name="description" content="Como o Rigor coleta, usa e protege seus dados, conforme a LGPD." />
</svelte:head>

<h1>Política de Privacidade</h1>
<p class="muted">Atualizada em {owner.updated}.</p>

<p>Esta política explica quais dados o app <strong>Rigor</strong> coleta, para que usa, com quem compartilha e como você controla tudo isso. Ela segue a Lei Geral de Proteção de Dados (Lei 13.709/2018, “LGPD”).</p>

<h2>1. Quem é o responsável</h2>
<p>O controlador dos dados é {controller}.</p>
<p>Encarregado pelo tratamento de dados (DPO): {owner.dpo}, <Mail to={owner.privacyEmail} />.</p>

<h2>2. Dados que coletamos</h2>
<table>
<thead>
<tr><th>Dado</th><th>Quando</th></tr>
</thead>
<tbody>
<tr><td>E-mail e identificador de login (Apple ou Google)</td><td>Ao criar a conta</td></tr>
<tr><td>Perfil de treino: idade, sexo, altura, peso, experiência, objetivo, dias e tempo disponíveis, equipamentos e academias</td><td>No questionário inicial e no Perfil</td></tr>
<tr><td>Treinos: exercícios, cargas, repetições, esforço, cardio e mobilidade, atividades fora do plano</td><td>Quando você registra</td></tr>
<tr><td><strong>Dados de saúde</strong>: peso ao longo do tempo, medidas, lesões e dores, alimentação, água, suplementos</td><td>Só quando você registra e depois do seu consentimento</td></tr>
<tr><td>Fotos de progresso</td><td>Só se você adicionar, com consentimento</td></tr>
<tr><td>Fotos de refeições e de equipamentos</td><td>Só quando você usa esses recursos</td></tr>
<tr><td>Localização aproximada</td><td>Só se você pedir para encontrar academias próximas; não usamos localização em segundo plano</td></tr>
<tr><td>Status da assinatura</td><td>Ao assinar ou restaurar uma compra. O pagamento é feito pela Apple ou pelo Google; não recebemos dados do seu cartão</td></tr>
<tr><td>Dados técnicos: token de notificação, idioma, fuso horário, versão do app, registros de erro</td><td>Durante o uso</td></tr>
</tbody>
</table>
<p>Dados de saúde são <strong>dados pessoais sensíveis</strong> (LGPD, art. 5º, II). Nós os tratamos só com o seu consentimento específico.</p>

<h2>3. Para que usamos e com qual base legal</h2>
<table>
<thead>
<tr><th>Finalidade</th><th>Base legal</th></tr>
</thead>
<tbody>
<tr><td>Criar e manter sua conta, montar seu plano de treino e alimentação, registrar seu progresso</td><td>Execução de contrato (art. 7º, V)</td></tr>
<tr><td>Usar dados de saúde (peso, medidas, lesões, alimentação, água, suplementos, fotos de progresso)</td><td>Consentimento específico e destacado (art. 11, I)</td></tr>
<tr><td>Análise automática de fotos de refeições e de equipamentos</td><td>Consentimento (art. 7º, I e art. 11, I)</td></tr>
<tr><td>Lembretes e notificações</td><td>Consentimento, dado na permissão do aparelho</td></tr>
<tr><td>Segurança, prevenção a fraudes e correção de erros</td><td>Legítimo interesse (art. 7º, IX)</td></tr>
<tr><td>Cumprir obrigações legais e responder a autoridades</td><td>Obrigação legal (art. 7º, II)</td></tr>
</tbody>
</table>
<p>Não vendemos seus dados, não mostramos anúncios e não rastreamos você em outros apps ou sites.</p>

<h2>4. Análise automática e decisões do app</h2>
<p>Cargas, séries e metas de calorias são calculadas por regras fixas e publicadas na tela de Metodologia do app, a partir dos dados que você informou.</p>
<p>Quando você envia a foto de uma refeição ou de um equipamento, ela é analisada por um serviço de inteligência artificial (OpenAI). Também usamos esse serviço para redigir alguns textos do app. Enviamos só o necessário: a imagem ou os números do treino, <strong>sem seu nome, e-mail ou rosto</strong>. Fotos de progresso nunca são enviadas para esse serviço. Você pode revogar esse consentimento em Perfil › Minha conta › Privacidade e consentimentos.</p>
<p>Você pode pedir a revisão de qualquer decisão tomada só por tratamento automatizado (art. 20) pelo e-mail <Mail to={owner.privacyEmail} />.</p>

<h2>5. Com quem compartilhamos</h2>
<p>Compartilhamos dados só com prestadores que operam o serviço em nosso nome (operadores), sob contrato e só para as finalidades acima:</p>
<table>
<thead>
<tr><th>Operador</th><th>Para quê</th><th>País</th></tr>
</thead>
<tbody>
<tr><td>Supabase</td><td>Banco de dados, login e armazenamento de fotos</td><td>EUA ou outro país da região escolhida</td></tr>
<tr><td>OpenAI</td><td>Análise de fotos de refeições e equipamentos; redação de textos</td><td>EUA</td></tr>
<tr><td>RevenueCat</td><td>Gestão da assinatura</td><td>EUA</td></tr>
<tr><td>Apple e Google</td><td>Login e pagamentos da assinatura</td><td>EUA</td></tr>
<tr><td>Expo (650 Industries)</td><td>Envio de notificações e atualizações do app</td><td>EUA</td></tr>
<tr><td>Resend</td><td>Envio de e-mails (código de acesso, exportação de dados)</td><td>EUA</td></tr>
<tr><td>Sentry e PostHog</td><td>Registro de erros e estatísticas de uso, sem dados de saúde</td><td>EUA</td></tr>
<tr><td>Provedor de hospedagem da API</td><td>Servidores que rodam o Rigor</td><td>Conforme contratado</td></tr>
</tbody>
</table>
<p>Ao ler um código de barras, consultamos a base pública Open Food Facts só com o número do código, sem nenhum dado seu.</p>
<p>Também podemos compartilhar dados quando a lei exigir ou por ordem de autoridade competente.</p>

<h2>6. Transferência internacional</h2>
<p>Alguns operadores ficam fora do Brasil, principalmente nos EUA. Essas transferências seguem o art. 33 da LGPD, com cláusulas contratuais e medidas de segurança equivalentes às exigidas no Brasil.</p>

<h2>7. Por quanto tempo guardamos</h2>
<ul>
<li>Enquanto sua conta existir.</li>
<li>Ao excluir a conta, apagamos seus dados em até 7 dias. Cópias de segurança são substituídas no ciclo normal do provedor.</li>
<li>Ao revogar um consentimento, apagamos os dados daquela finalidade.</li>
<li>Registros técnicos (logs) ficam por até 30 dias e não contêm dados de saúde.</li>
<li>Podemos manter o mínimo necessário para cumprir obrigações legais, pelo prazo da lei.</li>
</ul>

<h2>8. Seus direitos</h2>
<p>Pela LGPD (art. 18), você pode a qualquer momento:</p>
<ul>
<li>confirmar se tratamos seus dados e acessá-los;</li>
<li>corrigir dados incompletos ou errados (pelas telas de edição do app);</li>
<li><strong>exportar</strong> seus dados (Perfil › Minha conta › Exportar meus dados);</li>
<li><strong>excluir</strong> sua conta e seus dados (Perfil › Minha conta › Excluir conta);</li>
<li><strong>revogar</strong> consentimentos (Perfil › Minha conta › Privacidade e consentimentos);</li>
<li>pedir anonimização, bloqueio ou eliminação de dados desnecessários;</li>
<li>saber com quem compartilhamos seus dados;</li>
<li>reclamar à Autoridade Nacional de Proteção de Dados (ANPD).</li>
</ul>
<p>Para qualquer pedido, escreva para <Mail to={owner.privacyEmail} />. Respondemos em até 15 dias.</p>

<h2>9. Segurança</h2>
<p>Usamos conexão criptografada (HTTPS), controle de acesso por usuário em todas as tabelas e armazenamento privado das fotos. Removemos a localização das fotos antes do envio. Nenhuma medida é infalível; se houver um incidente relevante, avisaremos você e a ANPD.</p>

<h2>10. Idade mínima</h2>
<p>O Rigor é destinado a pessoas com <strong>16 anos ou mais</strong>. Metas de perda de peso e o catálogo informativo de suplementos são exibidos só para maiores de 18 anos.</p>

<h2>11. Saúde</h2>
<p>O Rigor não substitui avaliação médica, nutricional ou de educação física. Procure um profissional antes de começar, principalmente se tiver alguma condição de saúde, lesão ou estiver grávida.</p>

<h2>12. Mudanças nesta política</h2>
<p>Se mudarmos algo importante, avisaremos no app antes de a mudança valer. A data no topo mostra a versão em vigor.</p>
