<script lang="ts">
  import {onMount} from 'svelte'
  import {count} from './match'
  import {normalizeCode} from './room'
  import {t,ui,closePanel} from './session.svelte'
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
<h2>{t(host?'Invite player':invitation.status==='waiting'?'Waiting room':'Join game')}</h2>
{#if invitation.status==='opening'}
  <p role="status">{t('Preparing connection…')}</p>
{:else if invitation.status==='ready'}
  <label for="code">{t('Room code')}</label>
  <input id="code" bind:this={box} value={invitation.code} readonly onclick={()=>box?.select()}/>
  <button onclick={copy}>{copied||t('Copy code')}</button>
  <p class="note">{t('Anyone with the code can join. Closing this window keeps the code active until you disconnect.')}</p>
  <p role="status">{t('Connected')} · {ui.view.humans.length} / {count} · {t('Waiting room')} · {invitation.waiting}</p>
{:else if invitation.status==='input'}
  <form onsubmit={e=>{e.preventDefault();copied='';void openInvitation(password,code);password=''}}>
    {#if host}
      <label for="relay">{t('Group password for private relay')}</label>
      <input id="relay" bind:this={box} type="password" autocomplete="off" maxlength="128" required bind:value={password}/>
    {:else}
      <label for="code">{t('Room code')}</label>
      <input id="code" bind:this={box} bind:value={code} maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABC234"/>
    {/if}
    <button class="gold" disabled={host?!password.trim():!normalizeCode(code)}>{t(host?'Invite player':'Connect')}</button>
  </form>
  <p class="note">{t('TURN hides your IP from other players. If unavailable, the connection stops.')}</p>
{:else if invitation.status==='waiting'}
  <p>{t('Room code')} · <strong>{invitation.code}</strong></p>
  <p role="status">{t(invitation.reason==='playing'?'Match in progress':invitation.reason==='full'?'Table full':'Connecting…')}</p>
  {#if invitation.position}
    <p>{t('Your position · {name}',String(invitation.position))}</p>
    <p class="note">{t('You will join automatically when a lobby seat opens.')}</p>
  {/if}
  <button onclick={closePanel}>{t('Leave room')}</button>
{:else}
  <p role="status">{t('Connecting…')}</p>
{/if}
<style>
  #code{text-align:center;letter-spacing:.18em;font:bold 24px monospace;text-transform:uppercase;color:#ffda9d}
</style>
