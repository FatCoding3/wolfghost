import {normalizeCode} from './room'
import {ui,createLink} from './session.svelte'
import type {Link} from './network'
import {checkRelay,privateIce,turnConfig,RelayError} from './ice'

// The host socket belongs to the game session, not the invitation dialog.
export const invitation=$state({
  code:'',status:'input' as 'input'|'opening'|'ready'|'waiting'|'connecting',
  position:0,seating:false
})
let socket:WebSocket|undefined,request:AbortController|undefined
let config:RTCConfiguration|undefined,issued=0
let link:Link|undefined,active='',timeout:number,retries=0
let queue:string[]=[]
let preferWaiting=false

export function stopInvitation(){
  request?.abort()
  request=undefined
  const old=socket
  socket=undefined
  old?.close()
  clearTimeout(timeout)
  queue=[]
  active=''
  const current=link
  link=undefined
  current?.close()
  config=undefined
  invitation.seating=false
  invitation.status='input'
  invitation.code=''
  invitation.position=0
}
function fail(){
  stopInvitation()
  ui.error=ui.hosting?'roomUnavailable':'joinFailed'
}
function send(type:string,id:string,data?:unknown){
  if(socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify({type,id,data}))
}
function finish(id:string,success=false){
  if(id!==active)return
  clearTimeout(timeout)
  active=''
  const current=link
  link=undefined
  if(!success)current?.close()
  if(ui.hosting){
    send('finish',id,success?'done':'failed')
    updateQueue()
  }else if(success)stopInvitation()
  else fail()
}
function updateQueue(){
  if(!ui.hosting||!socket)return
  if(!active&&queue.length){
    const id=active=queue.shift()!
    timeout=window.setTimeout(()=>finish(id),30000)
    send('start',id,Date.now()-issued>3*3600_000)
  }
  invitation.seating=!!active
  queue.forEach((id,index)=>send('wait',id,{position:index+1,reason:''}))
}
function startLink(id:string){
  if(!config||link||active!==id)return
  if(!ui.hosting){
    invitation.status='connecting'
    timeout=window.setTimeout(()=>finish(id),ui.reconnecting?8000:30000)
  }
  const code=invitation.code
  const game=link=createLink(config,ok=>finish(id,ok),preferWaiting,{
    retry:()=>{if(invitation.status==='input')void openInvitation('',code)},
    stop:stopInvitation
  })
  if(!game)return finish(id)
  if(ui.hosting)void game.negotiate(data=>send('signal',id,data)).catch(()=>finish(id))
}
function message(raw:string){
  const {type,id,data}=JSON.parse(raw)
  if(typeof id!=='string')return
  if(type==='ready'){
    clearTimeout(timeout)
    if(ui.hosting)invitation.status='ready'
    else{
      active=id
      invitation.status='waiting'
    }
  }else if(ui.hosting&&type==='join'){
    queue.push(id)
    updateQueue()
  }else if(ui.hosting&&type==='left'){
    queue=queue.filter(item=>item!==id)
    if(active===id)finish(id)
    else updateQueue()
  }else if(id===active){
    if(type==='wait'&&!ui.hosting){
      invitation.position=data.position
    }else if(type==='start'){
      if(data){config=turnConfig(data);issued=Date.now()}
      startLink(id)
    }else if(type==='signal'&&link){
      const game=link
      void game.signal(data,ui.hosting,value=>send('signal',id,value)).catch(()=>{
        if(link===game)finish(id)
      })
    }
  }
}
export async function openInvitation(password:string,input:string,wait=false,retry=false){
  stopInvitation()
  ui.error=''
  preferWaiting=wait
  if(!retry)retries=0
  const recovering=ui.reconnecting
  const host=ui.hosting
  const action=host?'create':normalizeCode(input)
  if(!action)return
  invitation.status='opening'
  const controller=request=new AbortController()
  timeout=window.setTimeout(()=>controller.abort(),recovering?5000:15000)
  try{
    const endpoint=import.meta.env.VITE_RELAY_URL
    if(!endpoint)throw new RelayError(503)
    const result=await privateIce(endpoint,password.trim(),controller.signal,action)
    if(controller.signal.aborted)return
    if(host){
      config=result.config!
      issued=Date.now()
      await checkRelay(config,controller.signal)
    }
    if(controller.signal.aborted)return
    invitation.code=result.code
    const client=socket=new WebSocket(result.socketURL,['wolfghost',result.ticket])
    clearTimeout(timeout)
    timeout=window.setTimeout(fail,recovering?5000:15000)
    client.onmessage=e=>{
      if(socket!==client)return
      try{message(e.data)}catch{fail()}
    }
    client.onclose=e=>{
      if(socket!==client)return
      if(!host&&link&&e.reason==='Finished')return
      if(!host&&!recovering&&e.code===1006&&retries<2){
        stopInvitation()
        invitation.status='opening'
        timeout=window.setTimeout(()=>void openInvitation('',input,wait,true),1000*++retries)
      }else fail()
    }
  }catch(error){
    if(request!==controller)return
    stopInvitation()
    const http=error instanceof RelayError?error.status:0
    ui.error=http===401?'incorrectGroupPassword':
      http===404?'joinFailed':
      http===503?'relayMisconfigured':
      http===429?'rateLimit':
      http===502?'turnCredentialsUnavailable':
      'turnUnavailable'
  }
}
