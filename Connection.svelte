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
    catch{box?.select();copied=t('copySelectedTextManually')}
  }
  onMount(()=>{
    box?.focus()
    return ()=>{if(!host||invitation.status!=='ready')stopInvitation()}
  })
</script>
<h2>{t(host?'invitePlayer':'joinGame')}</h2>
{#if invitation.status==='opening'}
  <p role="status">{t('preparingConnection')}</p>
{:else if invitation.status==='ready'}
  <label for="code">{t('roomCode')}</label>
  <input id="code" bind:this={box} value={invitation.code} readonly onclick={()=>box?.select()}/>
  <button class="gold" onclick={copy}>{copied||t('copyCode')}</button>
  <p class="note">{t('anyoneWithThisCodeCanJoin')}</p>
{:else if invitation.status==='input'}
  <form onsubmit={e=>{e.preventDefault();copied='';void openInvitation(password,code);password=''}}>
    {#if host}
      <label for="relay">{t('groupPassword')}</label>
      <input id="relay" bind:this={box} type="password" autocomplete="off" maxlength="128" required bind:value={password}/>
    {:else}
      <label for="code">{t('roomCode')}</label>
      <input id="code" bind:this={box} bind:value={code} maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder={t('codeExample')}/>
    {/if}
    <div class="actions">
      <button class="gold" disabled={host?!password.trim():!normalizeCode(code)}>{t(host?'invitePlayer':'Connect')}</button>
      {#if !host}
        <button type="button" disabled={!normalizeCode(code)} onclick={()=>openInvitation('',code,true)}>{t('enterWaitingRoom')}</button>
      {/if}
    </div>
  </form>
{:else if invitation.status==='waiting'}
  <p>{t('roomCode')} · <strong>{invitation.code}</strong></p>
  <p role="status">{t('connecting')}</p>
  {#if invitation.position}
    <p>{t('yourPositionName',String(invitation.position))}</p>

  {/if}
{:else}
  <p role="status">{t('connecting')}</p>
{/if}
<style>
  .actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}
  .actions button{flex:auto}
  #code{text-align:center;letter-spacing:.18em;font:bold 24px monospace;text-transform:uppercase;color:#ffda9d}
</style>
