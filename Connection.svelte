<script lang="ts">
  import {onMount} from 'svelte'
  import {Peer,util,type DataConnection} from 'peerjs'
  import {count} from './match'
  import {roomCode,normalizeCode} from './room'
  import {t,ui,createLink,closePanel} from './session.svelte'
  import type {Link} from './network'
  import {checkRelay,defaultIce,privateIce,RelayError} from './ice'

  const endpoint=import.meta.env.VITE_RELAY_URL
  const host=ui.hosting
  const prefix='wolfghost-v2-'
  let password=$state('')
  let request:AbortController|undefined
  let code=$state('')
  let status=$state<'input'|'opening'|'ready'|'waiting'|'connecting'|'failed'>('input')
  let queue=$state.raw<DataConnection[]>([])
  let box=$state<HTMLInputElement>()
  let copied=$state('')
  let tag=$state('')
  let peer:Peer|undefined
  let active:DataConnection|undefined
  let link:Link|undefined
  let timeout:number
  const timers=new Map<DataConnection,number>()

  function dispose(){
    request?.abort()
    request=undefined
    const old=peer
    peer=undefined
    clearTimeout(timeout)
    for(const timer of timers.values())clearTimeout(timer)
    timers.clear()
    queue=[]
    active=undefined
    link?.close()
    link=undefined
    old?.destroy()
  }
  function fail(){
    dispose()
    status=host?'failed':'input'
    ui.error=host?'Room service unavailable. Try again.':'Could not join. Check the code and ask the host to keep invitations open.'
  }
  function finish(channel:DataConnection,success=false){
    if(!timers.has(channel))return
    clearTimeout(timers.get(channel))
    timers.delete(channel)
    queue=queue.filter(item=>item!==channel)
    if(active===channel){
      active=undefined
      const current=link
      link=undefined
      if(!success)current?.close()
      if(host){
        status='ready'
        if(!success)ui.error='Player could not connect. Ask them to retry.'
        if(ui.view.roster.length>=count)closePanel()
      }else if(!success)fail()
    }
    channel.removeAllListeners('data')
    channel.close()
  }
  // Exchange SDP only after approval. The game and audio use their own WebRTC link.
  async function approve(channel:DataConnection,offer?:unknown){
    if(!peer||!timers.has(channel)||link)return
    active=channel
    status='connecting'
    ui.error=''
    clearTimeout(timers.get(channel))
    timers.set(channel,window.setTimeout(()=>finish(channel),25000))
    const game=link=createLink(peer.options.config,ok=>finish(channel,ok))
    if(!game)return finish(channel)
    try{await game.negotiate(channel,host,offer)}
    catch{finish(channel)}
  }
  function watch(channel:DataConnection){
    if(timers.size>=count||host&&!/^wolfghost-guest-[A-F0-9]{24}$/.test(channel.peer)){
      channel.close()
      return
    }
    timers.set(channel,window.setTimeout(()=>finish(channel),90000))
    channel.on('error',()=>finish(channel))
    channel.on('close',()=>{
      // The host retires the invitation as soon as the game channel opens.
      if(host||!link)finish(channel)
    })
    channel.on('open',()=>{
      if(!timers.has(channel))return
      if(host)queue=[...queue,channel]
      else{
        clearTimeout(timeout)
        status='waiting'
        channel.once('data',offer=>approve(channel,offer))
      }
    })
  }
  async function openRoom(){
    dispose()
    copied='';ui.error=''
    code=host?roomCode():normalizeCode(code)
    if(!code)return
    status='opening'
    const controller=request=new AbortController()
    timeout=window.setTimeout(()=>controller.abort(),15000)
    let config:RTCConfiguration
    try{
      config=endpoint?await privateIce(endpoint,password.trim(),controller.signal):defaultIce(util.defaultConfig.iceServers)
      if(host)await checkRelay(config,controller.signal)
    }catch(error){
      if(request!==controller)return
      status=host&&!endpoint?'failed':'input'
      const http=error instanceof RelayError?error.status:0
      ui.error=http===401?'Incorrect group password.':
        http===503?'Relay configuration incomplete. Ask the administrator to check the Worker settings.':
        http===429?'Too many requests. Try again in a minute.':
        http===502?'TURN credentials unavailable. Ask the administrator to check the TURN key.':
        'TURN unavailable. Check your network or configure a private relay.'
      return
    }finally{
      if(request===controller){
        clearTimeout(timeout)
        request=undefined
      }
    }
    if(controller.signal.aborted)return
    const suffix=Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>b.toString(16).padStart(2,'0')).join('').toUpperCase()
    tag=suffix.slice(-4)
    let client:Peer
    try{client=peer=new Peer(host?prefix+code:'wolfghost-guest-'+suffix,{secure:true,config})}
    catch{return fail()}
    timeout=window.setTimeout(fail,20000)
    client.on('error',()=>{
      if(peer===client&&(!host||!client.open||client.disconnected))fail()
    })
    client.on('disconnected',()=>{if(peer===client)fail()})
    client.on('call',call=>call.close())
    client.on('connection',channel=>{
      if(host&&client===peer)watch(channel)
      else channel.close()
    })
    client.on('open',()=>{
      if(peer!==client)return
      if(host){
        clearTimeout(timeout)
        status='ready'
      }else{
        const channel=client.connect(prefix+code,{reliable:true,serialization:'json'})
        active=channel
        watch(channel)
      }
    })
  }
  async function copy(){
    try{await navigator.clipboard.writeText(code);copied=t('Copied')}
    catch{box?.select();copied=t('Copy selected text manually')}
  }
  onMount(()=>{
    if(host&&!endpoint)void openRoom()
    else box?.focus()
    return dispose
  })
