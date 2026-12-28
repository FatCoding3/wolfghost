<script lang="ts">
  import {ui,t,press,toggleMic} from './session.svelte'
  let {toggleChat}:{toggleChat:()=>void}=$props()
  const allowed=$derived(!!ui.watch||ui.view.allowed)
  const mic=$derived(t(!allowed?'Muted':ui.mic.enabled?'Mic on':ui.settings.pushToTalk?'Hold to speak':'Mic off'))
  const chat=$derived(t('Chat')+(ui.unread?' ('+ui.unread+')':''))
</script>
<div class="tools">
  <button id="mic" aria-label={mic} title={mic+' (M)'} aria-keyshortcuts="M" class={{live:ui.mic.enabled}} aria-pressed={ui.mic.enabled}
    disabled={!allowed||ui.mic.busy&&!ui.settings.pushToTalk}
    onpointerdown={e=>{
      if(!ui.settings.pushToTalk||!e.isPrimary||e.button!==0)return
      e.currentTarget.setPointerCapture(e.pointerId)
      press(true)
    }}
    onlostpointercapture={()=>press(false)}
    onpointercancel={()=>press(false)}
    oncontextmenu={e=>{if(ui.settings.pushToTalk)e.preventDefault()}}
    onclick={()=>{if(!ui.settings.pushToTalk)void toggleMic()}}>
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 10v1a7 7 0 0 0 14 0v-1M12 18v4M9 22h6"/>
      <rect x="9" y="2" width="6" height="12" rx="3"/>
      {#if !ui.mic.enabled}<path class="slash" d="M3 3l18 18"/>{/if}
    </svg>
    {#if ui.settings.pushToTalk||ui.mic.enabled}<span>{mic}</span>{/if}
  </button>
  <button id="chat" aria-label={chat} title={chat+' (T)'} aria-keyshortcuts="T" aria-expanded={ui.chatOpen} aria-controls="chat-sidebar" onclick={()=>toggleChat()}>
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 4h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-7l-6 4v-4a3 3 0 0 1-2-3V7a3 3 0 0 1 3-3Z M8 9h8M8 13h5"/>
    </svg>
    {#if ui.unread}<b>{ui.unread}</b>{/if}
  </button>
</div>
<style>
  .tools button{position:relative;display:flex;align-items:center;justify-content:center;gap:7px;min-width:44px;min-height:44px;padding:9px;border-radius:22px}
  svg{color:inherit;width:21px;margin:0;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;fill:none}
  .slash{stroke:#ffa78a;stroke-width:2.4}
  b{position:absolute;bottom:-6px;right:-4px;background:#ffce81;color:#281e1e;border-radius:20px;font:700 12px system-ui;padding:2px 6px}
  #mic.live{color:#c1ffdb;background:#12393b;border-color:#84d9b6}
  #chat[aria-expanded=true]{border-color:#ffcf85;color:#ffcf85}
  @media(max-width:480px){#mic span{font-size:11px;max-width:62px}}
</style>
