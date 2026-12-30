<script lang="ts">
  import PlayerVolumes from './PlayerVolumes.svelte'
  import RoleNotes from './RoleNotes.svelte'
  import RoleArt from './RoleArt.svelte'
  import {invitation} from './invitation.svelte'
  import {cardText,t,ui} from './session.svelte'
  let s=$derived(ui.view)
</script>

<section class="box">
  <h3>{t(s.online||ui.hosting?'Room':'Practice')}</h3>
  {#if !ui.watch&&s.role!=='Undealt'}
    <div class="private-role">
      <div><RoleArt role={s.role}/></div>
      <div>
        <b>{t(s.role)} · {s.names[s.id]}{!s.alive[s.id]&&s.hunter!==s.id?' · '+t('Ghost'):''}</b>
        <div>{cardText(s.role,s.inLoversTeam).summary}</div>
        <RoleNotes/>
      </div>
    </div>
  {/if}
  {#if s.online}
    <small>{t('Connected')} · {s.humans.length}</small>
    <div class="members">
      {#each s.humans as id (id)}
        <span class={{self:id===s.id}}>{s.names[id]}{id===0?' · '+t('Host'):''}{id===s.id?' · '+t('You'):''}</span>
      {/each}
      {#if s.bots.length}<span>{t('Bots')} × {s.bots.length}</span>{/if}
    </div>
  {/if}
  {#if ui.hosting&&invitation.status==='ready'}
    <p>{t('roomCode')} · <strong>{invitation.code}</strong> · {t('Waiting room')} · {ui.outside.length}</p>
  {/if}
  {#if ui.hosting}
    <h3>{t('playerVolumes')}</h3>
    <small>{t('roomVolumeHint')}</small>
    <PlayerVolumes/>
  {/if}
  <div class="exit">
    {#if ui.hosting}<span>{t('endingThisRoomDisconnectsEveryone')}</span>{/if}
    <button class={{danger:s.online||ui.hosting}} onclick={()=>location.reload()}>{t(ui.hosting?'endRoom':s.online?'leaveRoom':'mainMenu')}</button>
  </div>
</section>

<style>
  .exit,.private-role{display:flex;align-items:center;gap:10px;margin-top:12px}
  .private-role{overflow-wrap:anywhere;font-size:14px;margin-bottom:18px}
  .private-role>div:first-child{flex:0 0 66px}
  .private-role b,.self{color:#ffda9d}
  .members{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 18px}
  .members span{font-size:13px;border-radius:12px;padding:4px 10px;background:#091225aa}
  .exit{flex-wrap:wrap;border-top:var(--line);padding-top:16px;justify-content:flex-end;font-size:13px;color:#c4ccdb}
  .exit button{flex:none;margin-left:auto}
</style>
