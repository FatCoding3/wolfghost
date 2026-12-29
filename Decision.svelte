<script lang="ts">
  import {spare} from './match'
  import {actionIcon,inspectionIcon,type StatusIcon} from './skillIcons'
  import {statusIconUrl} from './statusIcons'
  import {t,ui,panelKeys,dismissPanel,choose,decideHeal,aimSecondaryAction,
    secondaryLabel,useSecondaryAction,actionKey} from './session.svelte'
  import Notice from './Notice.svelte'

  let {mode}:{mode:'confirm'|'secondaryAction'|'heal'|'ballot'}=$props()
  let s=$derived(ui.view)
  let ballot=$derived(mode==='ballot')
  let heal=$derived(mode==='heal')
  let secondary=$derived(mode==='secondaryAction')
  let nomination=$derived(mode==='confirm'&&s.phase==='Nomination')
  let heading=$derived(ballot?'Voting':nomination?'Nomination':secondary?secondaryLabel(s):s.role)
  let icon:StatusIcon=$derived.by(():StatusIcon=>{
    if(ballot||nomination)return 'ballot'
    if(heal)return 'remedy'
    if(secondary){
      if(s.role==='Officer')return 'detained'
      if(s.role==='Priest')return 'remedy'
      return inspectionIcon(s.role)
    }
    return actionIcon(s.role)
  })
  let prompt=$derived(ballot?'exileName':heal?'useTheHealingPotionTonight':
    !secondary?actionKey():s.role==='Wolf Mage'?'checkSnoopName':
    s.role==='Officer'?'detainNameTonight':'throwHolyWaterAtName')
  let hint=$derived.by(()=>{
    if(!secondary)return ''
    if(s.role==='Priest')return t('holyWaterRisk')
    return s.arrestsLeft!=null?t('detentionsLeftName',String(s.arrestsLeft)):''
  })
  function answer(yes:boolean){
    if(ballot)choose(yes?s.accused:spare)
    else if(heal)decideHeal(yes)
    else if(!yes)dismissPanel()
    else if(secondary)useSecondaryAction()
    else choose(ui.confirmTarget)
  }
</script>

<section class={{decision:true,ballot}}>
  <div class="top">
    <img src={statusIconUrl(icon)} alt=""/>
    <b>{t(heading)}</b>
    <time>{Math.floor(ui.seconds/60)}:{String(ui.seconds%60).padStart(2,'0')}</time>
  </div>
  <h2><Notice message={prompt} name={s.names[ballot?s.accused:ui.confirmTarget]}/>{mode==='confirm'?'?':''}</h2>
  {#if hint}<p>{hint}</p>{/if}
  <div class="options">
    <button aria-keyshortcuts="N" disabled={(ballot||heal)&&!ui.seconds} onclick={()=>answer(false)}>
      {t(ballot?'Spare':heal?'No':'Cancel')}
    </button>
    <button id="confirm" class="gold" aria-keyshortcuts="Y" disabled={!ui.seconds} onclick={()=>answer(true)}>
      {t(ballot?'Exile':heal?'Yes':'Confirm')}
    </button>
  </div>
  {#if ballot&&s.dayTargets.length}
    <button class="water-action" aria-keyshortcuts={panelKeys.secondaryAction} data-mouse={t('rightClick')}
      disabled={!s.dayTargets.includes(ui.target)} onclick={aimSecondaryAction}>
      {t(secondaryLabel(s))}{s.dayTargets.includes(ui.target)?' · '+s.names[ui.target]:''}
    </button>
  {/if}
</section>

<style>
  :global(dialog:has(.decision)){width:min(410px,94vw);max-height:90dvh;padding:0;
    margin:auto auto 6dvh;border-color:#b19164;background:linear-gradient(145deg,#22314a,#10192c);box-shadow:0 15px 55px #0009}
  :global(dialog:has(.decision)::backdrop){background:#04091944}
  :global(dialog:has(.decision) #close){position:absolute;right:14px;top:14px}
  .decision{text-align:center;padding:0 22px 22px}
  .top{display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid #ffda9d38;
    color:#ffe1ac;font-size:14px;text-align:left}
  .ballot .top{padding-right:42px}
  img{width:44px;height:44px}
  time{margin-left:auto;font-weight:600;font-variant-numeric:tabular-nums;color:#d7e3f7}
  h2{font-size:clamp(21px,5vw,25px);line-height:1.3;margin:18px 0 0;overflow-wrap:anywhere;text-wrap:balance}
  p{margin:10px 0 0;font-size:14px;line-height:1.5;color:#d3deee;text-wrap:pretty}
  .options{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:22px}
  .options button{margin:0;min-width:0;padding:12px 8px;font-size:16px}
  .water-action{margin:14px 0 0}
  @media(max-height:440px){
    .decision{padding:0 16px 14px}
    h2{font-size:20px;margin-top:10px}
    p{font-size:13px;margin-top:6px}
    .options{margin-top:14px}
    .options button{padding:9px}
  }
</style>
