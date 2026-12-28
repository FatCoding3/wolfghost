<script lang="ts" generics="Tab extends TextKey">
  import type {Snippet} from 'svelte'
  import type {TextKey} from './i18n'
  import {t} from './session.svelte'
  let {title,tabs,active=$bindable(),children,actions}:{
    title:TextKey,tabs:readonly Tab[],active:Tab,children:Snippet,actions?:Snippet
  }=$props()
</script>

<div class="panel-layout">
  <h2>{t(title)}</h2>
  <div class="tabs">
    {#each tabs as label}
      <button aria-pressed={active===label} onclick={()=>active=label}>{t(label)}</button>
    {/each}
  </div>
  {#key active}
    <div class="content">{@render children()}</div>
  {/key}
  {#if actions}<div class="actions">{@render actions()}</div>{/if}
</div>

<style>
  :global(dialog:has(.panel-layout)){width:min(790px,96vw);max-width:96vw;max-height:94dvh;padding:0;overflow:hidden;
    border:1px solid #b1916499;background:radial-gradient(ellipse at top left,#24334e,transparent 68%),#111a2d;box-shadow:0 20px 65px #000a}
  :global(dialog:has(.panel-layout) #close){position:absolute;right:16px;top:13px;margin:0;width:36px;height:36px;border-radius:50%;padding:0}
  .panel-layout{display:flex;flex-direction:column;max-height:calc(94dvh - 2px);--pad:22px;--gap:14px;--line:1px solid #c6dcff22}
  h2{display:flex;align-items:center;justify-content:center;gap:14px;margin:0;padding:15px 52px;color:#ffe1ab;font-size:27px;line-height:32px}
  h2:before,h2:after{content:'';width:15%;height:1px;background:linear-gradient(90deg,transparent,#ffd18b88)}
  h2:after{transform:rotate(180deg)}
  .tabs{display:flex;margin:0 var(--pad);padding:4px;background:#08102199;border:var(--line);border-radius:14px;gap:4px}
  .tabs button{margin:0;flex:1;padding:9px 4px;border-radius:10px;border-color:transparent;background:none;color:#c5d2e8;font-size:14px}
  .tabs button:hover{background:#ffffff09;color:white}
  .tabs button[aria-pressed=true]{background:#ffcf8921;border-color:#ffcf8966;color:#ffdb9d}
  .content{padding:var(--gap) var(--pad) var(--pad);overflow:auto;scrollbar-width:thin;scrollbar-color:#88745c transparent}
  .actions{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px var(--pad);background:#0d1628;border-top:var(--line)}
  .content :global(.box){border:var(--line);border-radius:15px;padding:14px 17px;background:#0d162987;min-width:0}
  .content :global(h3){margin:0 0 8px;font-size:16px;color:#ffda9d}
  .content :global(kbd){display:inline-block;padding:2px 7px;min-width:25px;text-align:center;color:#ffdfaa;border:1px solid #f9d59954;
    background:#ffcf890c;border-radius:6px;font:600 13px/1.35 system-ui}
  @media(max-width:660px),(max-height:500px){
    .panel-layout{--pad:12px;--gap:10px}
    h2{font-size:23px;padding:10px 46px}
    :global(dialog:has(.panel-layout) #close){right:10px;top:8px}
    .tabs button{font-size:12px;padding:8px 2px}
    .actions{padding-block:9px}
    .content :global(.box){padding:12px}
  }
</style>
