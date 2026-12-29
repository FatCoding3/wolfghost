export const graceMs=30_000

// Only the host and the occupant know a seat's key. Never put it in a public view.
export class ReconnectSeats {
  private keys=new Map<number,string>()
  private deadlines=new Map<number,number>()
  reserve(id:number){
    const key=crypto.randomUUID()
    this.keys.set(id,key)
    return key
  }
  release(id:number){
    this.keys.delete(id)
    this.deadlines.delete(id)
  }
  offline(id:number,now=Date.now()){
    if(this.keys.has(id)&&!this.deadlines.has(id))this.deadlines.set(id,now+graceMs)
  }
  get waiting(){return this.deadlines.keys()}
  resume(key:string,now=Date.now()){
    for(const [id,secret] of this.keys){
      if(secret!==key||now>=(this.deadlines.get(id)??Infinity))continue
      // The guest can detect an outage before the host's old link closes.
      this.deadlines.delete(id)
      return id
    }
  }
  expired(now=Date.now()){
    const ids=[]
    for(const [id,end] of this.deadlines)if(now>=end){
      this.release(id)
      ids.push(id)
    }
    return ids
  }
}
