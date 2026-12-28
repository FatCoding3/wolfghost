<script lang="ts">
  import {t,ui,start,show,point,aimDayAction,actionLabel} from './session.svelte'
  import SkipButton from './SkipButton.svelte'
  import {announcement} from './i18n'
  import {finished,spare} from './match'
  let {begin}:{begin:(event:MouseEvent)=>void}=$props()
  let s=$derived(ui.view)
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
    if(s.potions&&s.choice!=null)return t('Poisoned · {name}',s.names[s.choice])
    if(s.choice!=null)return t('Chosen')+' · '+s.names[s.choice]
    if(!s.targets.length)return ''
    if(!locked)return t('Aim at a player')
    return actionLabel(ui.target)
  })
  let news=$derived.by(()=>{
    if(pairing)return t(s.role!=='Cupid'?'Cupid is choosing the lovers.':s.couple.length===0?'Choose the first lover.':s.couple.length===1?'Choose the second lover.':'Pair chosen.')
    if(night&&s.nightStep==='Lovers')return t(s.channel==='Lovers'?'You can talk privately now.':'The lovers are talking.')
    if(voting&&s.accused===s.id)return t('The village is voting on you.')
    return announcement(ui.settings.language,s.news)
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
  function act(e?:MouseEvent){
    if(ui.panel)return
    if(canPoint){
      if(pointTarget>=0||pointing!=null)point(pointTarget)
    }else if(enabled){
      if(done&&e)begin(e)
      else if(done)start()
      else{
        if(s.hunter!==s.id)point(ui.target)
        ui.confirmTarget=ui.target
        show('confirm')
      }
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
</script>
<svelte:window onpointerdown={down} onpointermove={move} onpointercancel={()=>clickStart=undefined}
  onclick={mouseAction} oncontextmenu={e=>{if(ui.locked)e.preventDefault()}}
  onkeydown={e=>{if(e.key==='Enter'&&!e.repeat&&!(e.target instanceof HTMLButtonElement)&&!(e.target instanceof HTMLInputElement)&&!e.isComposing)act()}}/>
<section id="phase">
  <small id="mode">
    {#if !night||s.nightStep!=='Hunt'}{t(night?'NIGHT':'DAY')} {s.day} · {/if}
    {s.alive.filter(Boolean).length} {t('ALIVE')}
  </small>
  <div class="headline">
    <h1 id="title">{night?s.nightStep==='Hunt'?t('Night {name}',String(s.day)):t(s.nightStep):t(s.phase)}{voting&&s.nominees.length>1?' · '+(s.nominees.indexOf(s.accused)+1)+'/'+s.nominees.length:''}</h1>
    {#if s.hunter>=0}<b>{s.names[s.hunter]}</b>{/if}
    {#if s.winner>=0}<b>{s.names[s.winner]}</b>{/if}
    {#if !done}<time>{clock}</time>{/if}
  </div>
  {#if night&&s.nightStep==='Lovers'&&s.news}<div>{announcement(ui.settings.language,s.news)}</div>{/if}
  {#if news}<span id="news">{news}</span>{/if}
  {#if s.waterResult}
    <div class="water-result">{t(s.waterResult.wolf?'{name} was a wolf and died from holy water.':'{name} threw holy water at the wrong person and died of shame.',s.names[s.waterResult.victim])}</div>
  {/if}
  {#if s.revived.length}<div>{t('{name} returned to life.',s.revived.map(i=>s.names[i]).join(', '))}</div>{/if}
  {#if s.detained}<div>{t('Detained · Your abilities are blocked.')}</div>
  {:else if !night&&!done&&s.scheduled!=null}<div>{t('Tonight’s prisoner · {name}',s.names[s.scheduled])}</div>{/if}
  {#if s.silenced}<div>{t('Silenced today')}</div>{/if}
  {#if s.linkedDeath>=0}<div>{t('{name} died of heartbreak.',s.names[s.linkedDeath])}</div>{/if}
  {#if s.canSkip&&ui.panel!=='dayAction'&&ui.panel!=='confirm'&&ui.panel!=='heal'}<div class="skip-slot"><SkipButton/></div>{/if}
</section>
{#if ui.locked&&ui.settings.cameraView!=='Front view'}<div id="aim" class={{lock:locked}}></div>{/if}
<div id="controls" hidden={ui.panel==='dayAction'||ui.panel==='confirm'||ui.panel==='ballot'||ui.panel==='heal'}>
  {#if s.dayTargets.length}
    <button class="water" aria-keyshortcuts="H" disabled={!s.dayTargets.includes(ui.target)} onclick={aimDayAction}>
      {t(s.role==='Officer'?'Detention':'Holy water')}{s.dayTargets.includes(ui.target)?' · '+s.names[ui.target]:''}
    </button>
  {/if}
  {#if canPoint}
    <div class="point-control">
      {#if pointing!=null}<div>{t('Pointing at {name}',s.names[pointing])}</div>{/if}
      <button id="point" aria-keyshortcuts="E" data-mouse={t('Left click')} disabled={pointTarget<0&&pointing==null}
        onclick={act}>{pointTarget>=0?t('Point at {name}',s.names[pointTarget]):t(pointing==null?'Point':'Lower hand')}</button>
    </div>
  {/if}
  {#if canVote}
    <button class="gold" aria-keyshortcuts="E" onclick={()=>show('ballot')}>{t('Voting')}</button>
  {:else if enabled}
    <button id="act" aria-keyshortcuts="E" data-mouse={done?undefined:t('Left click')} class="gold" onclick={act}>{label}</button>
  {:else if label}
    <div class="action-status" role="status">{label}</div>
  {/if}
</div>
<style>
  .water{display:block;margin:0 auto 6px;color:#b6efff;border-color:#79cfe9;padding:8px 14px}
  .water-result{color:#b6efff}
  .point-control{font-size:13px;color:#ffda9d}
  #point{font-size:13px;padding:9px 15px;margin-top:4px;color:#ffda9d}
  .headline{display:flex;align-items:center;justify-content:center;gap:12px;margin:3px 0}
  time{font:700 clamp(16px,2vw,23px)/1.2 system-ui;font-variant-numeric:tabular-nums;
    color:#ffda9d;border-left:1px solid #ffda9d70;padding-left:12px}
  @media(min-width:701px),(min-width:560px) and (max-height:560px){
    .skip-slot{position:fixed;top:calc(var(--bar-top) + var(--bar-size));left:3%}
  }
</style>
