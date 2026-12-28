<script lang="ts">
  import {onMount} from 'svelte'
  import {invitation,stopInvitation} from './invitation.svelte'
  import {t,ui,arrows,aimDayAction,initialize,applySettings,applyMix,show,press,start,connect} from './session.svelte'
  import {plannedSize,ready,setupError} from "./deck"
  import {count,openRoom,finished} from './match'
  import {cameraSteps,cameraViews} from './settings'
  import {announcement} from './i18n'
  import Comms from './Comms.svelte'
  import Waiting from './Waiting.svelte'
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
    if(e.target!==canvas||ui.panel||(ui.watch?ui.follow<0:ui.menu||ui.settings.cameraView==='First person')||!e.deltaY||e.ctrlKey||e.metaKey)return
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
    if(!ui.menu&&e.key.toUpperCase()==='K'){show('help');return}
    if(e.key.toUpperCase()==='M'&&(s.online||ui.watch)&&ui.settings.pushToTalk){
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
<div class={{home:ui.menu&&!ui.watch,lobby:!ui.menu&&lobby}}>
  {#if ui.watch}
    <Waiting watch={ui.watch} {toggleChat}/>
  {:else}
  {#if !ui.menu}
  <header>
      <button id="deck" title={t('Deck')} aria-label={t('Deck')} aria-keyshortcuts="D" aria-haspopup="dialog" onclick={()=>show('deck')}>
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round">
          <path d="M6 19 2 5l10-3 1 3"/><rect x="8" y="5" width="13" height="17" rx="2"/>
          <path d="m14.5 9 3 4.5-3 4.5-3-4.5z" fill="currentColor"/>
        </svg>
        <span>{t('Deck')}</span>
      </button>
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
      <button id="room" aria-keyshortcuts="B" onclick={()=>show('room')}>{t(s.online?'Room':'Menu')}</button>
    </div>
  </header>
  {/if}
  {#if !ui.profileSaved&&ui.menu}<div class="profile-warning" role="status">{t('Profile saved for this visit only.')}</div>{/if}
  {#if ui.fatal}
    <section id="phase">{t('Wolfghost needs WebGL 2. Enable hardware acceleration or try another browser.')}</section>
  {:else if ui.menu}
    <section class="masthead">
      <div class="brand">
        <div class="crest"><Logo/></div>
        <h1>Wolfghost</h1>
      </div>
      <nav aria-label={t('Start game')}>
        <button class="gold" onclick={connect} aria-keyshortcuts="J">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5M3 12h13m-5-5 5 5-5 5"/></svg>
          {t('Join game')}
        </button>
        <button onclick={()=>start(true)} aria-keyshortcuts="H">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m2 11 10-8 10 8M5 9v11h14V9m-7 1v7m-3.5-3.5h7"/></svg>
          {t('Host game')}
        </button>
        <button onclick={begin} aria-keyshortcuts="P">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="7" width="16" height="13" rx="4"/><path d="M12 7V3H9M2 12v3m20-3v3M9 12v1m6-1v1m-5 4h4"/></svg>
          <span class="full-practice">{t('Practice with bots')}</span>
          <span class="short-practice">{t('Play with bots')}</span>
        </button>
        <button id="settings" aria-keyshortcuts="G" aria-haspopup="dialog" onclick={()=>show('settings')}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h5m5 0h8M3 18h8m5 0h5M3 12h11m5 0h2"/><circle cx="10" cy="6" r="2"/><circle cx="17" cy="12" r="2"/><circle cx="13" cy="18" r="2"/></svg>
          {t('Settings')}
        </button>
        <button id="help" aria-keyshortcuts="K" aria-haspopup="dialog" onclick={()=>show('help')}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14M5 9l4 .5M5 13l4 .5M15 9.5l4-.5m-4 4.5 4-.5"/></svg>
          {t('How to play')}
        </button>
      </nav>
    </section>
    <div class={{'home-name':true,tall:ui.profile.animal==='Rabbit'||ui.profile.animal==='Deer'}}>
      <b>{ui.profile.name}</b>
      <button id="home-profile" aria-haspopup="dialog" title={t('Character')} aria-label={t('Character')} onclick={()=>show('profile')}>
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2">
          <path d="m4 16 13-13 4 4-13 13-5 1zM14 6l4 4"/>
        </svg>
      </button>
    </div>
  {:else}
    {#if lobby}
      <section id="phase">
        <small id="mode">{s.roster.length} / {count} {t('PLAYERS')}</small>
        <h1 id="title">{t(!s.online?'Practice':ui.hosting?'Lobby':'Waiting for host')}</h1>
        <div class="roster" aria-live="polite">
          <button id="profile" title={t('Character')} aria-label={t('Character')+' · '+s.names[s.id]} aria-keyshortcuts="P" onclick={()=>show('profile')}>
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2">
              <path d="m4 16 13-13 4 4-13 13-5 1zM14 6l4 4"/>
            </svg>
            {s.names[s.id]}
          </button>
          {#if ui.outside.length}<span>{t('Waiting room')} · {ui.outside.length}</span>{/if}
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
        <Comms {toggleChat}/>
      {/if}
    </footer>
  {/if}
  {/if}
</div>
{#if ui.gesture&&!ui.menu&&ui.settings.cameraView==='First person'}
  <div class="gesture" role="status">
    {t(ui.gesture.kind==='nod'?'↑ Nod':'↓ Shake head')}
  </div>
{/if}
{#if ui.chatOpen}<ChatSidebar/>{/if}
{#if ui.panel}<Panels/>{/if}
