import {volumeDefaults,validPercent,type Volumes} from './mixer.ts'
import type {Language} from './i18n'

export const cameraViews=['First person','Third person','Front view'] as const
export const cameraBack={Near:2.5,Medium:3.5,Far:4.6,Farther:6.2,Distant:8.3,Panoramic:11.2}
export const cameraSteps=Object.keys(cameraBack) as (keyof typeof cameraBack)[]
export const defaults = {
  language:'en' as Language,
  mouseLook:true,
  pushToTalk:false,
  cameraView:'First person' as typeof cameraViews[number],
  cameraDistance:'Medium' as typeof cameraSteps[number],
  sensitivity:100,
  invertY:false,
  labels:true,
  economy:false,
  ...volumeDefaults
}
export type Settings=typeof defaults
const key='wolfghost.settings.v1'

export function loadSettings():Settings{
  try{
    const saved=JSON.parse(localStorage.getItem(key)??'{}')
    const result={...defaults}
    if(cameraViews.includes(saved.cameraView))result.cameraView=saved.cameraView
    else if(saved.thirdPerson===true)result.cameraView='Third person'
    if(cameraSteps.includes(saved.cameraDistance))result.cameraDistance=saved.cameraDistance
    if(saved.language==='vi')result.language='vi'
    for(const name of ['mouseLook','pushToTalk','invertY','labels','economy'] as const){
      if(typeof saved[name]==='boolean')result[name]=saved[name]
    }
    if(Number.isInteger(saved.sensitivity)&&saved.sensitivity>=25&&saved.sensitivity<=200)
      result.sensitivity=saved.sensitivity
    for(const name of Object.keys(volumeDefaults) as (keyof Volumes)[]){
      if(validPercent(saved[name]))result[name]=saved[name]
    }
    return result
  }catch{return {...defaults}}
}
export function saveSettings(settings:Settings){
  try{localStorage.setItem(key,JSON.stringify(settings));return true}
  catch{return false}
}
