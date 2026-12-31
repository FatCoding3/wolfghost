<script lang="ts">
  import {onMount,type Snippet} from 'svelte'
  import {statusIconUrl} from './statusIcons'
  import {eventSeconds} from './nightEvents'
  import {t} from './session.svelte'

  let {heading,detail,title,icons,accent,last,next,children}:{
    heading:string,detail?:string,title:string,icons:Parameters<typeof statusIconUrl>[0][],
    accent:string,last:boolean,next:()=>void,children:Snippet
  }=$props()
  onMount(()=>{
    const timer=setTimeout(next,eventSeconds*1000)
    return ()=>clearTimeout(timer)
  })
</script>

<section class="report" style:--accent={accent}>
  <header><span>{heading}</span>{#if detail}<b>{detail}</b>{/if}</header>
  <div aria-live="polite" aria-atomic="true">
    <div class="emblems">
      {#each icons as kind}<img alt="" src={statusIconUrl(kind)}/>{/each}
    </div>
    <h2 id="report-title">{title}</h2>
    <p>{@render children()}</p>
    <div class="track"><div style:animation-duration={eventSeconds+'s'}></div></div>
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
