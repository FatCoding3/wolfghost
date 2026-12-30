<script lang="ts">
  import {t,ui} from './session.svelte'
  import {finished} from './match'
  import Notice from './Notice.svelte'
  import {statusIconUrl} from './statusIcons'

  let s=$derived(ui.view)
  let done=$derived(finished(s.phase))
  let night=$derived(s.phase==='Night')
  let voting=$derived(s.phase==='Voting')
  let pairing=$derived(night&&s.nightStep==='Pairing')
  let clock=$derived(Math.floor(ui.seconds/60)+':'+String(ui.seconds%60).padStart(2,'0'))
  let news=$derived.by(()=>{
    if(s.phase==='Discussion'&&s.nightEvents.length)return ''
    if(pairing)return t(s.role!=='Cupid'?'cupidIsChoosingTheLovers':s.couple.length===0?'chooseTheFirstLover':'chooseTheSecondLover')
    if(night&&s.nightStep==='Lovers')return t(s.channel==='Lovers'?'youCanTalkPrivatelyNow':'theLoversAreTalking')
    if(night&&s.role==='Hound'&&s.day===1)return t('houndFirstNight')
    if(s.firstComparison!=null)return t('firstComparisonName',s.names[s.firstComparison])
    if(s.dayEvents.length)return ''
    if(voting&&s.accused===s.id)return t('theVillageIsVotingOnYou')
    return s.news
  })
</script>

<section id="phase">
  <small id="mode">
    {#if !night||s.nightStep!=='Hunt'}{t(s.isNight?'NIGHT':'DAY')} {s.day} · {/if}
    {s.alive.filter(Boolean).length} {t('ALIVE')}
  </small>
  <div class="headline">
    <h1 id="title">{night?s.nightStep==='Hunt'?t('nightName',String(s.day)):t(s.nightStep):t(s.phase)}{voting&&s.nominees.length>1?' · '+(s.nominees.indexOf(s.accused)+1)+'/'+s.nominees.length:''}</h1>
    {#if s.hunter>=0}<b>{s.names[s.hunter]}</b>{/if}
    {#if !done&&s.phase!=='Reveal'}<time>{clock}</time>{/if}
  </div>
  {#if night&&s.nightStep==='Lovers'&&s.news&&!s.dayEvents.length}<div><Notice line={s.news}/></div>{/if}
  {#if done&&s.inLoversTeam&&s.phase!=='Lovers win'&&s.phase!=='Draw'}
    <div>{t('loversLost')}</div>
  {/if}
  {#if news}<span id="news"><Notice line={news}/></span>{/if}
  {#if s.detained}<div class="detained"><img src={statusIconUrl('detained')} alt=""/>{t('detainedYourAbilitiesAreBlocked')}</div>
  {:else if !night&&!done&&s.scheduled!=null}<div><Notice message={'scheduledPrisoner'} name={s.names[s.scheduled]}/></div>{/if}
  {#if s.silenced}<div>{t('silencedToday')}</div>{/if}
  {#if s.linkedDeath>=0&&!s.dayEvents.length&&!s.nightEvents.some(e=>e.kind==='heartbreak'&&e.target===s.linkedDeath)}<div><Notice message={'nameDiedOfHeartbreak'} name={s.names[s.linkedDeath]}/></div>{/if}
</section>

<style>
  .detained img{width:26px;vertical-align:middle;margin-right:5px}
  .headline b{color:#ffda8c}
  .headline{display:flex;align-items:center;justify-content:center;gap:12px;margin:3px 0}
  time{font:700 clamp(16px,2vw,23px)/1.2 system-ui;font-variant-numeric:tabular-nums;
    color:#ffda9d;border-left:1px solid #ffda9d70;padding-left:12px}
</style>
