<script lang="ts">
  import {ui} from './session.svelte'
  import {tick} from 'svelte'
  import {statusIconUrl} from './statusIcons'
  import Notice from './Notice.svelte'
  let resultBanner=$state<HTMLDivElement>()
  $effect(()=>{
    if(!ui.connectionNotices.length&&!ui.reconnecting)return
    const panel=ui.panel
    tick().then(()=>{
      if(panel!==ui.panel||!resultBanner?.isConnected)return
      resultBanner.hidePopover?.()
      resultBanner.showPopover?.()
    })
  })
</script>

{#if ui.connectionNotices.length||ui.reconnecting}
  <div bind:this={resultBanner} class="result-banner" popover="manual" role="status">
    {#if ui.reconnecting}<div><img src={statusIconUrl('disconnected')} alt=""/><Notice message="reconnecting"/></div>{/if}
    {#each ui.connectionNotices as notice (notice.id)}
      <div>{#if notice.message==='playerOffline'}<img src={statusIconUrl('disconnected')} alt=""/>{/if}<Notice message={notice.message} name={notice.name}/></div>
    {/each}
  </div>
{/if}

<style>
  .result-banner{position:fixed;inset:clamp(10px,4vh,44px) 0 auto;margin:0 auto;max-width:min(90vw,520px);
    pointer-events:none;text-align:center;color:#b6efff;background:#0b1c30fa;border:1px solid #79cfe9;
    padding:12px 18px;border-radius:14px;box-shadow:0 6px 24px #0008;font-weight:600;z-index:5}
  img{width:30px;vertical-align:middle;margin-right:8px}
  .result-banner div+div{margin-top:6px}
</style>
