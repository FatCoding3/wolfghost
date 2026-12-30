<script lang="ts">
  import {t,show,panelKeys} from './session.svelte'
  let {lobby}:{lobby:boolean}=$props()
</script>

<button id="deck" aria-label={t('Deck')} aria-keyshortcuts={panelKeys.deck} aria-haspopup="dialog" onclick={()=>show('deck')}>
  <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round">
    <path d="M6 19 2 5l10-3 1 3"/><rect x="8" y="5" width="13" height="17" rx="2"/>
    <path d="m14.5 9 3 4.5-3 4.5-3-4.5z" fill="currentColor"/>
  </svg>
</button>
{#if !lobby}
  <button id="history" aria-label={t('eventHistory')} aria-keyshortcuts={panelKeys.history} aria-haspopup="dialog" onclick={()=>show('history')}>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M3 4v5h5M3.5 9a9 9 0 1 1 .2 7M12 7v5l4 2"/>
    </svg>
  </button>
{/if}

<style>
  button{width:var(--bar-size);height:var(--bar-size);padding:0;border-radius:50%;display:grid;place-items:center}
  svg{width:21px;margin:0;color:inherit}
  @media(max-width:700px),(max-height:550px){svg{width:17px}}
</style>
