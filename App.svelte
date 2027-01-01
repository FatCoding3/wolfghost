<script lang="ts">
  import {onMount} from 'svelte'
  import {invitation,stopInvitation} from './invitation.svelte'
  import {t,ui,changeCircle,arrows,aimSecondaryAction,initialize,applySettings,applyPlayerLevels,show,panelKeys,dismissPanel,press,start,connect} from './session.svelte'
  import {plannedSize,ready,setupError} from "./deck"
  import {count,openRoom} from './match'
  import {cameraSteps,cameraViews} from './settings'
  import MatchCard from './MatchCard.svelte'
  import SkipButton from './SkipButton.svelte'
  import PointerMarker from './PointerMarker.svelte'
  import ButtonLabel from './ButtonLabel.svelte'
  import Comms from './Comms.svelte'
  import TableButtons from './TableButtons.svelte'
  import Waiting from './Waiting.svelte'
  import Logo from './Logo.svelte'
  import RoleReveal from './RoleReveal.svelte'
  import NightReport from './NightReport.svelte'
  import ResultBanner from './ResultBanner.svelte'
  import Game from './Game.svelte'
  import ChatSidebar from './ChatSidebar.svelte'
  import Panels from './Panels.svelte'

  let canvas:HTMLCanvasElement
  let banner=$state<HTMLElement>()
  let actions=$state<HTMLElement>()
  let profileButton=$state<HTMLButtonElement>()
  $effect(()=>{
    const button=profileButton,phase=banner,controls=actions
    if(!button||!phase)return
    // Measure only on layout changes, outside the animation loop.
    const measure=()=>{
      const header=phase.getBoundingClientRect()
      const row=controls?.getBoundingClientRect()
      ui.lobbyName={
        button,
        top:(header.right<innerWidth/2?0:header.bottom)+button.offsetHeight+16,
        bottom:row&&row.left<innerWidth/2?row.top:innerHeight
      }
    }
    const observer=new ResizeObserver(measure)
    observer.observe(phase)
    observer.observe(button)
    if(controls)observer.observe(controls)
    window.addEventListener('resize',measure)
    measure()
    return ()=>{
      observer.disconnect()
      window.removeEventListener('resize',measure)
      ui.lobbyName=undefined
    }
  })
  let s=$derived(ui.view)
  let lookLabel=$derived(t('mouseLook')+' · '+t(ui.locked?'On':'Off'))
  let lobby=$derived(s.phase==='Lobby')
  let n=$derived(plannedSize(s.setup,s.humans.length))
  let error=$derived(setupError(s.setup,s.humans.length))
  onMount(()=>{
    const dispose=initialize(canvas)
    document.addEventListener('pointerlockchange',lockChanged)
    document.addEventListener('pointerlockerror',lockFailed)
    canvas.addEventListener('click',retryLook,true)
    return ()=>{
      document.removeEventListener('pointerlockchange',lockChanged)
      document.removeEventListener('pointerlockerror',lockFailed)
      canvas.removeEventListener('click',retryLook,true)
      release()
      stopInvitation()
      dispose?.()
    }
  })
  $effect(applySettings)
  $effect(applyPlayerLevels)
  let revealing=$derived(s.phase==='Reveal')
  let playing=$derived(!ui.menu&&!revealing&&!openRoom(s.phase))
  let canLock=$derived(playing&&!ui.notificationOpen&&!ui.panel&&!ui.chatOpen)
  let requesting=false
  let cancelled=false
  function lockFailed(){
    requesting=false
    ui.locked=document.pointerLockElement===canvas
  }
  function release(){
    cancelled=true
    if(document.pointerLockElement===canvas)document.exitPointerLock()
  }
  let resumeLook:'start'|'restore'|null=null
  function lockChanged(){
    requesting=false
    const wasLocked=ui.locked
    ui.locked=document.pointerLockElement===canvas
    if(ui.locked){
      if(playing&&!canLock)resumeLook='restore'
      if(cancelled||!canLock)release()
      else resumeLook=null
    }else{
      // Some browsers drop the lock before dispatching window blur.
      if(wasLocked&&playing&&!cancelled&&!document.hasFocus())resumeLook='restore'
      restoreLook()
    }
  }
  // Remember the lock before a modal takes focus. Restore only after it unmounts.
  $effect.pre(()=>{
    if(!playing){
      resumeLook=revealing&&ui.settings.mouseLook&&matchMedia('(pointer:fine)').matches?'start':null
      release()
    }else if(!canLock&&document.pointerLockElement===canvas){
      resumeLook='restore'
      release()
    }
  })
  function suspendLook(){
    press(false)
    if(playing&&(requesting||ui.locked||document.pointerLockElement===canvas))resumeLook='restore'
    release()
  }
  function restoreLook(){
    if(!canLock||!resumeLook||!document.hasFocus())return
    if(resumeLook==='start')resumeLook=null
    lock()
  }
  $effect(restoreLook)
  function retryLook(e:MouseEvent){
    // Some browsers require a fresh gesture after a timed dismissal.
    if(resumeLook!=='restore'||!canLock||document.pointerLockElement||e.button!==0)return
    resumeLook=null
    e.stopPropagation()
    lock()
  }
  function lock(){
    if(requesting||!canLock||document.pointerLockElement||!canvas.requestPointerLock)return
    requesting=true
    cancelled=false
    try{
      canvas.requestPointerLock()?.catch(lockFailed)
    }catch{lockFailed()}
  }
  let chatByKey=$state(false)
  function toggleChat(byKey=false){
    ui.chatOpen=!ui.chatOpen
    if(ui.chatOpen){
      chatByKey=byKey
      press(false)
      ui.unread=0
    }
  }
  function toggleLook(){
    resumeLook=null
    if(ui.chatOpen)ui.chatOpen=false

    if(requesting||ui.locked||document.pointerLockElement===canvas)release()
    else lock()
  }
  let lastZoom=-Infinity
  function zoom(e:WheelEvent){
    if(e.target!==canvas||ui.panel||(ui.watch?ui.follow<0:ui.menu||ui.settings.cameraView==='First person')||!e.deltaY||e.ctrlKey||e.metaKey)return
    // Coalesce trackpad events from one scroll gesture.
    const elapsed=e.timeStamp-lastZoom
    lastZoom=e.timeStamp
    if(elapsed<100&&Math.abs(e.deltaY)<50)return
    const index=cameraSteps.indexOf(ui.settings.cameraDistance)+Math.sign(e.deltaY)
    if(cameraSteps[index])ui.settings.cameraDistance=cameraSteps[index]
  }
  function revealRole(dialog:HTMLDialogElement){
    dialog.showModal()
    return ()=>dialog.close()
  }
  function keydown(e:KeyboardEvent){
    if(ui.notificationOpen||revealing&&!ui.menu)return
    if(e.key==='Escape'&&!ui.panel&&ui.chatOpen&&!e.isComposing){
      toggleChat()
      return
    }
    if(e.repeat||e.target instanceof HTMLSelectElement||e.target instanceof HTMLTextAreaElement)return
    if(e.target instanceof HTMLInputElement&&!['checkbox','range'].includes(e.target.type))return
    if(e.key==='Escape'&&playing){
      resumeLook=null
      release()
    }
    if(e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return
    const key=e.key.toUpperCase()
    if(playing&&(key==='L'||e.code==='KeyL')){
      e.preventDefault()
      toggleLook()
      return
    }
    if(ui.panel){
      if((!ui.menu||ui.watch)&&key===panelKeys[ui.panel]){
        e.preventDefault()
        dismissPanel()
        return
      }
      if(ui.panel==='ballot'&&s.dayTargets.length){
        if(key===panelKeys.secondaryAction){e.preventDefault();aimSecondaryAction();return}
        if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();arrows(e.key);return}
      }
      if(key==='Y'||key==='N'){
        const answer=document.querySelector<HTMLButtonElement>(`dialog .decision button[aria-keyshortcuts="${key}"]`)
        if(answer){e.preventDefault();answer.click()}
      }
      return
    }
    if(ui.chatOpen&&e.key==='Enter'&&e.target===document.getElementById('chat')){
      e.preventDefault()
      document.getElementById('say')?.focus()
      return
    }
    if(key==='M'&&(s.online||ui.watch)&&ui.settings.pushToTalk){
      e.preventDefault()
      press(true)
      return
    }
    if(!ui.menu&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){
      e.preventDefault()
      arrows(e.key)
      return
    }
    if(e.code==='KeyC'&&!ui.menu){
      const next=cameraViews.indexOf(ui.settings.cameraView)+1
      ui.settings.cameraView=cameraViews[next%cameraViews.length]
    }
    // Use the same shortcut for the button hint and keyboard activation.
    if(!/^[A-Z]$/.test(key))return
    const button=document.querySelector<HTMLButtonElement>(`button[aria-keyshortcuts="${key}"]:enabled`)
    if(button){
      e.preventDefault()
      if(button.id==='chat')toggleChat(true)
      else button.click()
    }
  }
