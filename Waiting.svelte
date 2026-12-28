<script lang="ts">
  import {ui,t,changeCircle} from './session.svelte'
  import Comms from './Comms.svelte'
  import type {WaitingView} from './waiting'
  let {watch,toggleChat}:{watch:WaitingView,toggleChat:()=>void}=$props()
  const self=$derived(ui.outside.find(p=>p.id===watch.id))
</script>
<div class="spectator">
  <header>
    <div class="controls">
      <select id="spectator-camera" aria-label={t('Camera')} bind:value={ui.follow} onchange={e=>e.currentTarget.blur()}>
        <option value={-1}>{t('Overview')}</option>
        {#each watch.table as player}
          <option value={player.id}>{player.name}</option>
        {/each}
      </select>
      {#if ui.follow>=0}
        <button id="flip" aria-label={t(ui.front?'Rear view':'Front view')} aria-keyshortcuts="C" title={t('Switch view')+' (C)'} onclick={()=>ui.front=!ui.front}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10a8 8 0 0 1 14-3l2 3m0-6v6h-6M20 14a8 8 0 0 1-14 3l-2-3m0 6v-6h6"/></svg>
          <span>{t(ui.front?'Rear view':'Front view')}</span>
        </button>
      {/if}
    </div>
    <div>
      <button id="switch-circle" class={{gold:!watch.queued}} onclick={changeCircle}>{t(watch.queued?'Cancel queue':watch.lobby?'Join the table':'Join next match')}</button>
      <button id="leave" aria-label={t('Leave room')} title={t('Leave room')} onclick={()=>location.reload()}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 3H4v18h6M9 12h12m-5-5 5 5-5 5"/></svg>
      </button>
    </div>
  </header>
  <footer>
    <div id="identity">
      <b>{self?.name}</b>
      <span role="status">{t(watch.lobby?'Shared chat':'Waiting room only')}</span>
    </div>
    <Comms {toggleChat}/>
  </footer>
</div>
<style>
  .spectator{position:fixed;inset:0;pointer-events:none;z-index:2}
  header,.controls{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
  header{justify-content:space-between}
  select{pointer-events:auto;max-width:40vw;color:#fff;background:#101a30ed;border:1px solid #ffdb9d55;border-radius:16px;padding:8px 14px;font:inherit}
  svg{margin:0;width:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linejoin:round;stroke-linecap:round}
  #flip,#leave{display:flex;align-items:center;justify-content:center;gap:6px}
  #leave{border-radius:50%;width:var(--bar-size);padding:0}
  #leave:hover{color:#ffb29a}
  @media(max-width:540px){select{max-width:26vw}#flip span{display:none}#flip{width:var(--bar-size);padding:0}header{row-gap:8px}}
  .controls{margin-left:0}
  #identity span{display:block;font-size:12px;color:#dbe7ff}
  @media(max-width:760px){button,select{padding:8px;font-size:12px}}
</style>
