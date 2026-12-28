<script lang="ts">
  import Mail from "#lib/Mail.svelte";
  import { owner } from "#lib/owner.ts";
</script>

<svelte:head>
  <title>Excluir conta · Rigor</title>
  <meta name="description" content="Como excluir sua conta e seus dados do Rigor." />
</svelte:head>

<h1>Excluir sua conta do Rigor</h1>
<h2>Pelo app (mais rápido)</h2>
<ol>
<li>Abra o Rigor e vá em <strong>Perfil › Minha conta</strong>.</li>
<li>Toque em <strong>Excluir conta</strong>, digite EXCLUIR e confirme.</li>
</ol>
<h2>Sem acesso ao app</h2>
<p>Envie um e-mail para <Mail to={owner.privacyEmail} /> a partir do endereço da sua conta, com o assunto “Excluir conta”. Se você entrou com Apple ou Google, informe o e-mail exibido no login.</p>
<h2>O que é apagado</h2>
<p>Conta, perfil, treinos, alimentação, medidas, fotos e consentimentos, em até 7 dias. Cópias de segurança são substituídas no ciclo normal do provedor. Excluir a conta <strong>não cancela a assinatura</strong> na loja; cancele em Ajustes › seu nome › Assinaturas (iPhone) ou no Google Play.</p>
