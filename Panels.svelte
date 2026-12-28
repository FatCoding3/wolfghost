<script lang="ts">
  import Notice from './Notice.svelte'
  import {onMount} from 'svelte'
  import {spare} from './match'
  import {statusIconUrl} from './statusIcons'
  import {eventSeconds} from './nightEvents'
  import {t,ui,panelKeys,dismissPanel,finishPrediction,choose,decideHeal,aimDayAction,useDayAction,actionKey} from './session.svelte'
  import DeckView from './DeckView.svelte'
  import Setup from "./Setup.svelte"
  import History from './History.svelte'
  import Help from './Help.svelte'
  import Profile from './Profile.svelte'
  import ReportCard from './ReportCard.svelte'
  import NightReport from './NightReport.svelte'
  import RoleReveal from './RoleReveal.svelte'
  import Settings from './Settings.svelte'
  import Connection from './Connection.svelte'
  const titles={prediction:'Prediction result',history:'Event history',hunterNotice:'Hunter shot',report:'Night report',role:'Your role',dayAction:'Holy water',heal:'Witch',profile:'Character',confirm:'Confirm',ballot:'Voting',deck:'Deck',setup:"Game settings",settings:'Settings',help:'How to play',disconnected:'Host disconnected',connect:'Connect'} as const
  let panel:HTMLDialogElement
  let s=$derived(ui.view)
  let mandatory=$derived(ui.panel==='prediction'||ui.panel==='report'||ui.panel==='heal'||s.phase==='Reveal')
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
<dialog class={{utility:ui.panel==='connect'||ui.panel==='disconnected'}} bind:this={panel} closedby={mandatory?'none':'closerequest'} oncancel={dismiss} aria-label={t(ui.panel==='report'&&s.dayEvents.length?'Day report':ui.panel==='dayAction'&&s.role==='Officer'?'Detention':ui.panel?titles[ui.panel]:'Menu')}>
  {#if ui.panel!=='confirm'&&ui.panel!=='dayAction'&&!mandatory}
    <button id="close" class="close" aria-label={t('Close')} onclick={dismiss}></button>
  {/if}
  {#if ui.panel==='history'}
    <History/>
  {:else if ui.panel==='hunterNotice'}
    <section class="hunter-notice">
      <img src={statusIconUrl('shot')} alt=""/>
      <h2>{t(s.shotByHunter?'You were shot by another Hunter.':'Your final shot')}</h2>
      <p>{t(s.hunter===s.id?'Choose a living player to shoot or skip your turn.':'Wait for your turn to take your final shot.')}</p>
      <div class="countdown" style:animation-duration={eventSeconds+'s'}></div>
      <button class="gold" onclick={dismiss}>{t('Confirm')}</button>
    </section>
  {:else if ui.panel==='prediction'}
    <ReportCard heading={t('Seer')+' · '+t('Night {name}',String(s.inspectedNight))}
      title={t('Prediction result')} icons={['prediction']} accent="#d7b5ff" last={!s.nightEvents.length} next={finishPrediction}>
      <Notice line={s.secret}/>
    </ReportCard>
  {:else if ui.panel==='report'}
    <NightReport/>
  {:else if ui.panel==='role'}
    {#if s.role!=='Undealt'}<RoleReveal role={s.role}/>{/if}
  {:else if ui.panel==='dayAction'}
    <div class="decision water">
      <h2><Notice message={s.role==='Officer'?'Detain {name} tonight?':'Throw holy water at {name}?'} name={s.names[ui.confirmTarget]}/></h2>
      {#if s.role==='Priest'}<p>{t('If they are not a wolf, you die.')}</p>
      {:else if s.arrestsLeft!=null}<p>{t('Detentions left · {name}',String(s.arrestsLeft))}</p>{/if}
      <div class="options">
        <button onclick={dismiss}>{t('Cancel')}</button>
        <button id="confirm" class="gold" disabled={!ui.seconds} onclick={useDayAction}>{t('Confirm')}</button>
      </div>
    </div>
  {:else if ui.panel==='confirm'||ui.panel==='ballot'||ui.panel==='heal'}
    {#key s.token}
      <div class="decision">
        {#if ui.panel==='heal'}
          <h2>{t('Use the healing potion tonight?')}</h2>
          <p>{t('One potion saves one player. Priority is wolf bite, then knife attack, then poison.')}</p>
          <div class="options">
            <button class="spare" aria-keyshortcuts="Y" disabled={!ui.seconds} onclick={()=>decideHeal(true)}>{t('Yes')}</button>
            <button aria-keyshortcuts="N" disabled={!ui.seconds} onclick={()=>decideHeal(false)}>{t('No')}</button>
          </div>
        {:else if ui.panel==='confirm'}
          <h2><Notice message={actionKey()} name={s.names[ui.confirmTarget]}/>?</h2>
          <div class="options">
            <button onclick={dismiss}>{t('Cancel')}</button>
            <button id="confirm" class="gold" disabled={!ui.seconds} onclick={()=>choose(ui.confirmTarget)}>{t('Confirm')}</button>
          </div>
        {:else}
          <div class="timer">{t('Voting')} · {Math.floor(ui.seconds/60)}:{String(ui.seconds%60).padStart(2,'0')}</div>
          <h2><Notice message={'Exile {name}?'} name={s.names[s.accused]}/></h2>
          <div class="options">
            <button class="danger" aria-keyshortcuts="Y" disabled={!ui.seconds} onclick={()=>choose(s.accused)}>{t('Yes')}</button>
            <button class="spare" aria-keyshortcuts="N" disabled={!ui.seconds} onclick={()=>choose(spare)}>{t('No')}</button>
          </div>
          {#if s.dayTargets.length}
            <button class="water-action" aria-keyshortcuts={panelKeys.dayAction} data-mouse={t('Right click')} disabled={!s.dayTargets.includes(ui.target)} onclick={aimDayAction}>
              {t(s.role==='Officer'?'Detention':'Holy water')}{s.dayTargets.includes(ui.target)?' · '+s.names[ui.target]:''}
            </button>
          {/if}
        {/if}
      </div>
    {/key}
  {:else if ui.panel==='profile'}
    <Profile/>
  {:else if ui.panel==='settings'}
    <Settings/>
  {:else if ui.panel==='deck'}
    <DeckView deck={s.deck}/>
  {:else if ui.panel==='setup'}
    <Setup/>
  {:else if ui.panel==='connect'}
    <Connection/>
  {:else if ui.panel==='disconnected'}
    <h2>{t('Host disconnected')}</h2><p>{t('The room has closed. Ask the host for a new invitation to play again.')}</p>
  {:else}
    <Help/>
  {/if}
  {#if ui.error&&ui.panel!=='settings'}<p role="alert">{t(ui.error)}</p>{/if}
</dialog>

<style>
  :global(dialog:has(.hunter-notice)){width:min(390px,94vw);border-color:#caa36e;background:linear-gradient(145deg,#22314a,#10192c)}
  .hunter-notice{text-align:center}
  .hunter-notice img{width:clamp(48px,11vh,80px)}
  .hunter-notice h2{color:#ffda9d;margin:8px 0;font-size:22px}
  .hunter-notice p{margin:8px 0 16px}
  .hunter-notice button{width:100%}
  .countdown{height:3px;background:#ffb482;margin-bottom:16px;transform-origin:left;animation:shrink linear forwards}
  @keyframes shrink{to{transform:scaleX(0)}}
  :global(dialog:has(.decision)){width:min(410px,94vw);padding:18px 22px 22px;
    margin:auto auto 7dvh;border-color:#caa36e;background:linear-gradient(145deg,#22314a,#10192c);box-shadow:0 15px 55px #0009}
  :global(dialog:has(.decision)::backdrop){background:#04091944}
  :global(dialog:has(.decision) #close){position:absolute;right:10px;top:8px}
  .decision{text-align:center}
  .water h2{padding:0 24px;overflow-wrap:anywhere;color:#b6efff}
  .water p{color:#ffcbab}
  .water-action{margin-top:14px}
  .timer{color:#ffda9d;font-weight:600;font-variant-numeric:tabular-nums}
  h2{font-size:25px;margin:14px 0 18px}
  .decision h2:first-child{margin-top:0}
  .options{display:flex;gap:10px}
  .options button{flex:1;margin:0;min-width:0;padding:12px 8px;font-size:16px}
  .spare{color:#a7edce;border-color:#6eb799}
  .utility{padding:clamp(16px,4vw,24px);background:linear-gradient(145deg,#1d2b44,#0e182b);border-color:#ffd18b66;
    max-height:92dvh;box-shadow:0 16px 60px #0008}
  .utility :global(h2){margin:0 44px 16px 0;font-size:clamp(21px,5vw,26px);text-wrap:balance}
</style>
