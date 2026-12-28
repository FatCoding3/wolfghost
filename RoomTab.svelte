<script lang="ts">
  import RoleNotes from './RoleNotes.svelte'
  import {descriptions} from "./deck"
  import RoleArt from './RoleArt.svelte'
  import {invitation} from './invitation.svelte'
  import {t,ui,changeCircle} from './session.svelte'
  let s=$derived(ui.view)
</script>

<section class="box">
  <h3>{t(s.online?'Room':'Practice')}</h3>
  {#if s.role!=='Undealt'}
    <div class="private-role">
      <div><RoleArt role={s.role}/></div>
      <div>
        <b>{t(s.role)} · {s.names[s.id]}{!s.alive[s.id]&&s.hunter!==s.id?' · '+t('Ghost'):''}</b>
        <div>{t(descriptions[s.role])}</div>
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
    <p>{t('Room code')} · <strong>{invitation.code}</strong> · {t('Waiting room')} · {ui.outside.length}</p>
  {/if}
  {#if s.online&&!ui.hosting}
    <button onclick={changeCircle}>{t('Enter waiting room')}</button>
  {/if}
  <div class="exit">
    {#if ui.hosting}<span>{t('Ending this room disconnects everyone.')}</span>{/if}
    <button class={{danger:s.online}} onclick={()=>location.reload()}>{t(ui.hosting?'End room':s.online?'Leave room':'Main menu')}</button>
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
