import {turnCredentials} from './turn.mjs'
// Bound waiting sockets separately from the game's 16 seats.
const maxWaiting=64
const open=ws=>ws?.readyState===1
const send=(ws,data)=>{if(open(ws))ws.send(JSON.stringify(data))}
const reject=status=>new Response(null,{status})

export class InvitationRoom {
  constructor(ctx,env){
    this.env=env
    this.ctx=ctx
    this.kv=ctx.storage.kv
  }
  socket(tag){
    return this.ctx.getWebSockets(tag).find(open)
  }
  // Only the Worker can create the host ticket. Guests need a live host.
  // Tickets are scoped to this object, consumed once and expire in 45 seconds.
  fetch(request){
    const host=this.socket('host')
    const now=Date.now()
    if(request.method==='POST'){
      const create=new URL(request.url).pathname==='/create'
      if(create&&(host||this.kv.get('used')))return reject(409)
      if(!create&&!host)return reject(404)
      if(this.ctx.getWebSockets().length>maxWaiting)return reject(429)
      const token=crypto.randomUUID()
      const tickets=this.kv.get('tickets')??{}
      for(const key in tickets)if(tickets[key].expires<=now)delete tickets[key]
      if(Object.keys(tickets).length>=32)return reject(429)
      tickets[token]={create,expires:now+45000}
      this.kv.put('tickets',tickets)
      if(create){
        this.kv.put('used',true)
        this.ctx.storage.setAlarm(now+45000)
      }
      return new Response(token)
    }
    const token=request.headers.get('X-Ticket')
    const tickets=this.kv.get('tickets')??{}
    const ticket=tickets[token]
    if(!ticket||!(ticket.expires>now))return reject(401)
    delete tickets[token]
    this.kv.put('tickets',tickets)
    const {create}=ticket
    if(create?!!host:!host)return reject(409)
    if(this.ctx.getWebSockets().length>maxWaiting)return reject(429)
    const [client,ws]=Object.values(new WebSocketPair())
    const id=create?'host':crypto.randomUUID()
    this.ctx.acceptWebSocket(ws,[id])
    ws.serializeAttachment({id,started:false,expires:null,messages:0})

    send(ws,{type:'ready',id})
    if(!create)send(host,{type:'join',id})
    return new Response(null,{status:101,webSocket:client,headers:{'Sec-WebSocket-Protocol':'wolfghost'}})
  }
  async webSocketMessage(ws,raw){
    if(typeof raw!=='string'||raw.length>70000)return ws.close(1008,'Invalid message')
    let msg
    try{msg=JSON.parse(raw)}catch{return ws.close(1008,'Invalid JSON')}
    const from=ws.deserializeAttachment()
    const isHost=from.id==='host'
    if(!msg||typeof msg.id!=='string'||msg.id.length!==36)return
    const guest=isHost?this.socket(msg.id):ws
    if(!guest)return
    const state=guest.deserializeAttachment()
    if(state.id!==msg.id)return
    if(isHost&&msg.type==='wait'&&!state.started){
      const {reason,position}=msg.data??{}
      if(['playing','full',''].includes(reason)&&Number.isInteger(position))
        send(guest,{type:'wait',id:state.id,data:{reason,position}})
      return
    }
    if(isHost&&msg.type==='finish'){
      guest.close(1000,msg.data==='done'?'Finished':'Failed')
      return
    }
    // The host automatically starts the next queued connection when a seat is free.
    if(isHost&&msg.type==='start'&&!state.started){
      state.started=true
      state.expires=Date.now()+30000
      this.ctx.storage.setAlarm(state.expires)
      guest.serializeAttachment(state)
      try{
        const credentials=await turnCredentials(this.env)
        const refresh=msg.data===true?await turnCredentials(this.env):null
        if(!open(guest)||!open(ws))return
        state.ready=true
        guest.serializeAttachment(state)
        send(guest,{type:'start',id:state.id,data:credentials})
        send(ws,{type:'start',id:state.id,data:refresh})
      }catch{
        guest.close(1011,'TURN unavailable')
        send(ws,{type:'left',id:state.id})
      }
      return
    }
    if(!state.ready||msg.type!=='signal'||++state.messages>260)return guest.close(1008,'Not allowed')
    const data=msg.data
    const description=data?.type===(isHost?'offer':'answer')&&typeof data.sdp==='string'&&data.sdp.length<=65536
    const candidate=typeof data?.candidate==='string'&&data.candidate.length<=4096&&/ typ relay( |$)/.test(data.candidate)
    if(!description&&!candidate)return guest.close(1008,'Invalid signal')
    guest.serializeAttachment(state)
    send(isHost?guest:this.socket('host'),{type:'signal',id:state.id,data})
  }
  webSocketClose(ws){
    const {id}=ws.deserializeAttachment()
    if(id==='host')return this.retire()
    send(this.socket('host'),{type:'left',id})
  }
  webSocketError(ws){
    ws.close(1011,'Socket error')
    return this.webSocketClose(ws)
  }
  async retire(){
    for(const ws of this.ctx.getWebSockets())if(open(ws))ws.close(1000,'Invitation closed')
    await this.ctx.storage.deleteAll()
  }
  async alarm(){
    const now=Date.now()
    const host=this.socket('host')
    if(!host)return this.retire()
    let next=Infinity
    for(const ws of this.ctx.getWebSockets()){
      if(ws===host||!open(ws))continue
      const {id,expires}=ws.deserializeAttachment()
      if(!expires)continue
      if(expires<=now){
        ws.close(1000,'Timed out')
        send(host,{type:'left',id})
      }else next=Math.min(next,expires)
    }
    if(Number.isFinite(next))await this.ctx.storage.setAlarm(next)
  }
}
