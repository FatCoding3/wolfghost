<script lang="ts">
  import {onMount} from 'svelte'
  import {descriptions} from "./deck"
  import {spare} from './match'
  import {t,ui,changeCircle,closePanel,show,choose,decideHeal,aimDayAction,useDayAction,point,actionLabel} from './session.svelte'
  import RoleArt from './RoleArt.svelte'
  import DeckView from './DeckView.svelte'
  import Setup from "./Setup.svelte"
  import Help from './Help.svelte'
  import Profile from './Profile.svelte'
  import Settings from './Settings.svelte'
  import {invitation} from './invitation.svelte'
  import Connection from './Connection.svelte'
  const titles={dayAction:'Holy water',heal:'Witch',profile:'Character',confirm:'Confirm',ballot:'Voting',deck:'Deck',setup:"Game settings",settings:'Settings',room:'Room',help:'How to play',disconnected:'Host disconnected',connect:'Connect'} as const
  let panel:HTMLDialogElement
  let s=$derived(ui.view)
  function dismiss(e:Event){
    if(ui.panel==='heal'){e.preventDefault();return}
    const cancel=ui.panel==='confirm'
    closePanel()
    if(cancel)point(-1)
  }
  onMount(()=>panel.showModal())
</script>
<dialog class={{utility:ui.panel==='room'||ui.panel==='connect'||ui.panel==='disconnected'}} bind:this={panel} oncancel={dismiss} aria-label={t(ui.panel==='dayAction'&&s.role==='Officer'?'Detention':ui.panel?titles[ui.panel]:'Menu')}>
  {#if ui.panel!=='confirm'&&ui.panel!=='dayAction'&&ui.panel!=='heal'}
    <button id="close" aria-label={t('Close')} onclick={dismiss}>×</button>
  {/if}
  {#if ui.panel==='dayAction'}
    <div class="decision water">
      <h2>{t(s.role==='Officer'?'Detain {name} tonight?':'Throw holy water at {name}?',s.names[ui.confirmTarget])}</h2>
      {#if s.role==='Priest'}<p>{t('If they are not a wolf, you die.')}</p>
      {:else if s.arrestsLeft!=null}<p>{t('Detentions left · {name}',String(s.arrestsLeft))}</p>{/if}
      <div class="options">
        <button onclick={dismiss}>{t('Cancel')}</button>
        <button id="confirm" class="gold" disabled={!ui.seconds} onclick={useDayAction}>{t('Confirm')}</button>
      </div>
    </div>
  {:else if ui.panel==='confirm'||ui.panel==='ballot'||ui.panel==='heal'}
    {#key s.token}
      <div class="decision">
        {#if ui.panel==='heal'}
          <h2>{t('Use the healing potion tonight?')}</h2>
          <div class="options">
            <button class="spare" aria-keyshortcuts="Y" disabled={!ui.seconds} onclick={()=>decideHeal(true)}>{t('Yes')}</button>
            <button aria-keyshortcuts="N" disabled={!ui.seconds} onclick={()=>decideHeal(false)}>{t('No')}</button>
          </div>
        {:else if ui.panel==='confirm'}
          <h2>{actionLabel(ui.confirmTarget)}?</h2>
          <div class="options">
            <button onclick={dismiss}>{t('Cancel')}</button>
            <button id="confirm" class="gold" disabled={!ui.seconds} onclick={()=>choose(ui.confirmTarget)}>{t('Confirm')}</button>
          </div>
        {:else}
          <div class="timer">{t('Voting')} · {Math.floor(ui.seconds/60)}:{String(ui.seconds%60).padStart(2,'0')}</div>
          <h2>{t('Exile {name}?',s.names[s.accused])}</h2>
          <div class="options">
            <button class="exile" aria-keyshortcuts="Y" disabled={!ui.seconds} onclick={()=>choose(s.accused)}>{t('Yes')}</button>
            <button class="spare" aria-keyshortcuts="N" disabled={!ui.seconds} onclick={()=>choose(spare)}>{t('No')}</button>
          </div>
          {#if s.dayTargets.length}
            <button class="water-action" aria-keyshortcuts="H" disabled={!s.dayTargets.includes(ui.target)} onclick={aimDayAction}>
              {t(s.role==='Officer'?'Detention':'Holy water')}{s.dayTargets.includes(ui.target)?' · '+s.names[ui.target]:''}
            </button>
          {/if}
        {/if}
      </div>
    {/key}
  {:else if ui.panel==='profile'}
    <Profile/>
  {:else if ui.panel==='settings'}
    <Settings/>
  {:else if ui.panel==='deck'}
    <DeckView deck={s.deck}/>
  {:else if ui.panel==='setup'}
    <Setup/>
  {:else if ui.panel==='connect'}
    <Connection/>
  {:else if ui.panel==='room'}
    <h2>{t(s.online?'Room':'Practice')}</h2>
    {#if s.role!=='Undealt'}
      <div class="private-role">
        <div><RoleArt role={s.role}/></div>
        <div><b>{t(s.role)}</b><br/>{t(descriptions[s.role])}</div>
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
    <button aria-keyshortcuts="K" onclick={()=>show('help')}>{t('How to play')}</button>
    {#if s.online&&!ui.hosting}
      <button onclick={changeCircle}>{t('Enter waiting room')}</button>
    {/if}
    <div class="exit">
      {#if ui.hosting}<span>{t('Ending this room disconnects everyone.')}</span>{/if}
      <button class={{danger:s.online}} onclick={()=>location.reload()}>{t(ui.hosting?'End room':s.online?'Leave room':'Main menu')}</button>
    </div>
  {:else if ui.panel==='disconnected'}
    <h2>{t('Host disconnected')}</h2><p>{t('The room has closed. Ask the host for a new invitation to play again.')}</p>
  {:else}
    <Help/>
  {/if}
  {#if ui.error&&ui.panel!=='settings'}<p role="alert">{t(ui.error)}</p>{/if}
</dialog>

<style>
  :global(dialog:has(.decision)){width:min(410px,94vw);padding:18px 22px 22px;
    margin:auto auto 7dvh;border-color:#caa36e;background:linear-gradient(145deg,#22314a,#10192c);box-shadow:0 15px 55px #0009}
  :global(dialog:has(.decision)::backdrop){background:#04091944}
  :global(dialog:has(.decision) #close){position:absolute;right:10px;top:8px}
  .decision{text-align:center}
  .water h2{padding:0 24px;overflow-wrap:anywhere;color:#b6efff}
  .water p{color:#ffcbab}
  .water-action{color:#b6efff;margin-top:14px}
  .timer{color:#ffda9d;font-weight:600;font-variant-numeric:tabular-nums}
  h2{font-size:25px;margin:14px 0 18px}
  .decision h2:first-child{margin-top:0}
  .options{display:flex;gap:10px}
  .options button{flex:1;margin:0;min-width:0;padding:12px 8px;font-size:16px}
  .exile{color:#ffbaa8;border-color:#db8067}
  .spare{color:#a7edce;border-color:#6eb799}
  .utility{padding:clamp(16px,4vw,24px);background:linear-gradient(145deg,#1d2b44,#0e182b);border-color:#ffd18b66;
    max-height:92dvh;box-shadow:0 16px 60px #0008}
  .utility #close{margin:0;line-height:1.4}
  .utility :global(h2){margin:0 44px 16px 0;font-size:clamp(21px,5vw,26px);text-wrap:balance}
  .exit,.private-role{display:flex;align-items:center;gap:10px;margin-top:12px}
  .private-role{font-size:14px;margin-bottom:18px}
  .private-role>div:first-child{flex:0 0 66px}
  .private-role b,.self{color:#ffda9d}
  .members{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 18px}
  .members span{font-size:13px;border-radius:12px;padding:4px 10px;background:#091225aa}
  .exit{border-top:1px solid #ffffff21;padding-top:16px;justify-content:flex-end;font-size:13px;color:#c4ccdb}
  .exit button{flex:none}
  .danger{color:#ffb59d;border-color:#ffb59d66}
</style>
