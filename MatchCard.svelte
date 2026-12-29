<script lang="ts">
  import type {Role} from './deck'
  import {show,t,ui} from './session.svelte'
  import RoleArt from './RoleArt.svelte'

  let {role}:{role:Role}=$props()
  let s=$derived(ui.view)
  let ghost=$derived(!s.alive[s.id]&&s.hunter!==s.id)
  function cardInfo(value:Role,partnerId?:number){
    const partner=partnerId!=null
    const label=t(partner?'loverLabel':'selfLabel')
    const hint=partner?label+' · '+s.names[partnerId]:t('viewYourRole')
    return {value,partner,label,hint,name:t(value)}
  }
</script>

{#snippet card({value,partner,label,hint,name}:ReturnType<typeof cardInfo>)}
  <button id={partner?'partner-role':'role'} class={{ghost,partner}} aria-haspopup="dialog"
    onclick={()=>show(partner?'partnerRole':'role')} title={hint} aria-label={hint+' · '+name}>
    {#if s.partner}<b>{label}</b>{/if}
    <RoleArt role={value}/>
    <span class={{long:name.length>10}}>{name}</span>
  </button>
{/snippet}

<div class={{"match-cards":true,paired:!!s.partner}}>
  {@render card(cardInfo(role))}
  {#if s.partner}{@render card(cardInfo(s.partner.role,s.partner.id))}{/if}
</div>

<style>
  .match-cards{display:flex;gap:8px}
  b{position:absolute;bottom:calc(100% + 6px);left:0;width:100%;padding:3px 0;
    font:700 clamp(10px,14cqw,13px)/1.25 system-ui;white-space:nowrap;
    color:#ffdf9d;background:#0c1529ed;border:1px solid #ffcf8966;border-radius:12px}
  .partner b{color:#ffb8c9;border-color:#ff91aa88}
  @media(max-width:550px){
    .paired button{width:clamp(68px,17vw,78px)}
    .paired{gap:5px}
  }
  button{position:relative;flex:none;container-type:inline-size;width:clamp(68px,min(10vw,13dvh),106px);
    aspect-ratio:156/224;padding:0;border:0;border-radius:7% / 5%;background:#101426;color:#ffedce;
    box-shadow:0 2px #60412b,0 5px 14px #03091599}
  span{position:absolute;inset:75% 6% 8%;display:grid;place-items:center;text-wrap:balance;
    font:bold 14cqw/1 Georgia,"Times New Roman",serif}
  span.long{font-size:11.8cqw}
  .ghost :global(svg){filter:grayscale(.8) brightness(.8)}
</style>
