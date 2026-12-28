<script lang="ts">
  import Mail from "#lib/Mail.svelte";
  import { controller, owner } from "#lib/owner.ts";
</script>

<svelte:head>
  <title>Termos de Uso · Rigor</title>
  <meta name="description" content="Regras de uso e da assinatura do app Rigor." />
</svelte:head>

<h1>Termos de Uso</h1>
<p class="muted">Atualizados em {owner.updated}.</p>

<p>Estes termos regem o uso do app <strong>Rigor</strong>, oferecido por {controller}. Ao criar uma conta ou assinar, você concorda com eles e com a <a href="/privacy">Política de Privacidade</a>.</p>

<h2>1. O serviço</h2>
<p>O Rigor monta e ajusta planos de treino e de alimentação a partir dos dados que você informa e registra seus treinos, refeições e progresso. As cargas, séries e metas de calorias seguem regras descritas na tela de Metodologia.</p>

<h2>2. Não é aconselhamento médico</h2>
<p>O conteúdo do Rigor é informativo e não substitui médico, nutricionista ou profissional de educação física. Consulte um profissional antes de começar ou mudar sua rotina de exercícios ou alimentação. Pare o exercício se sentir dor, tontura, falta de ar ou mal-estar. O catálogo de suplementos é educativo e não é uma recomendação de uso.</p>

<h2>3. Quem pode usar</h2>
<p>Você precisa ter 16 anos ou mais. Algumas funções são só para maiores de 18 anos. Você é responsável pela veracidade dos dados que informa e pela segurança do acesso à sua conta.</p>

<h2>4. Assinatura</h2>
<ul>
<li>O acesso ao Rigor exige uma assinatura paga, cobrada pela Apple (App Store) ou pelo Google (Google Play), na sua conta da loja.</li>
<li>Preço e período aparecem antes da compra. A assinatura <strong>renova automaticamente</strong> pelo mesmo período, a menos que seja cancelada até 24 horas antes do fim do período atual.</li>
<li>Para cancelar: no iPhone, Ajustes › seu nome › Assinaturas; no Android, Google Play › Pagamentos e assinaturas. O acesso continua até o fim do período já pago.</li>
<li>Reembolsos seguem as regras da loja em que você comprou. Seu direito de arrependimento previsto no Código de Defesa do Consumidor é preservado.</li>
<li>Excluir o app ou a conta não cancela a assinatura na loja.</li>
</ul>

<h2>5. Uso aceitável</h2>
<p>Não use o Rigor para atividades ilegais, não tente acessar dados de outras pessoas, não sobrecarregue nem tente burlar o serviço e não envie conteúdo ofensivo ou de terceiros sem autorização.</p>

<h2>6. Seu conteúdo</h2>
<p>Os dados e as fotos que você registra continuam sendo seus. Você nos autoriza a tratá-los só para prestar o serviço, conforme a Política de Privacidade. Você pode exportá-los ou excluí-los a qualquer momento no app.</p>

<h2>7. Propriedade intelectual</h2>
<p>A marca, o app, os textos, os planos e a metodologia do Rigor são protegidos. Você recebe uma licença pessoal, não exclusiva e intransferível para usar o app enquanto tiver uma conta ativa.</p>

<h2>8. Disponibilidade e mudanças</h2>
<p>Trabalhamos para manter o serviço disponível, mas podem ocorrer interrupções para manutenção ou por falhas de terceiros. Podemos melhorar, mudar ou remover funções; mudanças relevantes nestes termos serão avisadas no app.</p>

<h2>9. Responsabilidade</h2>
<p>Na extensão permitida pela lei, o Rigor não responde por lesões ou danos decorrentes do uso do app em desacordo com estes termos ou com as orientações de um profissional, nem por dados incorretos informados por você. Nada aqui limita direitos garantidos pelo Código de Defesa do Consumidor.</p>

<h2>10. Encerramento</h2>
<p>Você pode excluir sua conta a qualquer momento em Perfil › Minha conta › Excluir conta. Podemos suspender contas que violem estes termos, avisando o motivo.</p>

<h2>11. Lei e foro</h2>
<p>Estes termos seguem as leis do Brasil. Fica eleito o foro do seu domicílio.</p>

<h2>12. Contato</h2>
<p><Mail to={owner.supportEmail} /></p>

<p class="muted">Para compras na App Store também vale o <a href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/">Contrato de Licença de Usuário Final padrão da Apple</a>, no que não conflitar com estes termos.</p>
