<script lang="ts">
  import {onDestroy} from 'svelte'

  let label:HTMLDivElement
  let timer:number|undefined
  let active:HTMLButtonElement|undefined

  function hide(){
    clearTimeout(timer)
    timer=undefined
    active=undefined
    label.hidePopover?.()
    label.hidden=true
  }

  function show(event:PointerEvent|FocusEvent,touch=false){
    const button=event.target instanceof Element?event.target.closest<HTMLButtonElement>('button[aria-label]'):null
    if(!button)return
    if(button.innerText.trim()&&!button.matches('.close,.colors button,#chat'))return
    hide()
    active=button
    const key=button.getAttribute('aria-keyshortcuts')
    label.textContent=button.getAttribute('aria-label')+(!touch&&key?' ('+key+')':'')
    label.hidden=false
    label.showPopover?.()
    const box=button.getBoundingClientRect()
    const x=box.left+(box.width-label.offsetWidth)/2
    const y=box.top-label.offsetHeight-9
    label.style.left=Math.max(6,Math.min(x,innerWidth-label.offsetWidth-6))+'px'
    label.style.top=(y>=6?y:box.bottom+9)+'px'
    if(touch)timer=window.setTimeout(hide,1500)
  }

  function clicked(){
    if(!timer)return hide()
    // Keep a tapped button's label above the dialog it just opened.
    requestAnimationFrame(()=>{
      if(!timer)return
      label.hidePopover?.()
      label.showPopover?.()
    })
  }

  onDestroy(()=>clearTimeout(timer))
</script>

<svelte:window
  onpointerdown={e=>{hide();if(e.pointerType!=='mouse')show(e,true)}}
  onpointerover={e=>{if(e.pointerType==='mouse'&&!e.buttons)show(e)}}
  onpointerout={e=>{if(!timer&&active&&!(e.relatedTarget instanceof Node&&active.contains(e.relatedTarget)))hide()}}
  onfocusin={e=>{if(!timer&&e.target instanceof Element&&e.target.matches(':focus-visible'))show(e)}}
  onfocusout={()=>{if(!timer)hide()}}
  onclick={clicked} onblur={hide} onresize={hide} onkeydown={hide} onpointercancel={hide}
/>

<div bind:this={label} popover="manual" hidden aria-hidden="true"></div>

<style>
  div{position:fixed;inset:auto;margin:0;z-index:9999;pointer-events:none;max-width:calc(100vw - 12px);
    background:#10192bf7;border:1px solid #ffd18b88;border-radius:9px;color:#ffe1af;
    box-shadow:var(--rim);padding:6px 10px;font:600 13px/1.35 system-ui;overflow-wrap:anywhere}
</style>
