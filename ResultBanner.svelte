<script lang="ts">
  import {ui} from './session.svelte'
  import {tick} from 'svelte'
  import {eventSeconds} from './nightEvents'
  import Notice from './Notice.svelte'
  let s=$derived(ui.view)
  let resultNotice=$state.raw<typeof s.waterResult>()
  let resultBanner=$state<HTMLDivElement>()
  let lastVictim:number|undefined
  $effect(()=>{
    const result=s.waterResult
    if(result&&result.victim!==lastVictim)resultNotice=result
    lastVictim=result?.victim
  })
  $effect(()=>{
    if(!resultNotice)return
    const timer=setTimeout(()=>resultNotice=undefined,eventSeconds*1000)
    return ()=>clearTimeout(timer)
  })
  $effect(()=>{
    if(!resultNotice&&!ui.connectionNotices.length&&!ui.reconnecting)return
    // Keep the result above a ballot or Hunter dialog without taking focus.
    const panel=ui.panel
    tick().then(()=>{
      if(panel!==ui.panel||!resultBanner?.isConnected)return
      resultBanner.hidePopover?.()
      resultBanner.showPopover?.()
    })
  })
</script>

{#if resultNotice||ui.connectionNotices.length||ui.reconnecting}
  <div bind:this={resultBanner} class="result-banner" popover="manual" role="status">
    {#if ui.reconnecting}<div><Notice message="reconnecting"/></div>{/if}
    {#each ui.connectionNotices as notice (notice.id)}
      <div><Notice message={notice.message} name={notice.name}/></div>
    {/each}
    {#if resultNotice}
      <div><Notice message={resultNotice.wolf?'holyWaterSuccess':'holyWaterFailure'} name={s.names[resultNotice.victim]}/></div>
    {/if}
  </div>
{/if}

<style>
  .result-banner{position:fixed;inset:clamp(10px,4vh,44px) 0 auto;margin:0 auto;max-width:min(90vw,520px);
    pointer-events:none;text-align:center;color:#b6efff;background:#0b1c30fa;border:1px solid #79cfe9;
    padding:12px 18px;border-radius:14px;box-shadow:0 6px 24px #0008;font-weight:600;z-index:5}
  .result-banner div+div{margin-top:6px}
</style>
