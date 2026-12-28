<script lang="ts">
  import {ui,t,saveSetup} from './session.svelte'
  import RoleArt from './RoleArt.svelte'
  import CardLibrary from './CardLibrary.svelte'
  import {defaultDurations,emptyDeck,minimum,maximum,maxSeconds,plannedSize,roles,recommend,setupError,total,type Setup,type Role} from './deck'

  let choosing=$state(false)
  let draft=$state<Setup>(structuredClone(ui.view.setup))
  let humans=$derived(ui.view.humans.length)
  let n=$derived(plannedSize(draft,humans))
  let deck=$derived(draft.custom??recommend(n))
  let error=$derived(setupError(draft,humans))
  const times=[
    ['Pairing','Cupid pairing'],['Lovers','Lovers’ chat'],['Hunt','Shared night turn'],
    ['Discussion','Discussion'],['Nomination','Nomination'],['Voting','Voting per nominee'],['Shot','Hunter shot']
  ] as const
  let preview=$derived(roles.filter(role=>deck[role]).slice(0,3))
  let minBots=$derived(ui.hosting?0:minimum-humans)
  function adjust(key:keyof Setup['durations'],delta:number){
    const seconds=draft.durations[key]??defaultDurations[key]
    draft.durations[key]=Math.min(maxSeconds,Math.max(1,Math.round(seconds)+delta))
  }
  function change(role:Role,delta:number){
    draft.custom={...deck,[role]:deck[role]+delta}
  }
</script>

