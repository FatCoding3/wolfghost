import {OfficerPitch} from './officerPitch.ts'

const modules=new WeakMap<BaseAudioContext,Promise<boolean>>()

// Inline the processor so downloaded, single-file games don't need a server.
export function prepareOfficerVoice(ctx:BaseAudioContext){
  const pending=modules.get(ctx)
  if(pending)return pending
  if(!ctx.audioWorklet)return Promise.resolve(false)
  const source=`
    const Pitch=${OfficerPitch.toString()}
    registerProcessor('officer',class extends AudioWorkletProcessor {
      constructor(){
        super()
        this.pitch=new Pitch(sampleRate)
        this.port.onmessage=()=>{this.pitch=null}
      }
      process(inputs,outputs){
        if(!this.pitch)return false
        this.pitch.process(inputs[0][0],outputs[0][0])
        return true
      }
    })
  `
  const url='data:text/javascript;charset=utf-8,'+encodeURIComponent(source)
  const ready=ctx.audioWorklet.addModule(url).then(()=>true,()=>false)
  modules.set(ctx,ready)
  return ready
}

export function maskOfficer(input:AudioNode,output:AudioNode){
  const ctx=input.context
  let processor:AudioWorkletNode|ScriptProcessorNode|undefined
  let stopped=false
  const bass=ctx.createBiquadFilter(),treble=ctx.createBiquadFilter()
  bass.type='highpass'
  bass.frequency.value=64
  treble.type='lowpass'
  treble.frequency.value=5800
  bass.connect(treble).connect(output)

  // Never connect a dry path, even while the worklet is loading.
  void prepareOfficerVoice(ctx).then(ready=>{
    if(stopped)return
    if(ready){
      processor=new AudioWorkletNode(ctx,'officer',{channelCount:1,channelCountMode:'explicit',outputChannelCount:[1]})
    }else{
      // Older browsers and insecure LAN origins have no AudioWorklet.
      const pitch=new OfficerPitch(ctx.sampleRate)
      const legacy=ctx.createScriptProcessor(1024,1,1)
      legacy.onaudioprocess=e=>pitch.process(e.inputBuffer.getChannelData(0),e.outputBuffer.getChannelData(0))
      processor=legacy
    }
    input.connect(processor).connect(bass)
  })
  return ()=>{
    stopped=true
    if(processor){
      if('port' in processor)processor.port.postMessage('stop')
      else processor.onaudioprocess=null
      processor.disconnect()
    }
    treble.disconnect()
  }
}