</script>

<ButtonLabel/>
{#if playing}<PointerMarker/>{/if}
<svelte:window onfocus={restoreLook} onwheel={zoom} onkeydown={keydown} onkeyup={e=>{if(e.key.toUpperCase()==='M')press(false)}} onblur={suspendLook}/>
<canvas bind:this={canvas} id="scene" aria-label={t('lookAroundTheCampfire')}></canvas>
<div hidden={ui.panel==='results'} class={{home:ui.menu&&!ui.watch,lobby:!ui.menu&&lobby}}>
  {#if ui.watch}
    <Waiting watch={ui.watch} {toggleChat}/>
  {:else}
  {#if !ui.menu&&!revealing}
  <header class="game-bar">
    <TableButtons {lobby}/>
    <div>
      {#if playing&&typeof document.documentElement.requestPointerLock==='function'}
        <button id="look" aria-pressed={ui.locked} aria-keyshortcuts="L" aria-label={lookLabel} onclick={toggleLook}>
          <svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none" aria-hidden="true">
            <rect x="5" y="2" width="14" height="20" rx="7"/><path d="M12 6v5"/>
          </svg>
        </button>
      {/if}
      <button id="settings" aria-keyshortcuts={panelKeys.settings} aria-haspopup="dialog" aria-label={t('Settings')} onclick={()=>show('settings')}>
        <svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none" aria-hidden="true">
          <path d="M3 6h5m5 0h8M3 18h8m5 0h5M3 12h11m5 0h2"/>
          <circle cx="10" cy="6" r="2"/><circle cx="17" cy="12" r="2"/><circle cx="13" cy="18" r="2"/>
        </svg>
      </button>
      <button id="help" aria-keyshortcuts={panelKeys.help} aria-haspopup="dialog" aria-label={t('howToPlay')} onclick={()=>show('help')}>
        <svg fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14M5 9l4 .5M5 13l4 .5M15 9.5l4-.5m-4 4.5 4-.5"/></svg>
      </button>
    </div>
  </header>
  {/if}
  {#if !ui.profileSaved&&ui.menu}<div class="profile-warning" role="status">{t('profileSavedForThisVisitOnly')}</div>{/if}
  {#if ui.fatal}
    <section id="phase" bind:this={banner}>{t('webglRequired')}</section>
  {:else if ui.menu}
    <section class="masthead">
      <div class="brand">
        <div class="crest"><Logo/></div>
        <h1>{t('gameName')}</h1>
      </div>
      <nav aria-label={t('startGame')}>
        <button class="gold" onclick={connect}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5M3 12h13m-5-5 5 5-5 5"/></svg>
          {t('joinGame')}
        </button>
        <button onclick={()=>start(true)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m2 11 10-8 10 8M5 9v11h14V9m-7 1v7m-3.5-3.5h7"/></svg>
          {t('hostGame')}
        </button>
        <button onclick={()=>start()}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="7" width="16" height="13" rx="4"/><path d="M12 7V3H9M2 12v3m20-3v3M9 12v1m6-1v1m-5 4h4"/></svg>
          <span class="full-practice">{t('practiceWithBots')}</span>
          <span class="short-practice">{t('playWithBots')}</span>
        </button>
        <button id="settings" aria-haspopup="dialog" onclick={()=>show('settings')}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h5m5 0h8M3 18h8m5 0h5M3 12h11m5 0h2"/><circle cx="10" cy="6" r="2"/><circle cx="17" cy="12" r="2"/><circle cx="13" cy="18" r="2"/></svg>
          {t('Settings')}
        </button>
        <button id="help" aria-haspopup="dialog" onclick={()=>show('help')}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14M5 9l4 .5M5 13l4 .5M15 9.5l4-.5m-4 4.5 4-.5"/></svg>
          {t('howToPlay')}
        </button>
      </nav>
    </section>
    <div class={{'home-name':true,tall:ui.profile.animal==='Rabbit'||ui.profile.animal==='Deer'}}>
      <b>{ui.profile.name}</b>
      <button id="home-profile" aria-haspopup="dialog" aria-label={t('Character')} onclick={()=>show('profile')}>
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2">
          <path d="m4 16 13-13 4 4-13 13-5 1zM14 6l4 4"/>
        </svg>
      </button>
    </div>
  {:else if !revealing}
    {#if lobby}
      <section id="phase" bind:this={banner}>
        <small id="mode">{s.roster.length} / {count} {t('PLAYERS')}</small>
        <h1 id="title">{t(!s.online?'Practice':ui.hosting?'Lobby':'waitingForHost')}</h1>
        <div class="roster" aria-live="polite">
          {#if ui.outside.length}<span>{t('Waiting room')} · {ui.outside.length}</span>{/if}
          {#if s.bots.length}<span>{t('Bots')} × {s.bots.length}</span>{/if}
        </div>
        {#if (ui.hosting||!s.online)&&(error||n>s.roster.length)}
          <div id="hint" role="status">{error?t(error):t('waitingForNameMore',String(n-s.roster.length))}</div>
        {/if}
      </section>
      {#if ui.hosting||!s.online}
        <div id="controls" bind:this={actions}>
          <div class="actions">
            {#if ui.hosting}<button id="invite" onclick={connect}>{t('invitePlayer')}</button>{/if}
            <button id="setup" onclick={()=>show('setup')}>{t('gameSettings')}</button>
            <button id="act" class="gold" disabled={invitation.seating||!ready(s.setup,s.humans.length)} onclick={()=>start()}>{t(invitation.seating?'connecting':'startGame')}</button>
          </div>
        </div>
      {/if}
    {:else}
      <Game/>
    {/if}
    <footer>
      {#if lobby}
        <button id="profile" bind:this={profileButton} class={{overhead:ui.settings.cameraView!=='First person'}} title={t('Character')} aria-haspopup="dialog"
          aria-label={t('Character')+' · '+s.names[s.id]} onclick={()=>show('profile')}>
          <span>{s.names[s.id]}</span>
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2">
            <path d="m4 16 13-13 4 4-13 13-5 1zM14 6l4 4"/>
          </svg>
        </button>
      {:else if s.role!=='Undealt'}
        <MatchCard role={s.role}/>
      {/if}
      <div class="tools">
        {#if s.online}<Comms {toggleChat}/>{/if}
        {#if lobby}
          <button id="waiting-room" aria-label={t('enterWaitingRoom')} title={t('enterWaitingRoom')} onclick={changeCircle}>
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>
            </svg>
          </button>
        {/if}
        {#if !lobby&&ui.panel!=='secondaryAction'&&ui.panel!=='confirm'&&ui.panel!=='heal'}
          <SkipButton/>
        {/if}
      </div>
    </footer>
  {/if}
  {/if}
</div>
{#if ui.gesture&&!ui.menu&&ui.settings.cameraView==='First person'}
  <div class="gesture" role="status">
    {t(ui.gesture.kind==='nod'?'nod':'shakeHead')}
  </div>
{/if}
{#if ui.chatOpen}
  {#if ui.ghostChat||(ui.watch&&!ui.watch.lobby)}<ChatSidebar table byKey={false}/>{/if}
  <ChatSidebar byKey={chatByKey}/>
{/if}
<ResultBanner/>
{#if ui.panel}<Panels/>{/if}
{#if revealing&&!ui.menu&&s.role!=='Undealt'}
  <dialog {@attach revealRole} closedby="none" oncancel={e=>e.preventDefault()} aria-label={t('yourRole')}>
    <RoleReveal role={s.role} otherRole={s.partner?.role}/>
  </dialog>
{/if}
{#if ui.notificationOpen}<NightReport/>{/if}
