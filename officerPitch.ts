// Self-contained so the standalone HTML can load the same code in an AudioWorklet.
export class OfficerPitch {
  declare private rate:number
  declare private input:Float32Array
  declare private mix:Float32Array
  declare private mask:number
  declare private clock:number
  declare private next:number
  declare private center:number
  declare private voiced:number
  declare private history:Float32Array
  declare private sorted:Float32Array
  declare private pitch:number
  declare private resonance:number
  declare private analysis:Float32Array
  constructor(rate:number){
    this.rate=rate
    this.clock=0
    this.next=0
    this.center=0
    this.voiced=0
    this.history=new Float32Array(150)
    this.sorted=new Float32Array(150)
    this.pitch=96
    this.resonance=.74
    const size=2**Math.ceil(Math.log2(rate*.1))
    this.mask=size-1
    this.input=new Float32Array(size)
    this.mix=new Float32Array(size)
    this.analysis=new Float32Array(512)
  }

  // Search the first strong correlation peak over 70–430 Hz. Averaging
  // before decimation keeps the search cost independent of device rate.
  private period(at:number){
    const step=Math.max(1,Math.round(this.rate/8000))
    const hz=this.rate/step
    const max=Math.ceil(hz/70),length=Math.round(.022*hz)
    const x=this.analysis
    let power=0
    let pos=at-Math.floor((length+max)*step/2)
    for(let i=0;i<length+max;i++){
      let sum=0
      for(let j=0;j<step;j++)sum+=this.input[pos++ & this.mask]
      x[i]=sum/step
      power+=x[i]*x[i]
    }
    if(power<.001)return 0
    let best=.53,lag=0,prev=1,before=1
    for(let d=Math.floor(hz/430)-1;d<=max;d++){
      let cross=0,energy=0
      const offset=(max-d)>>1
      for(let k=offset;k<offset+length;k++){
        const a=x[k],b=x[k+d]
        cross+=a*b
        energy+=a*a+b*b
      }
      const score=2*cross/(energy+1e-8)
      if(prev>before&&prev>=score&&prev>best){
        lag=d-1+.5*(score-before)/(2*prev-before-score)
        best=prev+.09
      }
      before=prev
      prev=score
    }
    return lag*step
  }

  private grain(){
    const rate=this.rate
    const at=this.clock-Math.round(rate*.023)
    const period=this.period(at)
    if(period){
      const hz=rate/period
      // Follow the speaker's usual register slowly, retaining faster inflections.
      this.history[this.voiced++%this.history.length]=hz
      const length=Math.min(this.voiced,this.history.length)
      this.sorted.set(this.history)
      this.sorted.sort()
      const baseline=this.sorted[this.sorted.length-Math.ceil(length/2)]
      const target=96*Math.pow(hz/baseline,.72)
      this.pitch+=.45*(Math.max(72,Math.min(132,target))-this.pitch)
      this.resonance=.79-.11*Math.max(0,Math.min(1,(baseline-145)/94))
    }
    // Align successive grains to vocal pulses, then space them at the new
    // pitch. Read more slowly within each grain to lower vocal resonances.
    this.center=period?this.center+Math.round((at-this.center)/period)*period:at
    const hop=rate/this.pitch
    const radius=period?Math.min(hop,period/this.resonance):hop
    const gain=Math.sqrt(hop/radius)
    const dest=Math.round(this.next+rate*.016)
    for(let j=1-Math.ceil(radius);j<radius;j++){
      const read=this.center+j*this.resonance
      const i=Math.floor(read),f=read-i
      const sample=this.input[i&this.mask]*(1-f)+this.input[(i+1)&this.mask]*f
      this.mix[(dest+j)&this.mask]+=sample*gain*(.5+.5*Math.cos(Math.PI*j/radius))
    }
    this.next+=hop
  }

  process(input:Float32Array|undefined,output:Float32Array){
    for(let i=0;i<output.length;i++){
      const pos=this.clock&this.mask
      this.input[pos]=input?.[i]??0
      if(this.clock>=this.next)this.grain()
      output[i]=this.mix[pos]
      this.mix[pos]=0
      this.clock++
    }
  }
}
