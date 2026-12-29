<script lang="ts">
  import {tick} from 'svelte'
  import {cardText,t} from './session.svelte'
  import {roles,isWolf,team,total,type Deck,type Role} from './deck'
  import RoleNature from './RoleNature.svelte'
  import RoleArt from './RoleArt.svelte'
  let {deck,n,error,change,clear,back}:{
    deck:Deck,n:number,error:string|null,change:(role:Role,delta:number)=>void,clear:()=>void,back:()=>void
  }=$props()
  const cardOrder=['Wolf team','Village team','Independent'].flatMap(side=>roles.filter(role=>team(role)===side))
  let selected=$derived(cardOrder.filter(role=>deck[role]>0))
  let count=$derived(total(deck))
  let current=$state<Role>('Werewolf')
  let tray:HTMLDivElement
  async function add(role:Role){
    change(role,1)
    await tick()
    tray.children[selected.indexOf(role)]?.scrollIntoView({block:'nearest',inline:'nearest'})
  }
</script>

{#snippet card(role:Role,inDeck:boolean)}
  <button class={{card:true,stack:inDeck&&deck[role]>1}} disabled={!inDeck&&deck[role]>=n}
    aria-label={t(inDeck?'removeName':'addName',t(role))}
    title={(inDeck?'×'+deck[role]+'. ':'')+cardText(role).summary}
    onpointerenter={()=>current=role} onfocus={()=>current=role}
    onclick={()=>{current=role;if(inDeck)change(role,-1);else void add(role)}}>
    <RoleArt {role}/>
    <span class={{name:true,long:t(role).length>13}}>{t(role)}</span>
    {#if inDeck}<span class="amount">×{deck[role]}</span>{/if}
  </button>
{/snippet}

<h2>{t('chooseCards')}</h2>
<div class="library">
  <section aria-label={t('allCards')}>
    <div class="heading">
      <h3>{t('allCards')}</h3>
      <span>{t('clickACardToAddIt')}</span>
    </div>
    <div class="grid catalog">
      {#each cardOrder as role}
        {@render card(role,false)}
      {/each}
    </div>
    <div class="info">
      <b>{t(current)}</b> · <strong class={{wolf:isWolf(current),solo:team(current)==='Independent'}}>{t(team(current))}</strong> <RoleNature role={current}/>
      <div>{cardText(current).summary}</div>
    </div>
  </section>
  <section aria-label={t('inDeck')}>
    <div class="heading">
      <h3>{t('inDeck')} <b aria-live="polite">{count}/{n}</b></h3>
      {#if count}<span>{t('clickACardToRemoveIt')}</span>{/if}
    </div>
    <div class="grid tray" bind:this={tray}>
      {#each selected as role (role)}
        {@render card(role,true)}
      {/each}
    </div>
  </section>
</div>
<div class="bottom">
  <button disabled={!count} onclick={clear}>{t('clearDeck')}</button>
  <div role="status">{error??''}</div>
  <button class="gold" onclick={back}>{t('Done')}</button>
</div>

<style>
  :global(dialog:has(.library)){width:min(1140px,97%);padding:16px 20px;max-height:97dvh;
    background:radial-gradient(ellipse at top,#25314b,#101729 70%);border:1px solid #b19164;
    box-shadow:inset 0 0 0 4px #101729,inset 0 0 0 5px #b191644f,0 20px 60px #0008}
  :global(dialog:has(.library) #close){position:absolute;right:18px;top:12px}
  h2{display:flex;align-items:center;justify-content:center;gap:16px;color:#ffe1ab;margin:0 0 12px}
  h2:before,h2:after{content:'';width:14%;height:1px;background:linear-gradient(90deg,transparent,#ffd18b)}
  h2:after{transform:rotate(180deg)}
  .library{display:grid;grid-template-columns:1.4fr 1fr;gap:14px;height:min(624px,97dvh - 150px);min-height:160px}
  section{display:flex;flex-direction:column;min-height:0;min-width:0;border-radius:14px;overflow:hidden;
    background:radial-gradient(ellipse,#23344a,#0c1425 85%);border:1px solid #506077;box-shadow:inset 0 0 28px #03081577}
  section+section{border-color:#99774f;background:radial-gradient(ellipse,#393044,#171626 85%)}
  .heading,.bottom{display:flex;align-items:center;justify-content:space-between;gap:8px}
  .heading{padding:12px 15px;border-bottom:1px solid #ffc88438;color:#d2d7e2;font-size:12px;background:#0b102050}
  h3{margin:0;color:#ffe4b7;font-size:16px;white-space:nowrap}
  h3 b{color:#ffd18b;margin-left:6px;font-variant-numeric:tabular-nums}
  .grid{display:grid;gap:14px;padding:16px;overflow:auto;scrollbar-width:thin;scrollbar-color:#806d5b transparent;
    flex:1;align-content:start;justify-content:center}
  .catalog{grid-template-columns:repeat(4,minmax(0,1fr))}
  .tray{grid-template-columns:repeat(3,minmax(0,1fr));gap:22px 18px;padding:22px 18px}
  .card{display:block;position:relative;container-type:inline-size;width:100%;aspect-ratio:156/224;
    padding:0;margin:0;border:0;background:#101426;border-radius:7% / 5%;color:#ffedce;
    box-shadow:0 3px #60412b,0 6px 10px #0009;transition:transform .14s,filter .14s}
  .stack{box-shadow:2px 3px #171624,3px 4px #c39868,5px 7px #171624,6px 8px #997449,6px 10px 14px #000b}
  .name{position:absolute;inset:75% 6% 7%;display:grid;place-items:center;font: bold 10.2cqw/1.05 "Times New Roman","Noto Serif",serif}
  .name.long{font-size:9cqw;bottom:9%;text-wrap:balance}
  .amount{position:absolute;right:-7%;top:-5%;font:bold clamp(12px,14cqw,20px)/1.25 system-ui;
    color:#301b10;background:linear-gradient(#ffeac0,#f0af58);border:2px solid #fff0c0;border-radius:20px;
    padding:1px 6px;box-shadow:0 0 0 2px #382330,0 4px 7px #0008;min-width:36%}
  .card:is(:focus-visible,:hover):enabled{transform:translateY(-4px);filter:brightness(1.16);outline:2px solid #ffe0a8;outline-offset:2px;z-index:1}
  .tray .card:hover{outline-color:#ff987d}
  .card:active:enabled{transform:scale(.96)}
  .info{min-height:85px;background:#0b102098;border-top:1px solid #ffdeb425;padding:10px 16px;font-size:13px;color:#dee3ec;line-height:1.45}
  .info b{color:#ffda99;font-size:15px}
  .info strong{color:#96e7d6;font-weight:700}
  .info .wolf{color:#ffa98e}
  .info .solo{color:#e0bcff}
  .bottom{margin-top:12px}
  .bottom button{min-width:120px;margin:0}
  [role=status]{color:#ffbd9e;font-size:13px;text-align:center}
  @media(max-width:960px){
    .heading{flex-wrap:wrap;padding:8px 10px;gap:3px 8px}
    .grid{gap:12px 9px;padding:12px}
    .tray{gap:19px 14px;padding:17px}
    .amount{padding:1px 4px}
  }
  @media(max-width:730px) and (orientation:portrait){
    .library{grid-template-columns:1fr;grid-template-rows:1.55fr 1fr;gap:8px;height:calc(97dvh - 143px)}
    .tray{grid-template-columns:repeat(4,minmax(0,1fr))}
  }
  @media(max-width:730px),(max-height:520px){
    :global(dialog:has(.library)){padding:10px}
    :global(dialog:has(.library) #close){top:6px;right:10px}
    .heading{font-size:11px}
    h2{font-size:23px;margin-bottom:8px}
    h3{font-size:14px}
    .name{font-size:clamp(10.4cqw,9px,13cqw)}
    .info{font-size:11px;min-height:65px;padding:6px 9px;line-height:1.35}
    .info b{font-size:12px}
    .bottom{display:grid;grid-template-columns:1fr 1fr;margin-top:6px;gap:4px}
    [role=status]{grid-row:1;grid-column:1/-1;font-size:12px;min-height:2.8em}
    .bottom button{padding:8px}
  }
  @media(max-width:380px) and (orientation:portrait){
    .catalog,.tray{grid-template-columns:repeat(3,minmax(0,1fr))}
  }
  @media(max-width:650px) and (orientation:landscape){
    .catalog{grid-template-columns:repeat(3,minmax(0,1fr))}
    .tray{grid-template-columns:repeat(2,minmax(0,1fr))}
  }
</style>
