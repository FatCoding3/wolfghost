<script lang="ts">
  import {t} from './session.svelte'
  import {roles,descriptions,isWolf,team,total,type Deck} from './deck'
  import RoleNature from './RoleNature.svelte'
  import RoleArt from './RoleArt.svelte'

  let {deck}:{deck:Deck}=$props()
  let selected=$derived(roles.filter(role=>deck[role]>0))
</script>

<div class="deck-view">
  <h2>{t('Deck')} <span>· {total(deck)}</span></h2>
  <div class="cards">
    {#each selected as role (role)}
      <article>
        <div class="art">
          <RoleArt {role}/>
          <b>×{deck[role]}</b>
        </div>
        <div>
          <h3>{t(role)}</h3>
          <small class={{wolf:isWolf(role)}}>{t(team(role))} <RoleNature {role}/></small>
          <p>{t(descriptions[role])}</p>
        </div>
      </article>
    {/each}
  </div>
</div>

<style>
  :global(dialog:has(.deck-view)){width:min(830px,96vw);max-width:96vw;padding:0;overflow:hidden;
    background:radial-gradient(ellipse at top,#25314b,#101729 75%);border-color:#b19164;box-shadow:0 18px 75px #0009}
  :global(dialog:has(.deck-view) #close){position:absolute;right:12px;top:11px}
  .deck-view{display:flex;flex-direction:column;max-height:min(90dvh,100dvh - 44px)}
  h2{color:#ffe1ab;text-align:center;margin:0;padding:16px 52px;border-bottom:1px solid #ffedcd22}
  h2 span{font-size:22px}
  .cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));padding:18px;gap:12px;overflow:auto}
  article{display:flex;align-items:center;gap:20px;padding:18px 16px;border:1px solid #c6dcff21;border-radius:14px;background:#0d162980}
  .art{position:relative;flex:none;width:92px;filter:drop-shadow(0 4px 6px #0008)}
  b{position:absolute;right:-7px;top:-6px;border-radius:18px;background:linear-gradient(#ffeac0,#f0af58);
    border:2px solid #fff0c0;color:#301b10;padding:0 6px;font-size:14px;box-shadow:0 0 0 2px #382330}
  small{display:block;letter-spacing:normal;margin:2px 0 6px;color:#96e7d6;font-size:12px;font-weight:600}
  .wolf{color:#ffa98e}
  h3{margin:0;color:#ffe1ab;font: bold 21px Georgia,serif}
  p{margin:0;font-size:14px;line-height:1.45;color:#dee3ec}
  @media(max-width:740px){
    .cards{grid-template-columns:1fr;padding:10px;gap:8px}
    article{padding:14px 12px;gap:16px}
    .art{width:74px}
    h2{font-size:24px}
    h3{font-size:18px}
    p{font-size:13px}
  }
</style>
