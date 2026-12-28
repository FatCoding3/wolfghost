<script lang="ts">
  import type {Role} from './deck'
  import {show,t,ui} from './session.svelte'
  import RoleArt from './RoleArt.svelte'

  let {role}:{role:Role}=$props()
  let s=$derived(ui.view)
  let ghost=$derived(!s.alive[s.id]&&s.hunter!==s.id)
  let name=$derived(t(role))
  let hasInfo=$derived(s.secret||s.partner||s.couple.length||s.interrogation!=null||
    s.recruited||s.recruits.length||s.pack.some(id=>id!==s.id))
</script>

<button id="role" class={{ghost}} aria-haspopup="dialog" onclick={()=>show('role')}
  title={t('View your role')} aria-label={t('View your role')+' · '+name}>
  <RoleArt {role}/>
  <span class={{long:name.length>10}}>{name}</span>
  {#if !ghost&&hasInfo}
    <i aria-hidden="true"></i>
  {/if}
</button>

<style>
  #role{position:relative;flex:none;container-type:inline-size;width:clamp(68px,min(10vw,13dvh),106px);
    aspect-ratio:156/224;padding:0;border:0;border-radius:7% / 5%;background:#101426;color:#ffedce;
    box-shadow:0 2px #60412b,0 5px 14px #03091599}
  span{position:absolute;inset:75% 6% 8%;display:grid;place-items:center;text-wrap:balance;
    font:bold 14cqw/1 Georgia,"Times New Roman",serif}
  span.long{font-size:11.8cqw}
  i{position:absolute;border:1px solid #ffe2a4;box-shadow:0 2px 6px #03091599;border-radius:12px;
    top:-3px;right:-3px;background:#ffc25f;width:11px;height:11px}
  .ghost :global(svg){filter:grayscale(.8) brightness(.8)}
</style>
