<script lang="ts">
  import {onMount} from 'svelte'
  import {t,ui,start} from './session.svelte'

  let s=$derived(ui.view)
  let players=$derived(s.results?.map(p=>({...p,front:p.won&&(s.alive[p.id]||s.phase==='Jester wins')}))??[])
  let stage:HTMLDivElement
  const camera={x:0,y:0,zoom:1}
  const pointers=new Map<number,{x:number,y:number}>()
  function reset(){
    camera.x=camera.y=0
    camera.zoom=1
  }
  function zoom(factor:number,x=innerWidth/2,y=innerHeight/2){
    const next=Math.max(.22,Math.min(6,camera.zoom*factor))
    const ratio=next/camera.zoom
    // Keep the point under the cursor or pinch center still.
    camera.x=(camera.x+x-innerWidth/2)*ratio-x+innerWidth/2
    camera.y=(camera.y+y-innerHeight/2)*ratio-y+innerHeight/2
    camera.zoom=next
  }
  function gesture(){
    const [a,b]=pointers.values()
    return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)}:{...a,d:0}
  }
  function move(e:PointerEvent){
    if(!pointers.has(e.pointerId))return
    const before=gesture()
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
    const after=gesture()
    if(before.d&&after.d)zoom(after.d/before.d,before.x,before.y)
    camera.x+=before.x-after.x
    camera.y+=before.y-after.y
  }
  function wheel(e:WheelEvent){
    e.preventDefault()
    zoom(Math.exp(-e.deltaY*(e.deltaMode ? .045 : .0016)),e.clientX,e.clientY)
  }
  onMount(()=>{
    const labels=Array.from(stage.querySelectorAll<HTMLElement>('[data-id]'))
    ui.resultStage={
      seats:labels.map(label=>({id:Number(label.dataset.id),front:label.classList.contains('front'),label})),
      camera
    }
    stage.addEventListener('wheel',wheel,{passive:false})
    return ()=>{
      stage.removeEventListener('wheel',wheel)
      ui.resultStage=undefined
    }
  })
</script>

<div class="stage" bind:this={stage}>
  {#if s.phase!=='Draw'}
    <div class="confetti" aria-hidden="true">
      {#each Array(64) as _,i}
        <i style:left={i*37%100+'%'} style:animation-delay={-(i*13%41)/10+'s'}></i>
      {/each}
    </div>
  {/if}
  <div class="heading">
    <div class="title">
      {#if s.phase!=='Draw'}
        {#each [1,-1] as side}
          <svg viewBox="0 0 92 66" aria-hidden="true" style:transform={'scaleX('+side+')'} style:order={side===1?0:2}>
            <path d="M88 59 Q37 60 8 8" fill="none" stroke="currentColor" stroke-width="2"/>
            {#each [0,1,2,3,4] as n}
              <g transform={'translate('+(14+n*13)+' '+(17+n*16-n*n*1.54)+') rotate('+(55-12*n)+')'}>
                <path d="M0 0Q-10-4-12-17Q-1-11 0 0M0 0Q-15 9-22 1Q-11-2 0 0"/>
              </g>
            {/each}
            <path d="M67 8l2.5 9L77 20l-7.5 2.5L67 31l-2-8.5-8-2.5 8-3Z"/>
          </svg>
        {/each}
      {/if}
      <h1>{t(s.phase)}</h1>
    </div>
    {#if s.winner>=0}<strong>{s.names[s.winner]}</strong>{/if}
  </div>
  {#each players as {id,role,partner,front} (id)}
    <div class={{seat:true,front}} data-id={id}>
      <b>{front?'♛ ':''}{s.names[id]}</b>
      <strong>{t(role)}</strong>
      {#if partner!=null}<span>♥ {s.names[partner]}</span>{/if}
    </div>
  {/each}
  <div class="pan" role="presentation" ondblclick={reset}
    onpointerdown={e=>{
      if(e.button!==0||pointers.size>=2)return
      pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
      e.currentTarget.setPointerCapture(e.pointerId)
    }}
    onpointermove={move}
    onlostpointercapture={e=>pointers.delete(e.pointerId)}></div>
  <div class="buttons">
    {#if ui.hosting||!s.online}
      <button class="gold" onclick={()=>start()}>{t('playAgain')}</button>
    {:else}
      <span>{t('waitingForHost')}</span>
    {/if}
  </div>
</div>

<style>
  .stage{height:100%;overflow:hidden;position:relative;text-align:center;line-height:1.25;
    background:linear-gradient(#080f2499,transparent 26%,transparent 91%,#080f2444);
    text-shadow:0 1px 3px #030715,0 0 6px #030715}
  .heading{position:absolute;inset:2vh 42px auto;color:#ffda8c}
  .title{display:flex;align-items:center;justify-content:center;gap:1vw}
  .title svg{width:min(9vw,11vh);margin:0;fill:currentColor;color:#ffda81;filter:drop-shadow(0 2px 3px #703d16)}
  h1{order:1;font:bold clamp(22px,min(5.7vw,7.4vh),84px)/1.1 Georgia;color:#fff2c1;
    text-shadow:0 2px 0 #b07527,0 4px 4px #41200a,0 0 30px #ffb84eba}
  .seat{position:absolute;top:0;left:0;width:max-content;max-width:var(--width,128px);overflow-wrap:anywhere;
    transform:translateX(-200%);color:#e6edff;font-size:clamp(11px,1.6vh,15px);pointer-events:none;
    text-shadow:0 1px 3px #050914,0 0 4px #050914,0 0 8px #050914}
  .seat>*{display:block}
  b{font-size:1.1em}
  .seat span{color:#ffb9d2}
  .front{font-size:clamp(12px,2vh,18px);color:#fff2d7}
  .front b{color:#ffe292;font-size:1.15em;padding:2px 10px;border-block:1px solid #ffdc8c;
    background:linear-gradient(90deg,transparent,#40220fe6 15% 85%,transparent);margin-bottom:3px}
  .pan{position:absolute;inset:0;touch-action:none;cursor:grab}
  .pan:active{cursor:grabbing}
  .buttons{position:absolute;bottom:max(12px,2.5vh);display:flex;align-items:center}
  .buttons{left:50%;transform:translateX(-50%);white-space:nowrap}
  .buttons .gold{font-size:16px;min-width:clamp(125px,16vw,200px);border:2px solid #ffe6aa;
    box-shadow:0 0 24px #ffa52d77,inset 0 -3px #be702e66}
  @media(max-width:540px){
    .front b{padding-inline:5px}
  }
  .confetti{position:fixed;inset:0;overflow:hidden;pointer-events:none}
  i{position:absolute;top:-16px;width:6px;height:12px;background:#ffcf67;animation:fall 4.2s linear 3 both}
  i:nth-child(3n){background:#ff91a5}
  i:nth-child(3n+1){background:#93eadc}
  @keyframes fall{to{transform:translate(4vw,105vh) rotate(680deg) rotateY(540deg)}}
  @media(prefers-reduced-motion:reduce){.confetti{display:none}}
</style>
