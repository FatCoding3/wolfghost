import {test} from 'node:test'
import assert from 'node:assert/strict'
import {OfficerPitch} from '../officerPitch.ts'

for(const rate of [44100,48000]){
  for(const hz of [145,239]){
    test('officer voice converges from '+hz+' Hz to 96 Hz at '+rate+' Hz',()=>{
      const pitch=new OfficerPitch(rate)
      const input=new Float32Array(rate)
      const output=new Float32Array(rate)
      for(let i=0;i<rate;i++){
        const phase=2*Math.PI*i*hz/rate
        input[i]=.2*Math.sin(phase)+.1*Math.sin(2*phase)
      }
      for(let i=0;i<rate;i+=128)pitch.process(input.subarray(i,i+128),output.subarray(i,i+128))
      assert.ok(output.every(Number.isFinite))
      // Compare energy at the intended pitch and at the original pitch.
      function amplitude(freq){
        let re=0,im=0
        for(let i=rate/2;i<rate;i++){
          const phase=2*Math.PI*i*freq/rate
          re+=output[i]*Math.cos(phase)
          im+=output[i]*Math.sin(phase)
        }
        return Math.hypot(re,im)*4/rate
      }
      assert.ok(amplitude(96)>.03)
      assert.ok(amplitude(96)>5*amplitude(hz))
      pitch.process(undefined,output)
      assert.ok(output.subarray(rate/10).every(x=>x===0))
    })
  }
}
