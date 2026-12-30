<script lang="ts">
  import {ui,t} from './session.svelte'
  import {hostWaitingSeat} from './waiting'
  let people=$derived([
    ...ui.view.humans.filter(id=>id!==0).map(id=>({id,name:ui.view.names[id],status:ui.view.alive[id]?'Living':'Ghost'} as const)),
    ...ui.outside.filter(p=>p.id!==hostWaitingSeat).map(({id,name})=>({id,name,status:'Waiting room'} as const))
  ])
</script>

<div class="players">
  {#each people as {id,name,status} (id)}
    <div class="player">
      <label>
        <span>{name} · {t(status)}</span>
        <output>{ui.playerMuted[id]?0:ui.playerVolumes[id]}%</output>
        <input type="range" aria-label={name} min="0" max="100" step="5"
          disabled={ui.playerMuted[id]} bind:value={ui.playerVolumes[id]}/>
      </label>
      <button aria-pressed={ui.playerMuted[id]} aria-label={t('muteName',name)}
        onclick={()=>ui.playerMuted[id]=!ui.playerMuted[id]}>
        {t(ui.playerMuted[id]?'Unmute':'Mute')}
      </button>
    </div>
  {:else}
    <p class="note">{t('playerControlsHint')}</p>
  {/each}
</div>

<style>
  .players{max-height:46dvh;overflow:auto;scrollbar-width:thin}
  .player{display:flex;align-items:center;gap:12px;padding:4px 0;border-bottom:1px solid #ffefcd24}
  label{flex:1;font-size:14px}
  output{float:right;color:#ffcf89;font-variant-numeric:tabular-nums}
  input{display:block;padding:0;margin:7px 0 0;accent-color:#ffcf89}
  button{font-size:12px;padding:9px 6px;margin:0;min-width:76px}
  [aria-pressed=true]{color:#ffb69d;border-color:#ffb69d}
</style>
