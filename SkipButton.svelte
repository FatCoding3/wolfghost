<script lang="ts">
  import {ui,t,toggleSkip} from './session.svelte'
  let s=$derived(ui.view)
</script>

{#if s.canSkip}
<button id="skip" aria-keyshortcuts="S" aria-pressed={s.skipping} disabled={!ui.seconds} onclick={toggleSkip}>
  <svg viewBox="0 0 18 16" aria-hidden="true" fill="currentColor">
    {#if s.skipping}
      <path d="m2 8 5 5 9-10" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    {:else}
      <path d="M1 2v12l8-6zm8 0v12l8-6z"/>
    {/if}
  </svg>
  {t(s.skipping?'Undo skip':'Skip')}
</button>
{/if}

<style>
  #skip{display:inline-flex;align-items:center;justify-content:center;margin:9px 0 0;padding:6px 11px;min-height:34px;
    border-radius:20px;border-color:#ffda9d70;background:#10192de8;color:#ffe1af;font-size:13px;vertical-align:middle}
  #skip:hover{border-color:#ffda9d}
  #skip[aria-pressed=true]{color:#aff2d1;border-color:#80d4ac;background:#112d30ed}
  svg{width:15px;margin:0 6px 0 0;color:inherit}
</style>
