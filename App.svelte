<script lang="ts">
  import {onMount,untrack} from 'svelte'
  import {invitation,updateQueue,stopInvitation} from './invitation.svelte'
  import {t,ui,arrows,aimDayAction,initialize,applySettings,applyMix,show,press,start,connect,toggleMic} from './session.svelte'
  import {plannedSize,ready,setupError} from "./deck"
  import {count,openRoom,finished} from './match'
  import {cameraSteps,cameraViews} from './settings'
  import {announcement} from './i18n'
  import Logo from './Logo.svelte'
  import Game from './Game.svelte'
  import ChatSidebar from './ChatSidebar.svelte'
  import Panels from './Panels.svelte'

  let canvas:HTMLCanvasElement
  let s=$derived(ui.view)
  let pack=$derived(finished(s.phase)?s.pack:s.pack.filter(id=>id!==s.id))
  let lookLabel=$derived(t('Mouse look')+' · '+t(ui.locked?'On':'Off'))
  let lobby=$derived(s.phase==='Lobby')
  let n=$derived(plannedSize(s.setup,s.humans.length))
  let error=$derived(setupError(s.setup,s.humans.length))
  onMount(()=>{
    const dispose=initialize(canvas)
    document.addEventListener('pointerlockchange',lockChanged)
    return ()=>{
      document.removeEventListener('pointerlockchange',lockChanged)
      release()
      stopInvitation()
      dispose?.()
    }
  })
  let queueReason=$derived(!lobby?'playing':s.roster.length>=count?'full':'')
  $effect(()=>{
    const reason=queueReason
    untrack(()=>updateQueue(reason))
  })
  $effect(applySettings)
  $effect(applyMix)
  let playing=$derived(!ui.menu&&!openRoom(s.phase))
  let canLock=$derived(playing&&!ui.panel&&!ui.chatOpen)
  function release(){
    if(document.pointerLockElement===canvas)document.exitPointerLock()
  }
  function lockChanged(){
    ui.locked=document.pointerLockElement===canvas
    if(ui.locked){
      if(!canLock)release()
    }
  }
  let resumeLook=false
  $effect(()=>{
    if(!playing){
      resumeLook=false
      release()
    }else if(ui.panel||ui.chatOpen){
      if(document.pointerLockElement===canvas)resumeLook=true
      release()
    }else if(resumeLook){
      resumeLook=false
      if(document.hasFocus())lock()
    }
  })
  function lock(){
    if(!canLock||document.pointerLockElement||!canvas.requestPointerLock)return
    try{
      canvas.requestPointerLock()?.catch(()=>{/* Drag remains available if the browser declines. */})
    }catch{/* Pointer lock can be unavailable in embedded browsers. */}
  }
  function begin(e:MouseEvent){
    start()
    const type=(e as PointerEvent).pointerType
    if(ui.settings.mouseLook&&(type==='mouse'||(!type&&matchMedia('(pointer:fine)').matches)))lock()
  }
  function toggleChat(){
    ui.chatOpen=!ui.chatOpen
    if(ui.chatOpen){
      press(false)
      ui.unread=0
    }
  }
  function toggleLook(){
    if(ui.chatOpen){ui.chatOpen=false;resumeLook=false}

    if(document.pointerLockElement===canvas)release()
    else lock()
  }
  let lastZoom=-Infinity
  function zoom(e:WheelEvent){
    if(e.target!==canvas||ui.menu||ui.panel||ui.settings.cameraView==='First person'||!e.deltaY||e.ctrlKey||e.metaKey)return
    // Coalesce trackpad events from one scroll gesture.
    const elapsed=e.timeStamp-lastZoom
    lastZoom=e.timeStamp
    if(elapsed<100&&Math.abs(e.deltaY)<50)return
    const index=cameraSteps.indexOf(ui.settings.cameraDistance)+Math.sign(e.deltaY)
    if(cameraSteps[index])ui.settings.cameraDistance=cameraSteps[index]
  }
  function keydown(e:KeyboardEvent){
    if(e.key==='Escape'&&ui.chatOpen&&!e.isComposing){
      toggleChat()
      return
    }
    if(e.repeat||e.target instanceof HTMLSelectElement||e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement)return
    if(e.key==='Escape'&&ui.locked)release()
    if(e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return
    if(ui.panel){
      if(ui.panel==='ballot'&&s.dayTargets.length){
        if(e.key.toUpperCase()==='H'){e.preventDefault();aimDayAction();return}
        if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();arrows(e.key);return}
      }
      if((ui.panel==='ballot'||ui.panel==='heal')&&/^[yn]$/i.test(e.key)){
        e.preventDefault()
        document.querySelector<HTMLButtonElement>(`dialog button[aria-keyshortcuts="${e.key.toUpperCase()}"]`)?.click()
      }
      return
    }
    if(e.key.toUpperCase()==='M'&&s.online&&ui.settings.pushToTalk){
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
    // The key printed on each visible button is also its binding.
    const key=e.key.toUpperCase()
    if(!/^[A-Z]$/.test(key))return
    const button=document.querySelector<HTMLButtonElement>(`button[aria-keyshortcuts="${key}"]:enabled`)
    if(button){
      e.preventDefault()
      button.click()
    }
  }
</script>

<svelte:window onwheel={zoom} onkeydown={keydown} onkeyup={e=>{if(e.key.toUpperCase()==='M')press(false)}} onblur={()=>{press(false);release()}}/>
<canvas bind:this={canvas} id="scene" aria-label={t('Look around the campfire')}></canvas>
<div class={{home:ui.menu,lobby:!ui.menu&&lobby}}>
  <header>
    {#if ui.menu}
      <button id="language" lang={ui.settings.language==='en'?'vi':'en'}
        onclick={()=>ui.settings.language=ui.settings.language==='en'?'vi':'en'}>
        {ui.settings.language==='en'?'Tiếng Việt':'English'}
      </button>
    {:else}
      <button id="deck" aria-keyshortcuts="D" aria-haspopup="dialog" onclick={()=>show('deck')}>
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round">
          <path d="M6 19 2 5l10-3 1 3"/><rect x="8" y="5" width="13" height="17" rx="2"/>
          <path d="m14.5 9 3 4.5-3 4.5-3-4.5z" fill="currentColor"/>
        </svg>
        {t('Deck')}
      </button>
    {/if}
    <div>
      {#if playing&&typeof document.documentElement.requestPointerLock==='function'}
        <button id="look" aria-pressed={ui.locked} aria-keyshortcuts="L" aria-label={lookLabel} title={lookLabel} onclick={toggleLook}>
          <svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none" aria-hidden="true">
            <rect x="5" y="2" width="14" height="20" rx="7"/><path d="M12 6v5"/>
          </svg>
        </button>
      {/if}
      <button id="settings" aria-keyshortcuts="G" aria-label={t('Settings')} title={t('Settings')} onclick={()=>show('settings')}>
        <svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none" aria-hidden="true">
          <path d="M3 6h5m5 0h8M3 18h8m5 0h5M3 12h11m5 0h2"/>
          <circle cx="10" cy="6" r="2"/><circle cx="17" cy="12" r="2"/><circle cx="13" cy="18" r="2"/>
        </svg>
      </button>
      <button id="help" aria-keyshortcuts="K" aria-label={t('How to play')} onclick={()=>show('help')}>?</button>
      {#if !ui.menu}<button id="room" aria-keyshortcuts="B" onclick={()=>show('room')}>{t(s.online?'Room':'Menu')}</button>{/if}
    </div>
  </header>
  {#if ui.fatal}
    <section id="phase">{t('Wolfghost needs WebGL 2. Enable hardware acceleration or try another browser.')}</section>
  {:else if ui.menu}
    <section class="masthead">
      <div class="crest"><Logo/></div>
      <h1>Wolfghost</h1>
    </section>
    <nav aria-label={t('Start game')}>
      <div class="options">
        <button class="gold" onclick={connect} aria-keyshortcuts="J">{t('Join game')}</button>
        <button onclick={()=>start(true)} aria-keyshortcuts="H">{t('Host game')}</button>
      </div>
      <button class="plain" onclick={begin} aria-keyshortcuts="P">{t('Practice with bots')}</button>
    </nav>
  {:else}
    {#if lobby}
      <section id="phase">
        <small id="mode">{s.roster.length} / {count} {t('PLAYERS')}</small>
        <h1 id="title">{t(!s.online?'Practice':ui.hosting?'Lobby':'Waiting for host')}</h1>
        <div class="roster" aria-live="polite">
          <button id="profile" aria-keyshortcuts="P" onclick={()=>show('profile')}>
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2">
              <path d="m4 16 13-13 4 4-13 13-5 1zM14 6l4 4"/>
            </svg>
            {t('Character')} · {s.names[s.id]}
          </button>
          {#if s.online&&!ui.hosting}<span>{s.names[0]} · {t('Host')}</span>{/if}
          {#if ui.hosting&&invitation.waiting}<span>{t('Waiting room')} · {invitation.waiting}</span>{/if}
          {#if s.bots.length}<span>{t('Bots')} × {s.bots.length}</span>{/if}
        </div>
        {#if (ui.hosting||!s.online)&&(error||n>s.roster.length)}
          <div id="hint" role="status">{error?t(error):t('Waiting for {name} more',String(n-s.roster.length))}</div>
        {/if}
      </section>
      {#if ui.hosting||!s.online}
        <div id="controls">
          <div class="actions">
            {#if ui.hosting}<button id="invite" aria-keyshortcuts="I" onclick={connect}>{t('Invite player')}</button>{/if}
            <button id="setup" aria-keyshortcuts="F" onclick={()=>show('setup')}>{t('Game settings')}</button>
            <button id="act" aria-keyshortcuts="E" class="gold" disabled={invitation.seating||!ready(s.setup,s.humans.length)} onclick={begin}>{t(invitation.seating?'Connecting…':'Start game')}</button>
          </div>
        </div>
      {/if}
    {:else}
      <Game {begin}/>
    {/if}
    <footer>
      {#if !lobby}
        <div id="identity">
          <b id="role">{t(s.alive[s.id]||s.hunter===s.id?s.role:'Ghost')} <span>{s.names[s.id]}</span></b>
          {#if s.partner}
            <div class="couple">♥ {s.names[s.partner.id]} · {t(s.partner.role)}</div>
          {:else if s.couple.length}
            <div class="couple">♥ {s.couple.map(id=>s.names[id]).join(' · ')}</div>
          {/if}
          {#if s.interrogation!=null}
            <div class="channel">{t('Interrogation')} · {s.names[s.interrogation]}</div>
          {:else if s.phase==='Night'&&s.nightStep==='Hunt'&&s.allowed&&s.online&&!pack.length}
            <div class="channel">{t(s.channel==='Ghosts'?(s.deck.Medium?'Medium and ghosts':'Ghosts'):'Pack')}</div>
          {/if}
          {#if s.recruited}<div class="channel">{t('You have joined a cult.')}</div>{/if}
          {#if s.recruits.length}<div class="channel">{t('Recruited')} · {s.recruits.map(i=>s.names[i]).join(', ')}</div>{/if}
          {#if pack.length||s.secret}
            <div id="secret">{pack.length?t('Pack')+' · '+pack.map(i=>s.names[i]).join(', '):announcement(ui.settings.language,s.secret)}</div>
          {/if}
        </div>
      {/if}
      {#if s.online}
        <div class="tools">
          <button id="mic" aria-keyshortcuts="M" class={{live:ui.mic.enabled}} aria-pressed={ui.mic.enabled}
            disabled={ui.mic.busy&&!ui.settings.pushToTalk}
            onpointerdown={e=>{
              if(!ui.settings.pushToTalk||!e.isPrimary||e.button!==0)return
              e.currentTarget.setPointerCapture(e.pointerId)
              press(true)
            }}
            onlostpointercapture={()=>press(false)}
            onpointercancel={()=>press(false)}
            oncontextmenu={e=>{if(ui.settings.pushToTalk)e.preventDefault()}}
            onclick={()=>{if(!ui.settings.pushToTalk)void toggleMic()}}>
            {t(!s.allowed?'Muted':ui.mic.enabled?'Mic on':ui.settings.pushToTalk?'Hold to speak':'Mic off')}
          </button>
          <button id="chat" aria-keyshortcuts="T" aria-expanded={ui.chatOpen} aria-controls="chat-sidebar" onclick={toggleChat}>{t('Chat')}{ui.unread?' ('+ui.unread+')':''}</button>
        </div>
      {/if}
    </footer>
  {/if}
</div>
{#if ui.gesture&&!ui.menu&&ui.settings.cameraView==='First person'}
  <div class="gesture" role="status">
    {t(ui.gesture.kind==='nod'?'↑ Nod':'↓ Shake head')}
  </div>
{/if}
{#if ui.chatOpen}<ChatSidebar/>{/if}
{#if ui.panel}<Panels/>{/if}
