<script lang="ts">
  import Notice from './Notice.svelte'
  import {statusIconUrl} from './statusIcons'
  import {eventSeconds,outcomes,reportCards,reportMessage,reportTitle} from './nightEvents'
  import {finishReport,t,ui} from './session.svelte'

  let index=$state(0)
  let evening=$derived(ui.view.dayEvents.length>0)
  let day=$derived(ui.view.day-(evening&&ui.view.phase==='Night'?1:0))
  let cards=$derived(reportCards(evening?ui.view.dayEvents:ui.view.nightEvents))
  let card=$derived(cards[index])
  let outcome=$derived(outcomes[card.kinds[0]])
  let last=$derived(index+1===cards.length)
  function next(){
    if(last)finishReport()
    else index++
  }
  $effect(()=>{
    // Only a new card restarts the timer, never a network snapshot.
    const current=index
    const timer=setTimeout(()=>{if(current===index)next()},eventSeconds*1000)
    return ()=>clearTimeout(timer)
  })
</script>

<section class="report" style:--accent={outcome.color}>
  <header><span>{t(evening?'Day report':'Night report')} · {t(evening?'Day {name}':'Night {name}',String(day))}</span>
    <b>{index+1} / {cards.length}</b>
  </header>
  <div aria-live="polite" aria-atomic="true">
    {#key index}
      <div class="emblems">
        {#each card.kinds as kind}
          <img alt="" src={statusIconUrl(kind)}/>
        {/each}
      </div>
      <h2>{t(reportTitle(card.kinds))}</h2>
      <p><Notice {...reportMessage(card.kinds)} name={ui.view.names[card.target]}/>
        {#if card.role}<br/><strong>{t(card.role)}</strong>{/if}
      </p>
      <div class="track"><div style:animation-duration={eventSeconds+'s'}></div></div>
    {/key}
  </div>
  <button class="gold" onclick={next}>{t(last?'Done':'Next')} {last?'✓':'→'}</button>
</section>

<style>
  :global(dialog:has(.report)){padding:0;width:min(390px,92vw);border-color:#84745d;overflow:auto}
  .report{text-align:center;padding:20px 24px 24px;background:radial-gradient(ellipse at 50% 32%,#263954,transparent 63%),#101b30}
  .report header{position:static;display:flex;justify-content:space-between;align-items:center;font-size:13px;color:#ffe1ac}
  b{font-variant-numeric:tabular-nums}
  .emblems{display:flex;justify-content:center;gap:8px;margin:clamp(10px,3vh,26px) auto 12px}
  .emblems img{min-width:0;width:clamp(56px,11vh,84px);aspect-ratio:1;display:block;filter:drop-shadow(0 4px 10px #050e1c99)}
  h2{margin:0;color:var(--accent);font-size:23px}
  p{margin:6px 0 14px;min-height:3.1em;font-size:16px;overflow-wrap:anywhere}
  .track{height:3px;background:#ffffff21;border-radius:4px;overflow:hidden;margin-bottom:17px}
  .track div{background:var(--accent);height:100%;transform-origin:left;animation:countdown linear forwards}
  @keyframes countdown{to{transform:scaleX(0)}}
  button{width:100%}
  @media(max-height:410px){.report{padding:10px 18px}.emblems{margin:7px auto}p{min-height:0;margin:3px 0 10px}.track{margin-bottom:10px}}
</style>
