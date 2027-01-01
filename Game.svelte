<script lang="ts">
  import {t,ui,start,show,panelKeys,point,aimSecondaryAction,secondaryTargets,secondaryLabel,actionKey} from './session.svelte'
  import PhaseBanner from './PhaseBanner.svelte'
  import Notice from './Notice.svelte'
  import {comparesPair} from './deck'
  import {finished,spare} from './match'
  let s=$derived(ui.view)
  let secondary=$derived(secondaryTargets(s))
  let done=$derived(finished(s.phase))
  let night=$derived(s.phase==='Night')
  let canPoint=$derived(s.phase==='Discussion'&&s.alive[s.id])
  let pointing=$derived(s.actions[s.id])
  let pointTarget=$derived(ui.target===pointing?-1:ui.target)
  let voting=$derived(s.phase==='Voting')
  let canVote=$derived(voting&&s.choice==null&&s.targets.includes(s.accused))
  let locked=$derived(s.targets.includes(ui.target))
  let enabled=$derived(done?ui.hosting||!s.online:!voting&&s.choice==null&&locked)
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
  let openedBallot=$state<number>()
  $effect(()=>{
    if(ui.notificationOpen)return
    if(s.potions?.askHeal&&!ui.panel){
      show('heal',true)
    }else if(canVote&&!ui.panel&&openedBallot!==s.token){
      openedBallot=s.token
      show('ballot',true)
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
    if(ui.panel||ui.notificationOpen)return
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
    if(ui.notificationOpen)return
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
<PhaseBanner/>
{#if ui.locked}<div id="aim" class={{lock:locked}}></div>{/if}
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
  .water-action{display:block;margin:0 auto 6px;padding:8px 14px}
  .point-control{font-size:13px;color:#ffda9d}
  #point{font-size:13px;padding:9px 15px;margin-top:4px;color:#ffda9d}
</style>
