<script lang="ts">
  import {onMount} from 'svelte'
  import {normalizeCode} from './room'
  import {t,ui} from './session.svelte'
  import {invitation,openInvitation,stopInvitation} from './invitation.svelte'
  const host=ui.hosting
  let password=$state('')
  let code=$state('')
  let box=$state<HTMLInputElement>()
  let copied=$state('')
  async function copy(){
    try{await navigator.clipboard.writeText(invitation.code);copied=t('Copied')}
    catch{box?.select();copied=t('Copy selected text manually')}
  }
  onMount(()=>{
    box?.focus()
    return ()=>{if(!host||invitation.status!=='ready')stopInvitation()}
  })
</script>
<h2>{t(host?'Invite player':'Join game')}</h2>
{#if invitation.status==='opening'}
  <p role="status">{t('Preparing connection…')}</p>
{:else if invitation.status==='ready'}
  <label for="code">{t('Room code')}</label>
  <input id="code" bind:this={box} value={invitation.code} readonly onclick={()=>box?.select()}/>
  <button class="gold" onclick={copy}>{copied||t('Copy code')}</button>
  <p class="note">{t('Anyone with this code can join until you disconnect.')}</p>
{:else if invitation.status==='input'}
  <form onsubmit={e=>{e.preventDefault();copied='';void openInvitation(password,code);password=''}}>
    {#if host}
      <label for="relay">{t('Group password')}</label>
      <input id="relay" bind:this={box} type="password" autocomplete="off" maxlength="128" required bind:value={password}/>
    {:else}
      <label for="code">{t('Room code')}</label>
      <input id="code" bind:this={box} bind:value={code} maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABC234"/>
    {/if}
    <div class="actions">
      <button class="gold" disabled={host?!password.trim():!normalizeCode(code)}>{t(host?'Invite player':'Connect')}</button>
      {#if !host}
        <button type="button" disabled={!normalizeCode(code)} onclick={()=>openInvitation('',code,true)}>{t('Enter waiting room')}</button>
      {/if}
    </div>
  </form>
{:else if invitation.status==='waiting'}
  <p>{t('Room code')} · <strong>{invitation.code}</strong></p>
  <p role="status">{t('Connecting…')}</p>
  {#if invitation.position}
    <p>{t('Your position · {name}',String(invitation.position))}</p>

  {/if}
{:else}
  <p role="status">{t('Connecting…')}</p>
{/if}
<style>
  .actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}
  .actions button{flex:auto}
  #code{text-align:center;letter-spacing:.18em;font:bold 24px monospace;text-transform:uppercase;color:#ffda9d}
</style>
