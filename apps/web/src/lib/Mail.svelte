<script lang="ts">
  let { to }: { to: string } = $props();
</script>

<a href={`mailto:${to}`}>{to}</a>
