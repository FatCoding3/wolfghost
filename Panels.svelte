<script lang="ts">
  import {onMount} from 'svelte'
  import Decision from './Decision.svelte'
  import {t,ui,dismissPanel,secondaryLabel} from './session.svelte'
  import DeckView from './DeckView.svelte'
  import Setup from "./Setup.svelte"
  import History from './History.svelte'
  import Help from './Help.svelte'
  import Profile from './Profile.svelte'
  import Results from './Results.svelte'
  import RoleReveal from './RoleReveal.svelte'
  import Settings from './Settings.svelte'
  import Connection from './Connection.svelte'
  const titles={results:'matchResults',history:'eventHistory',role:'yourRole',partnerRole:'loverLabel',secondaryAction:'holyWater',heal:'Witch',profile:'Character',confirm:'Confirm',ballot:'Voting',deck:'Deck',setup:"gameSettings",settings:'Settings',help:'howToPlay',disconnected:'hostDisconnected',connect:'Connect'} as const
  let panel:HTMLDialogElement
  let s=$derived(ui.view)
  let mandatory=$derived(ui.panel==='heal'||!ui.watch&&s.phase==='Reveal')
  function dismiss(e:Event){
    if(mandatory){e.preventDefault();return}
    dismissPanel()
  }
  onMount(()=>panel.showModal())
</script>
<dialog class={{results:ui.panel==='results',utility:ui.panel==='connect'||ui.panel==='disconnected'}} bind:this={panel} closedby={mandatory?'none':'closerequest'} oncancel={dismiss} aria-label={t(ui.panel==='secondaryAction'?secondaryLabel(s):ui.panel?titles[ui.panel]:'Menu')}>
  {#if ui.panel!=='results'&&ui.panel!=='confirm'&&ui.panel!=='secondaryAction'&&!mandatory}
    <button id="close" class="close" aria-label={t('Close')} onclick={dismiss}></button>
  {/if}
  {#if ui.panel==='results'}
    <Results/>
  {:else if ui.panel==='history'}
    <History/>
  {:else if ui.panel==='partnerRole'&&s.partner&&s.role!=='Undealt'}
    <RoleReveal role={s.partner.role} otherRole={s.role} partnerName={s.names[s.partner.id]}/>
  {:else if ui.panel==='role'}
    {#if s.role!=='Undealt'}<RoleReveal role={s.role} otherRole={s.partner?.role}/>{/if}
  {:else if ui.panel==='secondaryAction'||ui.panel==='confirm'||ui.panel==='ballot'||ui.panel==='heal'}
    {#key s.token}
      <Decision mode={ui.panel}/>
    {/key}
  {:else if ui.panel==='profile'}
    <Profile/>
  {:else if ui.panel==='settings'}
    <Settings/>
  {:else if ui.panel==='deck'}
    {#if ui.watch}
      <section class="deck-total">
        <h2>{t('Deck')}</h2>
        <p>{t('cardCount',String(ui.watch.cardCount))}</p>
      </section>
    {:else}
      <DeckView deck={s.deck}/>
    {/if}
  {:else if ui.panel==='setup'}
    <Setup/>
  {:else if ui.panel==='connect'}
    <Connection/>
  {:else if ui.panel==='disconnected'}
    <h2>{t('hostDisconnected')}</h2><p>{t('roomClosed')}</p>
  {:else}
    <Help/>
  {/if}
  {#if ui.error&&ui.panel!=='settings'}<p role="alert">{t(ui.error)}</p>{/if}
</dialog>

<style>
  .deck-total{text-align:center}
  .deck-total h2{margin:0 40px 12px;color:#ffe1ab}
  .deck-total p{margin:0;font-size:18px}
  dialog.results{width:100%;height:100%;max-width:none;max-height:none;margin:0;border:0;border-radius:0;padding:0;background:transparent}
  dialog.results::backdrop{background:transparent}
  .utility{padding:clamp(16px,4vw,24px);background:linear-gradient(145deg,#1d2b44,#0e182b);border-color:#ffd18b66;
    max-height:92dvh;box-shadow:0 16px 60px #0008}
  .utility :global(h2){margin:0 44px 16px 0;font-size:clamp(21px,5vw,26px);text-wrap:balance}
</style>
