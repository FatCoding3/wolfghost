<script lang="ts">
  import Notice from './Notice.svelte'
  import {onMount} from 'svelte'
  import Decision from './Decision.svelte'
  import {inspectionIcon} from './skillIcons'
  import {statusIconUrl} from './statusIcons'
  import {eventSeconds} from './nightEvents'
  import {t,ui,dismissPanel,finishPrediction,secondaryLabel} from './session.svelte'
  import DeckView from './DeckView.svelte'
  import Setup from "./Setup.svelte"
  import History from './History.svelte'
  import Help from './Help.svelte'
  import Profile from './Profile.svelte'
  import ReportCard from './ReportCard.svelte'
  import Results from './Results.svelte'
  import NightReport from './NightReport.svelte'
  import RoleReveal from './RoleReveal.svelte'
  import Settings from './Settings.svelte'
  import Connection from './Connection.svelte'
  const titles={couple:'Lovers',results:'matchResults',prediction:'predictionResult',history:'eventHistory',hunterNotice:'Hunter shot',report:'nightReport',role:'yourRole',partnerRole:'loverLabel',secondaryAction:'holyWater',heal:'Witch',profile:'Character',confirm:'Confirm',ballot:'Voting',deck:'Deck',setup:"gameSettings",settings:'Settings',help:'howToPlay',disconnected:'hostDisconnected',connect:'Connect'} as const
  let panel:HTMLDialogElement
  let s=$derived(ui.view)
  let mandatory=$derived(ui.panel==='couple'||ui.panel==='prediction'||ui.panel==='report'||ui.panel==='heal'||!ui.watch&&s.phase==='Reveal')
  function dismiss(e:Event){
    if(mandatory){e.preventDefault();return}
    dismissPanel()
  }
  $effect(()=>{
    if(ui.panel!=='hunterNotice')return
    const timer=setTimeout(()=>{
      if(ui.panel==='hunterNotice')dismissPanel()
    },eventSeconds*1000)
    return ()=>clearTimeout(timer)
  })
  onMount(()=>panel.showModal())
</script>
<dialog class={{results:ui.panel==='results',utility:ui.panel==='connect'||ui.panel==='disconnected'}} bind:this={panel} closedby={mandatory?'none':'closerequest'} oncancel={dismiss} aria-label={t(ui.panel==='report'&&s.dayEvents.length?'dayReport':ui.panel==='secondaryAction'?secondaryLabel(s):ui.panel?titles[ui.panel]:'Menu')}>
  {#if ui.panel!=='results'&&ui.panel!=='confirm'&&ui.panel!=='secondaryAction'&&!mandatory}
    <button id="close" class="close" aria-label={t('Close')} onclick={dismiss}></button>
  {/if}
  {#if ui.panel==='results'}
    <Results/>
  {:else if ui.panel==='history'}
    <History/>
  {:else if ui.panel==='hunterNotice'}
    <section class="hunter-notice">
      <img src={statusIconUrl('shot')} alt=""/>
      <h2>{t(s.shotByHunter?'youWereShotByAnotherHunter':'yourFinalShot')}</h2>
      <p>{t(s.hunter===s.id?'chooseALivingPlayerToShoot':'waitForShot')}</p>
      <div class="countdown" style:animation-duration={eventSeconds+'s'}></div>
      <button class="gold" onclick={dismiss}>{t('Confirm')}</button>
    </section>
  {:else if ui.panel==='couple'&&s.partner}
    <ReportCard heading={t('Cupid')+' · '+t('nightName',String(s.day))}
      title={t('Lovers')} icons={['couple']} accent="#ff91a5" last next={dismissPanel}>
      <Notice message="fellInLove" name={s.names[s.partner.id]}/>
    </ReportCard>
  {:else if ui.panel==='prediction'}
    <ReportCard heading={t(s.role)+' · '+t('nightName',String(s.inspectedNight))}
      title={t(s.role==='Hound'?'trailResult':s.role==='Wolf Mage'?'detectSnoop':'predictionResult')} icons={[inspectionIcon(s.role)]} accent="#fff" last={!s.nightEvents.length} next={finishPrediction}>
      <Notice line={s.secret}/>
    </ReportCard>
  {:else if ui.panel==='report'}
    <NightReport/>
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
  :global(dialog:has(.hunter-notice)){width:min(390px,94vw);border-color:#caa36e;background:linear-gradient(145deg,#22314a,#10192c)}
  .hunter-notice{text-align:center}
  .hunter-notice img{width:clamp(48px,11vh,80px)}
  .hunter-notice h2{color:#ffda9d;margin:8px 0;font-size:22px}
  .hunter-notice p{margin:8px 0 16px}
  .hunter-notice button{width:100%}
  .countdown{height:3px;background:#ffb482;margin-bottom:16px;transform-origin:left;animation:shrink linear forwards}
  @keyframes shrink{to{transform:scaleX(0)}}
  .utility{padding:clamp(16px,4vw,24px);background:linear-gradient(145deg,#1d2b44,#0e182b);border-color:#ffd18b66;
    max-height:92dvh;box-shadow:0 16px 60px #0008}
  .utility :global(h2){margin:0 44px 16px 0;font-size:clamp(21px,5vw,26px);text-wrap:balance}
</style>
