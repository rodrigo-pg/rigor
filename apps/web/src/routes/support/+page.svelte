<script lang="ts">
  import Mail from "#lib/Mail.svelte";
  import { owner } from "#lib/owner.ts";
</script>

<svelte:head>
  <title>Suporte · Rigor</title>
  <meta name="description" content="Ajuda com assinatura, conta e dados do app Rigor." />
</svelte:head>

<h1>Suporte</h1>
<p>Fale com a gente: <Mail to={owner.supportEmail} />. Respondemos em até 2 dias úteis.</p>

<h2>Assinatura</h2>
<div class="card">
<p><strong>Como cancelo?</strong><br>No iPhone: Ajustes › seu nome › Assinaturas › Rigor › Cancelar assinatura. No Android: Google Play › Pagamentos e assinaturas › Assinaturas. O acesso continua até o fim do período pago.</p>
<p><strong>Troquei de aparelho e o app pede para assinar de novo.</strong><br>Na tela de assinatura, toque em <em>Restaurar compras</em> usando a mesma conta da loja em que você assinou.</p>
<p><strong>Quero um reembolso.</strong><br>Reembolsos são feitos pela loja: na Apple, em <a href="https://reportaproblem.apple.com">reportaproblem.apple.com</a>; no Google Play, pela página de pedidos.</p>
</div>

<h2>Conta e dados</h2>
<div class="card">
<p><strong>Como excluo minha conta?</strong><br>No app: Perfil › Minha conta › Excluir conta. Seus dados são apagados em até 7 dias. Sem acesso ao app? Veja <a href="/delete-account">como pedir a exclusão</a>.</p>
<p><strong>Como baixo meus dados?</strong><br>Perfil › Minha conta › Exportar meus dados. Você recebe um arquivo com tudo o que registrou.</p>
<p><strong>Como desligo o uso de dados de saúde ou a análise de fotos?</strong><br>Perfil › Minha conta › Privacidade e consentimentos. Ao revogar, o recurso é desligado e os dados daquela finalidade são apagados.</p>
<p><strong>Privacidade e LGPD</strong><br>Pedidos sobre seus dados: <Mail to={owner.privacyEmail} />. Leia a <a href="/privacy">Política de Privacidade</a>.</p>
</div>

<h2>Treino e alimentação</h2>
<div class="card">
<p><strong>Como o Rigor decide minhas cargas e calorias?</strong><br>Por regras fixas baseadas em estudos, descritas na tela de Metodologia do app. Você pode ajustar a carga de qualquer série.</p>
<p><strong>Senti dor durante o treino.</strong><br>Pare o exercício. Se marcou uma lesão no app, use o check-in de lesão no Perfil para adaptar o treino. Se a dor persistir, procure um profissional de saúde.</p>
</div>

<p class="muted"><a href="/terms">Termos de Uso</a> · <a href="/privacy">Política de Privacidade</a></p>