{#snippet stepButton(label:string,plus:boolean,disabled:boolean,action:()=>void)}
  <button aria-label={(plus?'+ ':'− ')+label} {disabled} onclick={action}>
    <svg viewBox="0 0 18 18" aria-hidden="true"><path d={plus?'M3 9h12M9 3v12':'M3 9h12'}/></svg>
  </button>
{/snippet}

{#if choosing}
  <CardLibrary {deck} {n} error={error?t(error):null} {change}
    clear={()=>draft.custom=emptyDeck()} back={()=>choosing=false}/>
{:else}
  <div class="game-setup">
    <h2>{t('Game settings')}</h2>
    <div class="layout">
      <div class="room">
        <div class="row bots">
          <b>{t('Bots')}</b>
          <div class="step">
            {@render stepButton(t('Bots'),false,draft.bots<=minBots,()=>draft.bots--)}
            <b>{draft.bots}</b>
            {@render stepButton(t('Bots'),true,draft.bots>=maximum-humans,()=>draft.bots++)}
          </div>
        </div>
        <div class="deck">
          <div class="row"><b>{t('Role cards')}</b><strong>{total(deck)} / {n}</strong></div>
          <div class="fan" aria-hidden="true">
            {#each preview as role,i (role)}
              <div style:--angle={((i-(preview.length-1)/2)*23)+'deg'}><RoleArt {role}/></div>
            {/each}
          </div>
          <button id="choose-cards" onclick={()=>choosing=true}>{t('Choose cards')} →</button>
          <button class="recommend" aria-pressed={!draft.custom} onclick={()=>draft.custom=null}>
            {#if !draft.custom}✓ {/if}{t('Recommend cards')}
          </button>
        </div>
      </div>
      <div class="timers">
        {#each [times.slice(0,3),times.slice(3,deck.Hunter?7:6)] as group,i}
          <section class={{day:i===1}}>
            <h3>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                {#if i}
                  <circle cx="12" cy="12" r="5"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>
                {:else}
                  <path d="M20.5 14A9 9 0 0 1 10 3.5 9 9 0 1 0 20.5 14ZM17 3v6m-3-3h6"/>
                {/if}
              </svg>
              {t(i?'Daytime':'Night')}
            </h3>
            {#each group as [key,label]}
              <div class="row">
                <label for={'time-'+key}>{t(label)}</label>
                <div class="step">
                  {@render stepButton(t(label),false,draft.durations[key]<=1,()=>adjust(key,-5))}
                  <div class="value">
                    <input id={'time-'+key} name={key} type="number" inputmode="numeric" min="1" max={maxSeconds}
                      aria-describedby="duration-unit" required bind:value={draft.durations[key]}/>
                    <span aria-hidden="true">s</span>
                  </div>
                  {@render stepButton(t(label),true,draft.durations[key]>=maxSeconds,()=>adjust(key,5))}
                </div>
              </div>
            {/each}
          </section>
        {/each}
        <span id="duration-unit" hidden>{t('Phase times (seconds)')}</span>
      </div>
    </div>
    <div class="bottom">
      {#if error}<div role="alert">{t(error)}</div>
      {:else if humans+draft.bots<n}<div role="status">{t('Waiting for {name} more',String(n-humans-draft.bots))}</div>{/if}
      <button class="reset" onclick={()=>draft.durations={...defaultDurations}}>↺ {t('Reset times')}</button>
      <button class="gold" disabled={!!error} onclick={()=>saveSetup($state.snapshot(draft))}>{t('Apply')}</button>
    </div>
  </div>
{/if}

<style>
  :global(dialog:has(.game-setup)){width:min(810px,96vw);max-width:96vw;max-height:94dvh;padding:0;overflow:hidden;
    background:radial-gradient(ellipse at top left,#23304a,transparent 65%),#111a2d;border-color:#b7a47b80;box-shadow:0 18px 75px #0009}
  :global(dialog:has(.game-setup) #close){position:absolute;top:14px;right:18px;margin:0;width:36px;height:36px;padding:0;border-radius:50%}
  .game-setup{display:flex;flex-direction:column;max-height:calc(94dvh - 2px);--pad:24px}
  h2{margin:0;padding:16px var(--pad);font-size:26px;line-height:32px;border-bottom:1px solid #ffedcd22}
  .layout{display:grid;grid-template-columns: minmax(240px, .76fr) 1.24fr;gap:20px;padding:20px var(--pad);overflow:auto}
  .room,.timers{display:flex;flex-direction:column;gap:14px}
  .row,.bottom,h3,.step,.value{display:flex;align-items:center}
  .row{justify-content:space-between;gap:8px}
  .bots,.deck,section{border-radius:15px;border:1px solid #c6dcff21;background:#0d162980;padding:14px 18px}
  .deck{display:flex;flex-direction:column;flex:1;gap:8px;background:radial-gradient(ellipse at 50% 44%,#56394c66,transparent 70%),#0d162980}
  strong{color:#ffda9d;font-variant-numeric:tabular-nums}
  .fan{display:grid;place-items:center;flex:1;min-height:146px;padding-bottom:12px}
  .fan div{grid-area:1/1;width:77px;transform-origin:50% 126%;transform:rotate(var(--angle));filter:drop-shadow(0 3px 5px #0008)}
  button{margin:0;padding:10px 14px;touch-action:manipulation}
  #choose-cards{color:#ffdc9e;background:#ffce800f;border-color:#ffd18b88}
  .recommend{background:transparent;border-color:transparent;font-size:13px;color:#cfdaed}
  .recommend[aria-pressed=true]{color:#9cd9c6}
  .recommend:hover,.reset:hover{background:#ffffff0c}
  section{background:linear-gradient(115deg,#566aa426,transparent),#10192c;--accent:#c1c5ff}
  section.day{background:linear-gradient(115deg,#a96f3e20,transparent),#10192c;--accent:#ffcf89}
  h3{color:var(--accent);font-size:17px;gap:9px;margin:0 0 6px}
  svg{width:20px;margin:0;color:inherit;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
  section .row{min-height:49px;font-size:14px}
  section .row+.row{border-top:1px solid #e1ebff12}
  .step{flex:none;background:#09112299;border:1px solid #bccef638;border-radius:12px;padding:2px;text-align:center;font-variant-numeric:tabular-nums}
  .step button{display:grid;place-items:center;width:35px;height:34px;padding:0;border:0;border-radius:9px;color:var(--accent,#ffd18b);background:#ffffff0f}
  .step svg{width:16px}
  .step button:enabled:hover{background:#ffffff24}
  .step button:enabled:active{background:#ffffff38;transform:scale(.93)}
  .step button:disabled{opacity:.3}
  .value,.step b{width:68px;justify-content:center}
  .value span{color:#acb9d0;font-size:13px;padding-right:9px}
  input{margin:0;padding:5px 0;border:0;border-radius:4px;font:600 16px system-ui;font-variant-numeric:tabular-nums;
    background:none;text-align:center;appearance:textfield;min-width:0}
  input::-webkit-inner-spin-button,input::-webkit-outer-spin-button{-webkit-appearance:none;margin:0}
  .step:focus-within{border-color:#ffe3a0}
  .step:has(:invalid){border-color:#ff9985}
  .bottom{justify-content:flex-end;gap:12px;padding:14px var(--pad);border-top:1px solid #ffedcd22;background:#0f182a}
  .bottom div{margin-right:auto;font-size:13px;color:#ffda9d}
  .bottom [role=alert]{color:#ffa694}
  .gold{min-width:140px;padding:12px}
  .reset{color:#c8d2e4;background:transparent;border-color:transparent}
  @media(max-width:710px){
    .game-setup{--pad:14px}
    h2{font-size:22px;padding-block:10px}
    :global(dialog:has(.game-setup) #close){top:8px;right:12px}
    .layout{display:block;padding-block:12px}
    .room,.timers{gap:10px}
    .timers{margin-top:10px}
    .bots,.deck,section{padding:9px 12px}
    .deck{display:grid;grid-template-columns:1fr 1fr;gap:6px}
    .deck .row{grid-column:1/-1}
    .deck button{padding:10px 3px;font-size:13px}
    .fan{display:none}
    section .row{min-height:47px;font-size:13px}
    h3{margin:0;font-size:15px}
    .bottom{padding-block:10px;flex-wrap:wrap;justify-content:space-between;gap:6px}
    .bottom div{width:100%}
    .bottom button{min-width:0;padding:11px 8px;font-size:13px;flex:auto}
    .step button{width:36px;height:36px}
    .value,.step b{width:60px}
  }
</style>