</script>
<h2>{t(host?'Invite player':'Join game')}</h2>
<p class="note">{t('TURN hides your IP from other players. If unavailable, the connection stops.')}</p>
{#if status==='opening'}
  <p role="status">{t('Preparing connection…')}</p>
{:else if status==='failed'}
  <button onclick={()=>openRoom()}>{t('Try again')}</button>
{:else if host&&status!=='input'}
  <label for="code">{t('Room code')}</label>
  <input id="code" bind:this={box} value={code} readonly onclick={()=>box?.select()}/>
  <button onclick={copy}>{copied||t('Copy code')}</button>
  <p class="note">{t('Share this code and keep this window open to admit players.')}</p>
  <p role="status">{t('Connected')} · {ui.view.humans.length} / {count}</p>
  {#if status==='connecting'}
    <p>{t('Connecting…')}</p>
  {:else if queue.length}
    <p>{t('Join request #{name}',queue[0].peer.slice(-4))} ({queue.length})</p>
    <button class="gold" onclick={()=>approve(queue[0])}>{t('Accept')}</button>
    <button onclick={()=>finish(queue[0])}>{t('Decline')}</button>
  {/if}
{:else if status==='input'}
  <form onsubmit={e=>{e.preventDefault();openRoom()}}>
    {#if !host}
      <label for="code">{t('Room code')}</label>
      <input id="code" bind:this={box} bind:value={code} maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABC234"/>
    {/if}
    {#if endpoint}
      <label for="relay">{t('Group password for private relay')}</label>
      <input id="relay" type="password" autocomplete="off" maxlength="128" required bind:value={password}/>
    {/if}
    <button class="gold" disabled={(!host&&!normalizeCode(code))||!!endpoint&&!password.trim()}>{t(host?'Invite player':'Connect')}</button>
  </form>
{:else}
  <p role="status">{status==='waiting'?t('Waiting for host approval · #{name}',tag):t('Connecting…')}</p>
{/if}
<style>
  #code{text-align:center;letter-spacing:.18em;font:bold 24px monospace;text-transform:uppercase;color:#ffda9d}
</style>
