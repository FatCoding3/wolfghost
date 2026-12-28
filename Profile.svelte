<script lang="ts">
  import {onMount} from 'svelte'
  import {animals,colors,validProfile,sameName,type Animal} from './profiles'
  import {t,ui,saveProfile} from './session.svelte'
  import {portraitStudio} from './scene'

  const id=ui.view.id
  const home=ui.menu
  const initial=home?ui.profile:{name:ui.view.names[id],...ui.view.looks[id]}
  let name=$state(initial.name)
  let animal=$state<Animal>(initial.animal)
  let color=$state(initial.color)
  let draft=$derived({name:name.trim().normalize('NFC'),animal,color})
  let error=$derived(!validProfile(draft)?t('Use 1–16 letters, digits, spaces, - or _.'):
    !home&&(ui.view.roster.some(i=>i!==id&&sameName(ui.view.names[i],draft.name))||ui.outside.some(p=>sameName(p.name,draft.name)))?t('Name already in use'):'')
  let preview:HTMLCanvasElement
  const icons:HTMLCanvasElement[]=[]
  let studio=$state.raw<ReturnType<typeof portraitStudio>>()
  onMount(()=>{
    const renderer=portraitStudio()
    animals.forEach((a,i)=>renderer.draw(icons[i],a,0,true))
    studio=renderer
    return ()=>renderer.dispose()
  })
  $effect(()=>studio?.draw(preview,animal,color))
</script>

<form class="profile" onsubmit={e=>{e.preventDefault();if(!error)saveProfile(draft)}}>
  <h2>{t('Character')}</h2>
  <div class="editor">
    <div class="portrait">
      <canvas bind:this={preview} width="440" height="440" aria-label={t(animal)}></canvas>
      <strong>{t(animal)}</strong>
    </div>
    <div>
      <label>{t('Player name')}
        <input id="player-name" required bind:value={name} maxlength="16" autocomplete="off" oninput={()=>ui.error=''}/>
      </label>
      {#if name&&error}<div role="alert">{error}</div>{/if}
      <div class="caption">{t('Avatar')}</div>
      <div class="animals">
        {#each animals as a,i}
          <button type="button" title={t(a)} aria-label={t(a)} aria-pressed={animal===a} onclick={()=>animal=a}>
            <canvas bind:this={icons[i]} width="108" height="108"></canvas>
          </button>
        {/each}
      </div>
      <div class="caption">{t('Outfit color')}</div>
      <div class="colors">
        {#each colors as c,i}
          <button type="button" aria-label={t('Outfit color')+' '+(i+1)} style:background={'#'+c.toString(16).padStart(6,'0')}
            aria-pressed={color===i} onclick={()=>color=i}>{color===i?'✓':''}</button>
        {/each}
      </div>
    </div>
  </div>
  <div class="buttons">
    <button class="gold" disabled={!!error}>{t('Apply')}</button>
  </div>
</form>

<style>
  :global(dialog:has(.profile)){width:min(660px,95vw);padding:20px;max-height:94dvh;
    background:linear-gradient(145deg,#202e47,#0b1427);border-color:#eac48780}
  .editor{clear:both;display:grid;grid-template-columns:40% 1fr;gap:20px}
  .portrait{display:flex;flex-direction:column;justify-content:center;align-items:center;
    background:radial-gradient(ellipse,#46557b,#101a30 75%);border:1px solid #ffda9d40;border-radius:16px}
  strong{color:#ffda9d;font-size:18px}
  canvas{display:block;position:static;pointer-events:none;width:100%;height:auto}
  label,.caption{font-size:13px;color:#ffda9d;font-weight:600;padding:0}
  input{padding:8px 12px;font-size:16px;color:#fff;margin:4px 0 0}
  .caption{margin:10px 0 6px}
  .animals,.colors{display:grid;grid-template-columns:repeat(6,1fr);gap:6px}
  .colors{grid-template-columns:repeat(8,1fr);gap:8px}
  button{margin:0}
  .animals button,.colors button{aspect-ratio:1;padding:0;min-width:0;width:100%}
  .animals button{background:#0b1527}
  .colors button{border-radius:50%;color:#fff;font-size:18px;text-shadow:0 1px 3px #232037}
  [aria-pressed=true]{outline:2px solid #ffda9d;outline-offset:1px}
  .buttons{margin-top:18px;display:flex;justify-content:flex-end;gap:10px}
  .buttons button{min-width:100px}
  @media(max-width:580px){
    :global(dialog:has(.profile)){padding:14px}
    h2{font-size:23px;margin:0 0 10px}
    .editor{display:block}
    .portrait{flex-direction:row;margin-bottom:8px}
    .portrait canvas{width:min(16dvh,128px)}
    .buttons button{flex:1}
    .colors button{max-width:38px;justify-self:center}
  }
</style>
