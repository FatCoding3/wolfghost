<script lang="ts">
  import {onMount} from 'svelte'
  import {chatLine} from './i18n'
  import {t,ui,chat} from './session.svelte'

  let {byKey}:{byKey:boolean}=$props()
  let log:HTMLDivElement
  let say:HTMLInputElement
  let text=$state('')
  let s=$derived(ui.view)
  let allowed=$derived(!!ui.watch||s.allowed)
  let follow=true
  let messages=$derived(ui.messages.map(line=>{
    const message=chatLine(ui.settings.language,line)
    const split=message.indexOf(': ')+1
    return {sender:message.slice(0,split),body:message.slice(split).trimStart()}
  }))

  onMount(()=>{
    if(byKey)document.getElementById('chat')?.focus()
    else if(matchMedia('(pointer:fine)').matches)say.focus()
  })
  $effect(()=>{
    if(ui.messages.length&&follow)log.scrollTop=log.scrollHeight
  })
  function send(e:SubmitEvent){
    e.preventDefault()
    if(!allowed||!text.trim())return
    follow=true
    chat(text)
    text=''
    say.focus()
  }
</script>

<aside id="chat-sidebar" aria-labelledby="chat-title">
  <div class="top">
    <h2 id="chat-title">{t('Chat')}</h2>
    <span>{t(ui.watch?(ui.watch.lobby?'Everyone':'Waiting room'):s.channel)}</span>
    <button class="close" aria-label={t('Close')} onclick={()=>ui.chatOpen=false}></button>
  </div>
  <div id="log" role="log" bind:this={log}
    onscroll={()=>follow=log.scrollHeight-log.scrollTop-log.clientHeight<32}>
    {#each messages as message}
      <p><b>{message.sender}</b> {message.body}</p>
    {:else}
      <div class="empty">{t('No messages yet.')}</div>
    {/each}
  </div>
  <form onsubmit={send}>
    <input id="say" bind:this={say} bind:value={text} maxlength="200" autocomplete="off" disabled={!allowed}
      placeholder={allowed?t(byKey?'Press Enter to type':'Message'):t('Chat paused')} onfocus={()=>byKey=false} aria-label={t('Message')}/>
    <button class="gold" disabled={!allowed||!text.trim()}>{t('Send')}</button>
  </form>
</aside>

<style>
  aside{position:fixed;z-index:4;right:3%;top:calc(var(--bar-top) + var(--bar-size) + 16px);
    bottom:calc(var(--edge) + 58px);width:clamp(270px,29vw,380px);
    display:grid;grid-template-rows:auto minmax(0,1fr) auto;background:linear-gradient(155deg,#1a2942f7,#091324f5);
    border:1px solid #ffd18b66;border-radius:18px;box-shadow:0 14px 36px #03081566}
  .top,form{display:flex;align-items:center;gap:9px;padding:12px}
  .top{border-bottom:1px solid #ffffff1c}
  h2{font-size:21px;margin:0}
  span{font-size:12px;color:#ffda9d}
  .top button{margin-left:auto}
  #log{overflow:auto;overscroll-behavior:contain;padding:0 14px;font-size:14px;line-height:1.55;overflow-wrap:anywhere}
  p{margin:10px 0;-webkit-user-select:text;user-select:text}
  b{color:#ffda9d}
  .empty{height:100%;display:grid;place-items:center;color:#b1bdd1}
  form{border-top:1px solid #ffffff1c}
  input{min-width:0;margin:0;padding:10px;font-size:16px;background:#060f20}
  form button{padding:10px 14px;align-self:stretch}
  @media(max-width:700px),(max-height:450px){
    aside{right:0;top:0;bottom:0;width:min(310px,88vw);border-radius:16px 0 0 16px}
  }
  @media(prefers-reduced-motion:no-preference){
    aside{animation:slide-in .16s ease-out}
    @keyframes slide-in{from{transform:translateX(24px);opacity:0}}
  }
</style>
