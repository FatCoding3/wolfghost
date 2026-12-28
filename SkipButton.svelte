<script lang="ts">
  import {ui,t,toggleSkip} from './session.svelte'
  let s=$derived(ui.view)
</script>

{#if s.canSkip}
<button id="skip" aria-label={t(s.skipping?'Undo skip':'Skip')} aria-keyshortcuts="S" aria-pressed={s.skipping} disabled={!ui.seconds} onclick={toggleSkip}>
  <svg viewBox="0 0 18 16" aria-hidden="true" fill="currentColor">
    {#if s.skipping}
      <path d="m2 8 5 5 9-10" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    {:else}
      <path d="M1 2v12l8-6zm8 0v12l8-6z"/>
    {/if}
  </svg>
</button>
{/if}

<style>
  #skip{display:grid;place-items:center;width:44px;height:44px;padding:0;border-radius:50%;border-color:#ffda9d70;color:#ffe1af}
  #skip[aria-pressed=true]{color:#aff2d1;border-color:#80d4ac;background:#112d30ed}
  svg{width:21px;margin:0;color:inherit}
</style>
