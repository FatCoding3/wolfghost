<script lang="ts">
  import {ui,t,changeCircle} from './session.svelte'
  import TableButtons from './TableButtons.svelte'
  import PhaseBanner from './PhaseBanner.svelte'
  import Comms from './Comms.svelte'
  import {hostWaitingSeat,type WaitingView} from './waiting'
  let {watch,toggleChat}:{watch:WaitingView,toggleChat:()=>void}=$props()
  const local=$derived(watch.id===hostWaitingSeat)
  const exitLabel=$derived(t(ui.hosting?'endRoom':local?'mainMenu':'leaveRoom'))
</script>
<div class="spectator">
  <header>
    <div class="controls">
      <div class="camera">
        <select id="spectator-camera" aria-label={t('Camera')} bind:value={ui.follow} onchange={e=>e.currentTarget.blur()}>
          <option value={-1}>{t('Overview')}</option>
          {#each watch.table as player}
            <option value={player.id}>{player.name}</option>
          {/each}
        </select>
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 8 5 5 5-5"/></svg>
      </div>
      {#if ui.follow>=0}
        <button id="flip" aria-label={t(ui.front?'rearView':'Front view')} aria-keyshortcuts="C" onclick={()=>ui.front=!ui.front}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10a8 8 0 0 1 14-3l2 3m0-6v6h-6M20 14a8 8 0 0 1-14 3l-2-3m0 6v-6h6"/></svg>
          <span>{t(ui.front?'rearView':'Front view')}</span>
        </button>
      {/if}
      <div class="table-buttons"><TableButtons lobby={watch.lobby}/></div>
    </div>
    <div>
      <button id="switch-circle" class={{gold:!watch.queued}} onclick={changeCircle}>{t(watch.queued?'cancelQueue':watch.lobby?'joinTheTable':'joinNextMatch')}</button>
      <button id="leave" class="danger" aria-label={exitLabel} title={exitLabel}
        onclick={()=>{if(!ui.hosting||window.confirm(t('endingThisRoomDisconnectsEveryone')))location.reload()}}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 3H4v18h6M9 12h12m-5-5 5 5-5 5"/></svg>
      </button>
    </div>
  </header>
  {#if !watch.lobby}<PhaseBanner/>{/if}
  {#if !local||ui.hosting}
    <footer><div class="tools"><Comms {toggleChat}/></div></footer>
  {/if}
</div>
<style>
  .spectator{position:fixed;inset:0;pointer-events:none;z-index:2}
  header{display:flex;align-items:flex-start;justify-content:space-between;gap:6px;flex-wrap:wrap}
  .controls{display:grid;grid-template-columns:auto auto;align-items:center;gap:12px 6px;margin-left:0}
  .table-buttons{grid-column:1/-1;display:flex;gap:10px}
  .camera{position:relative;display:grid;align-items:center}
  .camera svg{position:absolute;right:11px;color:#ffda9d;pointer-events:none}
  select{appearance:none;pointer-events:auto;max-width:40vw;padding:8px 38px 8px 14px;text-overflow:ellipsis}
  svg{color:inherit;margin:0;width:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linejoin:round;stroke-linecap:round}
  @media(max-width:1040px){
    .spectator header{position:relative;inset:auto;margin:var(--bar-top) 3% 8px}
    .spectator :global(#phase){position:relative;inset:auto;width:94%}
    #flip span{display:none}
  }
  #flip,#leave{display:flex;align-items:center;justify-content:center;gap:6px}
  #leave{border-radius:50%;width:var(--bar-size);padding:0}
  @media(max-width:540px){select{max-width:max(108px,26vw)}#flip span{display:none}#flip{width:var(--bar-size);padding:0}header{row-gap:8px}}
  @media(max-width:760px){button{padding:8px;font-size:12px}select{padding:8px 29px 8px 9px}.camera svg{right:6px}}
</style>
