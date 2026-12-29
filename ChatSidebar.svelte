<script lang="ts">
  import {onMount} from 'svelte'
  import {chatStage,sameStage,type ChatStage} from './chat'
  import {chatLine} from './i18n'
  import {t,ui,chat} from './session.svelte'

  let {byKey}:{byKey:boolean}=$props()
  let log:HTMLDivElement
  let say:HTMLInputElement
  let text=$state('')
  let s=$derived(ui.view)
  let allowed=$derived(!!ui.watch||s.allowed)
  let follow=true
  let current=$derived(chatStage(s,ui.watch))
  let last=$derived(ui.messages.at(-1))
  let pendingDivider=$derived(!sameStage(last?.stage,current))
  let audience=$derived(ui.watch?(ui.watch.lobby?'Everyone':'Waiting room'):s.channel)
  // A private draft must never carry over to a different audience.
  $effect(()=>{if(audience)text=''})

  onMount(()=>{
    if(byKey)document.getElementById('chat')?.focus()
    else if(matchMedia('(pointer:fine)').matches)say.focus()
  })
  $effect(()=>{
    const lineCount=last?.lines.length
    if((pendingDivider||lineCount)&&follow)log.scrollTop=log.scrollHeight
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

{#snippet chatRow(message:string,split=message.indexOf(': ')+1)}
  <p><b>{message.slice(0,split)}</b> {message.slice(split).trimStart()}</p>
{/snippet}

{#snippet divider(stage:ChatStage)}
  <div class={['divider',{night:stage.period==='nightName'}]}>
    {#if stage.period}
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {#if stage.period==='nightName'}
          <path d="M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z"/>
        {:else}
          <circle cx="12" cy="12" r="4"/>
          <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>
        {/if}
      </svg>
      {t(stage.period,String(stage.day))} ·
    {/if}
    {t(stage.title)}
  </div>
{/snippet}

<aside id="chat-sidebar" aria-labelledby="chat-title">
  <div class="top">
    <h2 id="chat-title">{t('Chat')}</h2>
    <button class="close" aria-label={t('Close')} onclick={()=>ui.chatOpen=false}></button>
  </div>
  <div id="log" role="log" bind:this={log}
    onscroll={()=>follow=log.scrollHeight-log.scrollTop-log.clientHeight<32}>
    {#each ui.messages as group}
      {@render divider(group.stage)}
      {#each group.lines as line}
        {@render chatRow(chatLine(ui.settings.language,line))}
      {/each}
    {/each}
    {#if pendingDivider}
      {@render divider(current)}
    {/if}
    {#if !last}<div class="empty">{t('noMessagesYet')}</div>{/if}
  </div>
  <form onsubmit={send}>
    <input id="say" bind:this={say} bind:value={text} maxlength="200" autocomplete="off" disabled={!allowed}
      placeholder={allowed?t(byKey?'pressEnterToType':'Message'):t('chatPaused')} onfocus={()=>byKey=false} aria-label={t('Message')}/>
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
  .divider{display:flex;align-items:center;gap:7px;margin:17px 0 12px;font-size:13px;font-weight:600;color:#ffda9d}
  .divider.night{color:#bbcbff}
  .divider::before,.divider::after{content:"";flex:1;height:1px;background:currentColor;opacity:.48}
  .divider svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round}
  .top button{margin-left:auto}
  #log{overflow:auto;overscroll-behavior:contain;padding:0 14px;font-size:14px;line-height:1.55;overflow-wrap:anywhere}
  p{margin:10px 0;-webkit-user-select:text;user-select:text}
  b{color:#ffda9d}
  .empty{min-height:65%;display:grid;place-items:center;color:#b1bdd1}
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
