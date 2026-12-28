<script lang="ts">
  import {t,ui,accept} from './session.svelte'
  let box=$state<HTMLTextAreaElement>()
  let copied=$state('')
  async function copy(){
    box?.select()
    try{await navigator.clipboard.writeText(ui.code);copied=t('Copied')}
    catch{copied=t('Copy selected text manually')}
  }
</script>
<h2>{t(ui.hosting?'Invite player':'Join game')}</h2>
{#if ui.step==='input'||ui.step==='output'}
  <label for="code">
    {#if ui.step==='input'}
      {t(ui.hosting?'Paste the answer from your friend.':'Paste the invitation from your host.')}
    {:else}
      {t(ui.hosting?'Send this invitation to one friend.':'Send this answer to the host. Keep this window open until you join.')}
    {/if}
  </label>
  <textarea id="code" bind:this={box} bind:value={ui.code} readonly={ui.step==='output'} rows="4" spellcheck="false"></textarea>
  {#if ui.step==='input'}
    <button class="gold" id="next" disabled={!ui.code.trim()} onclick={accept}>{t('Connect')}</button>
  {:else}
    <button id="next" class="gold" onclick={copy}>{copied||t('Copy code')}</button>
    {#if ui.hosting}
      <button onclick={()=>{ui.code='';ui.step='input'}}>{t('Enter answer')}</button>
    {/if}
  {/if}
{:else if ui.step!=='failed'}
  <p role="status">{t(ui.step==='preparing'?'Preparing connection…':'Connecting… If this stalls, try the same Wi-Fi network.')}</p>
{/if}
<p class="note">{t('Direct WebRTC works best on the same Wi-Fi. Share codes only with trusted players. They contain network details. The host can see roles and receives all voice streams.')}</p>
