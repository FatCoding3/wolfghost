<script lang="ts">
  import {t,ui,start,show,panelKeys,point,aimSecondaryAction,secondaryTargets,secondaryLabel,actionKey} from './session.svelte'
  import {statusIconUrl} from './statusIcons'
  import {tick} from 'svelte'
  import {eventSeconds} from './nightEvents'
  import Notice from './Notice.svelte'
  import {comparesPair} from './deck'
  import {finished,spare} from './match'
  let s=$derived(ui.view)
  let resultNotice=$state.raw<typeof s.waterResult>()
  let resultBanner=$state<HTMLDivElement>()
  let lastVictim:number|undefined
  $effect(()=>{
    const result=s.waterResult
    if(result&&result.victim!==lastVictim)resultNotice=result
    lastVictim=result?.victim
  })
  $effect(()=>{
    if(!resultNotice)return
    const timer=setTimeout(()=>resultNotice=undefined,eventSeconds*1000)
    return ()=>clearTimeout(timer)
  })
  $effect(()=>{
    if(!resultNotice)return
    // Keep the result above a ballot or Hunter dialog without taking focus.
    const panel=ui.panel
    tick().then(()=>{
      if(panel!==ui.panel||!resultBanner?.isConnected)return
      resultBanner.hidePopover?.()
      resultBanner.showPopover?.()
    })
  })
  let secondary=$derived(secondaryTargets(s))
  let done=$derived(finished(s.phase))
  let night=$derived(s.phase==='Night')
  let pairing=$derived(night&&s.nightStep==='Pairing')
  let canPoint=$derived(s.phase==='Discussion'&&s.alive[s.id])
  let pointing=$derived(s.actions[s.id])
  let pointTarget=$derived(ui.target===pointing?-1:ui.target)
  let voting=$derived(s.phase==='Voting')
  let canVote=$derived(voting&&s.choice==null&&s.targets.includes(s.accused))
  let locked=$derived(s.targets.includes(ui.target))
  let enabled=$derived(done?ui.hosting||!s.online:!voting&&s.choice==null&&locked)
  let clock=$derived(Math.floor(ui.seconds/60)+':'+String(ui.seconds%60).padStart(2,'0'))
  let label=$derived.by(()=>{
    if(done)return t(enabled?'playAgain':'waitingForHost')
    if(!s.alive[s.id]&&s.hunter!==s.id)return ''
    if(voting)return s.choice==null?'':t('Chosen')+' · '+t(s.choice===spare?'No':'Yes')
    if(s.potions&&!s.potions.poison)return t('poisonUsed')
    if(s.choice!=null)return ''
    if(!s.targets.length)return ''
    if(!locked&&night&&comparesPair(s.role))return t(s.firstComparison==null?'chooseFirstComparison':'chooseSecondComparison')
    if(!locked)return t('aimAtAPlayer')
    return t(actionKey(),s.names[ui.target])
  })
  let news=$derived.by(()=>{
    if(s.phase==='Discussion'&&s.nightEvents.length)return ''
    if(pairing)return t(s.role!=='Cupid'?'cupidIsChoosingTheLovers':s.couple.length===0?'chooseTheFirstLover':s.couple.length===1?'chooseTheSecondLover':'pairChosen')
    if(night&&s.nightStep==='Lovers')return t(s.channel==='Lovers'?'youCanTalkPrivatelyNow':'theLoversAreTalking')
    if(night&&s.role==='Hound'&&s.day===1)return t('houndFirstNight')
    if(s.firstComparison!=null)return t('firstComparisonName',s.names[s.firstComparison])
    if(s.dayEvents.length)return ''
    if(voting&&s.accused===s.id)return t('theVillageIsVotingOnYou')
    return s.news
  })
  let openedBallot=$state<number>()
  $effect(()=>{
    if(s.potions?.askHeal&&!ui.panel){
      show('heal')
    }else if(canVote&&!ui.panel&&openedBallot!==s.token){
      openedBallot=s.token
      show('ballot')
    }
  })
  function confirmSkill(){
    const target=ui.target
    if(ui.panel||!ui.seconds||s.choice!=null||!s.targets.includes(target))return
    if(s.hunter!==s.id)point(target)
    ui.confirmTarget=target
    show('confirm')
  }
  function act(){
    if(ui.panel)return
    if(canPoint){
      if(pointTarget>=0||pointing!=null)point(pointTarget)
    }else if(enabled){
      if(done)start()
      else confirmSkill()
    }
  }
  let clickStart:{x:number,y:number,token:number}|undefined
  function down(e:PointerEvent){
    clickStart=e.target instanceof HTMLCanvasElement&&e.button===0&&e.isPrimary?
      {x:e.clientX,y:e.clientY,token:s.token}:undefined
  }
  function move(e:PointerEvent){
    if(clickStart&&!ui.locked&&Math.hypot(e.clientX-clickStart.x,e.clientY-clickStart.y)>5)clickStart=undefined
  }
  function mouseAction(e:MouseEvent){
    if(!(e.target instanceof HTMLCanvasElement)||e.button!==0||clickStart?.token!==s.token||done||voting)return
    clickStart=undefined
    act()
  }
  function rightClick(e:MouseEvent){
    if(ui.locked)e.preventDefault()
    if(e.button!==2||!secondary.length||!(e.target instanceof Element))return
    if(ui.panel==='ballot'){
      if(!e.target.closest('dialog'))return
    }else if(ui.panel||!e.target.matches('canvas,.water-action'))return
    e.preventDefault()
    aimSecondaryAction()
  }
