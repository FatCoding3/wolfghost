<script lang="ts">
  import {t,ui,start,show,panelKeys,point,aimDayAction,actionKey} from './session.svelte'
  import {statusIconUrl} from './statusIcons'
  import {tick} from 'svelte'
  import {eventSeconds} from './nightEvents'
  import Notice from './Notice.svelte'
  import {finished,spare} from './match'
  let s=$derived(ui.view)
  let resultNotice=$state.raw<typeof s.waterResult|{secret:string}>()
  let resultBanner=$state<HTMLDivElement>()
  let lastInspection:number|undefined
  let lastVictim:number|undefined
  $effect(()=>{
    if(s.secret&&s.inspectedNight!==lastInspection)resultNotice={secret:s.secret}
    lastInspection=s.inspectedNight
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
    if(done)return t(enabled?'Play again':'Waiting for host')
    if(!s.alive[s.id]&&s.hunter!==s.id)return ''
    if(voting)return s.choice==null?'':t('Chosen')+' · '+t(s.choice===spare?'No':'Yes')
    if(s.potions&&!s.potions.poison)return t('Poison used')
    if(s.choice!=null)return ''
    if(!s.targets.length)return ''
    if(!locked)return t('Aim at a player')
    return t(actionKey(),s.names[ui.target])
  })
  let news=$derived.by(()=>{
    if(s.phase==='Discussion'&&s.nightEvents.length)return ''
    if(pairing)return t(s.role!=='Cupid'?'Cupid is choosing the lovers.':s.couple.length===0?'Choose the first lover.':s.couple.length===1?'Choose the second lover.':'Pair chosen.')
    if(night&&s.nightStep==='Lovers')return t(s.channel==='Lovers'?'You can talk privately now.':'The lovers are talking.')
    if(s.dayEvents.length)return ''
    if(voting&&s.accused===s.id)return t('The village is voting on you.')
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
    if(e.button!==2||!s.dayTargets.length||!(e.target instanceof Element))return
    if(ui.panel==='ballot'){
      if(!e.target.closest('dialog'))return
    }else if(ui.panel||!e.target.matches('canvas,.water-action'))return
    e.preventDefault()
    aimDayAction()
  }
</script>
<svelte:window onpointerdown={down} onpointermove={move} onpointercancel={()=>clickStart=undefined}
  onclick={mouseAction} oncontextmenu={rightClick}
  onkeydown={e=>{if(e.key==='Enter'&&!ui.chatOpen&&!e.repeat&&!(e.target instanceof HTMLButtonElement)&&!(e.target instanceof HTMLInputElement)&&!e.isComposing)act()}}/>
{#if resultNotice}
  <div bind:this={resultBanner} class="result-banner" popover="manual" role="status">
    {#if 'secret' in resultNotice}
      {t('Seer')} · <Notice line={resultNotice.secret}/>
    {:else}
      <Notice message={resultNotice.wolf?'{name} was a wolf and died from holy water.':'{name} threw holy water at the wrong person and died of shame.'} name={s.names[resultNotice.victim]}/>
    {/if}
  </div>
{/if}
<section id="phase">
  <small id="mode">
    {#if !night||s.nightStep!=='Hunt'}{t(s.isNight?'NIGHT':'DAY')} {s.day} · {/if}
    {s.alive.filter(Boolean).length} {t('ALIVE')}
  </small>
  <div class="headline">
    <h1 id="title">{night?s.nightStep==='Hunt'?t('Night {name}',String(s.day)):t(s.nightStep):t(s.phase)}{voting&&s.nominees.length>1?' · '+(s.nominees.indexOf(s.accused)+1)+'/'+s.nominees.length:''}</h1>
    {#if s.hunter>=0}<b>{s.names[s.hunter]}</b>{/if}
    {#if s.winner>=0}<b>{s.names[s.winner]}</b>{/if}
    {#if !done}<time>{clock}</time>{/if}
  </div>
  {#if night&&s.nightStep==='Lovers'&&s.news&&!s.dayEvents.length}<div><Notice line={s.news}/></div>{/if}
  {#if news}<span id="news"><Notice line={news}/></span>{/if}
  {#if s.detained}<div class="detained"><img src={statusIconUrl('detained')} alt=""/>{t('Detained · Your abilities are blocked.')}</div>
  {:else if !night&&!done&&s.scheduled!=null}<div><Notice message={'Tonight’s prisoner · {name}'} name={s.names[s.scheduled]}/></div>{/if}
  {#if s.silenced}<div>{t('Silenced today')}</div>{/if}
  {#if s.linkedDeath>=0&&!s.dayEvents.length&&!s.nightEvents.some(e=>e.kind==='heartbreak'&&e.target===s.linkedDeath)}<div><Notice message={'{name} died of heartbreak.'} name={s.names[s.linkedDeath]}/></div>{/if}
</section>
{#if ui.locked&&ui.settings.cameraView!=='Front view'}<div id="aim" class={{lock:locked}}></div>{/if}
<div id="controls" hidden={ui.panel==='dayAction'||ui.panel==='confirm'||ui.panel==='ballot'||ui.panel==='heal'}>
  {#if s.dayTargets.length}
    <button class="water-action" aria-keyshortcuts={panelKeys.dayAction} data-mouse={t('Right click')} disabled={!s.dayTargets.includes(ui.target)} onclick={aimDayAction}>
      {t(s.role==='Officer'?'Detention':'Holy water')}{s.dayTargets.includes(ui.target)?' · '+s.names[ui.target]:''}
    </button>
  {/if}
  {#if canPoint}
    <div class="point-control">
      {#if pointing!=null}<div><Notice message={'Pointing at {name}'} name={s.names[pointing]}/></div>{/if}
      <button id="point" aria-keyshortcuts="E" data-mouse={t('Left click')} disabled={pointTarget<0&&pointing==null}
        onclick={act}>{pointTarget>=0?t('Point at {name}',s.names[pointTarget]):t(pointing==null?'Point':'Lower hand')}</button>
    </div>
  {/if}
  {#if canVote}
    <button class="gold" aria-keyshortcuts={panelKeys.ballot} onclick={()=>show('ballot')}>{t('Voting')}</button>
  {:else if enabled}
    <button id="act" aria-keyshortcuts={done?undefined:panelKeys.confirm} data-mouse={done?undefined:t('Left click')} class="gold" onclick={act}>{label}</button>
  {:else if !done&&!voting&&s.choice!=null&&s.alive[s.id]&&(!s.potions||s.potions.poison)}
    <div class="action-status" role="status"><Notice message={s.potions?'Poisoned · {name}':'Chosen · {name}'} name={s.names[s.choice]}/></div>
  {:else if label}
    <div class="action-status" role="status">{label}</div>
  {/if}
</div>
<style>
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
