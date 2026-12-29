<script lang="ts">
  import {ui} from './session.svelte'

  // Keep the native cursor. This ring also works when the OS cursor is invisible.
  let marker:HTMLDivElement
  let position:string|undefined
  function hide(){
    marker.hidePopover?.()
    marker.hidden=true
  }
  function clear(){
    position=undefined
    hide()
  }
  function track(e:PointerEvent){
    if(!e.isPrimary||document.pointerLockElement)return
    if(e.pointerType!=='mouse')return clear()
    position='translate3d('+e.clientX+'px,'+e.clientY+'px,0)'
    marker.style.transform=position
    if(marker.hidden)show()
  }
  function show(){
    if(!position||ui.locked||!document.hasFocus())return
    marker.hidden=false
    marker.showPopover?.()
  }
  $effect(()=>{
    // Reopen above newly mounted modal dialogs without stealing focus.
    const panel=ui.panel
    hide()
    if(!ui.locked){
      const frame=requestAnimationFrame(()=>{if(ui.panel===panel)show()})
      return ()=>cancelAnimationFrame(frame)
    }
  })
</script>

<svelte:window onpointermove={track} onpointerdown={track} onpointerout={e=>{if(!e.relatedTarget)clear()}} onblur={clear}/>
<div bind:this={marker} popover="manual" hidden aria-hidden="true"></div>

<style>
  div{position:fixed;inset:-9px auto auto -9px;margin:0;padding:0;box-sizing:border-box;
    width:18px;height:18px;pointer-events:none;z-index:100;background:transparent;
    border:2px solid #ffe3a1;border-radius:50%;box-shadow:0 0 0 1px #091321,inset 0 0 0 1px #091321}
</style>