</script>
<svelte:window onpointerdown={down} onpointermove={move} onpointercancel={()=>clickStart=undefined}
  onclick={mouseAction} oncontextmenu={rightClick}
  onkeydown={e=>{if(e.key==='Enter'&&!ui.chatOpen&&!e.repeat&&!(e.target instanceof HTMLButtonElement)&&!(e.target instanceof HTMLInputElement)&&!e.isComposing)act()}}/>
{#if resultNotice}
  <div bind:this={resultBanner} class="result-banner" popover="manual" role="status">
    <Notice message={resultNotice.wolf?'holyWaterSuccess':'holyWaterFailure'} name={s.names[resultNotice.victim]}/>
  </div>
{/if}
<section id="phase">
  <small id="mode">
    {#if !night||s.nightStep!=='Hunt'}{t(s.isNight?'NIGHT':'DAY')} {s.day} · {/if}
    {s.alive.filter(Boolean).length} {t('ALIVE')}
  </small>
  <div class="headline">
    <h1 id="title">{night?s.nightStep==='Hunt'?t('nightName',String(s.day)):t(s.nightStep):t(s.phase)}{voting&&s.nominees.length>1?' · '+(s.nominees.indexOf(s.accused)+1)+'/'+s.nominees.length:''}</h1>
    {#if s.hunter>=0}<b>{s.names[s.hunter]}</b>{/if}
    {#if s.phase==='Lovers win'}<b>{s.roster.filter(id=>s.alive[id]).map(id=>s.names[id]).join(' ♥ ')}</b>{/if}
    {#if s.winner>=0}<b>{s.names[s.winner]}</b>{/if}
    {#if !done}<time>{clock}</time>{/if}
  </div>
  {#if night&&s.nightStep==='Lovers'&&s.news&&!s.dayEvents.length}<div><Notice line={s.news}/></div>{/if}
  {#if done&&s.inLoversTeam&&s.phase!=='Lovers win'&&s.phase!=='Draw'}
    <div>{t('loversLost')}</div>
  {/if}
  {#if news}<span id="news"><Notice line={news}/></span>{/if}
  {#if s.detained}<div class="detained"><img src={statusIconUrl('detained')} alt=""/>{t('detainedYourAbilitiesAreBlocked')}</div>
  {:else if !night&&!done&&s.scheduled!=null}<div><Notice message={'scheduledPrisoner'} name={s.names[s.scheduled]}/></div>{/if}
  {#if s.silenced}<div>{t('silencedToday')}</div>{/if}
  {#if s.linkedDeath>=0&&!s.dayEvents.length&&!s.nightEvents.some(e=>e.kind==='heartbreak'&&e.target===s.linkedDeath)}<div><Notice message={'nameDiedOfHeartbreak'} name={s.names[s.linkedDeath]}/></div>{/if}
</section>
{#if ui.locked&&ui.settings.cameraView!=='Front view'}<div id="aim" class={{lock:locked}}></div>{/if}
<div id="controls" hidden={ui.panel==='secondaryAction'||ui.panel==='confirm'||ui.panel==='ballot'||ui.panel==='heal'}>
  {#if s.results}<button class="results" onclick={()=>show('results')}>{t('matchResults')}</button>{/if}
  {#if secondary.length}
    <button class="water-action" aria-keyshortcuts={panelKeys.secondaryAction} data-mouse={t('rightClick')} disabled={!secondary.includes(ui.target)} onclick={aimSecondaryAction}>
      {t(secondaryLabel(s))}{secondary.includes(ui.target)?' · '+s.names[ui.target]:''}
    </button>
  {/if}
  {#if canPoint}
    <div class="point-control">
      {#if pointing!=null}<div><Notice message={'pointingAtName'} name={s.names[pointing]}/></div>{/if}
      <button id="point" aria-keyshortcuts="E" data-mouse={t('leftClick')} disabled={pointTarget<0&&pointing==null}
        onclick={act}>{pointTarget>=0?t('pointAtName',s.names[pointTarget]):t(pointing==null?'Point':'lowerHand')}</button>
    </div>
  {/if}
  {#if canVote}
    <button class="gold" aria-keyshortcuts={panelKeys.ballot} onclick={()=>show('ballot')}>{t('Voting')}</button>
  {:else if enabled}
    <button id="act" aria-keyshortcuts={done?undefined:panelKeys.confirm} data-mouse={done?undefined:t('leftClick')} class="gold" onclick={act}>{label}</button>
  {:else if night&&comparesPair(s.role)&&s.inspectedNight===s.day&&s.secret}
    <div class="action-status" role="status"><Notice line={s.secret}/></div>
  {:else if !done&&!voting&&s.choice!=null&&s.alive[s.id]&&(!s.potions||s.potions.poison)}
    <div class="action-status" role="status"><Notice message={s.potions?'poisonedName':'chosenName'} name={s.names[s.choice]}/></div>
  {:else if label}
    <div class="action-status" role="status">{label}</div>
  {/if}
</div>
<style>
  .results{display:block;margin:0 auto 6px}
  .detained img{width:26px;vertical-align:middle;margin-right:5px}
  .water-action{display:block;margin:0 auto 6px;padding:8px 14px}
  .result-banner{position:fixed;inset:clamp(10px,4vh,44px) 0 auto;margin:0 auto;max-width:min(90vw,520px);
    pointer-events:none;text-align:center;color:#b6efff;background:#0b1c30fa;border:1px solid #79cfe9;
    padding:12px 18px;border-radius:14px;box-shadow:0 6px 24px #0008;font-weight:600;z-index:5}
  .point-control{font-size:13px;color:#ffda9d}
  #point{font-size:13px;padding:9px 15px;margin-top:4px;color:#ffda9d}
  .headline b{color:#ffda8c}
  .headline{display:flex;align-items:center;justify-content:center;gap:12px;margin:3px 0}
  time{font:700 clamp(16px,2vw,23px)/1.2 system-ui;font-variant-numeric:tabular-nums;
    color:#ffda9d;border-left:1px solid #ffda9d70;padding-left:12px}
</style>
