import {messages} from './en.ts'

export const animals=['Fox','Rabbit','Panda','Tiger','Owl','Deer','Cat','Koala','Frog','Penguin','Pig','Dog','Mouse','Duck','Chicken','Elephant','Hippo','Snake','WhiteCat','GrayCat'] as const
export type Animal=typeof animals[number]
export const colors=[0x54a9b5,0xd87151,0x8f94ff,0x64b687,0xc578a7,0x5babdd,0xd6924e,0x66b392,0xca5151,0x6c8cd4,0xb978d2,0x369b99,0xee975c,0x81aa55,0xb75d8b,0x5379aa]
export type Profile={name:string,animal:Animal,color:number}
export function validProfile(p:unknown):p is Profile{
  if(!p||typeof p!=='object')return false
  const {name,animal,color}=p as Profile
  return typeof name==='string'&&name.length<=16&&name===name.trim().normalize('NFC')&&
    /^[\p{L}\p{N}][\p{L}\p{N}\p{M} _-]*$/u.test(name)&&animals.includes(animal)&&
    Number.isInteger(color)&&color>=0&&color<colors.length
}
export const sameName=(a:string,b:string)=>a.toLowerCase()===b.toLowerCase()

export const defaultProfile:Profile={name:messages.defaultName,animal:'Panda',color:8}
const profileKey='wolfghost.profile.v1'

// Copy only editable fields from storage and from incoming guest messages.
export function readProfile(value:unknown):Profile|undefined{
  if(!validProfile(value))return
  const {name,animal,color}=value
  return {name,animal,color}
}
export function loadProfile(){
  try{return readProfile(JSON.parse(localStorage.getItem(profileKey)??'null'))}
  catch{return undefined}
}
export function storeProfile(profile:Profile){
  try{localStorage.setItem(profileKey,JSON.stringify(profile));return true}
  catch{return false}
}
export function availableProfile(profile:Profile,used:string[]):Profile{
  let name=profile.name
  for(let n=2;used.some(other=>sameName(name,other));n++){
    const suffix=' '+n
    name=profile.name.slice(0,16-suffix.length).replace(/[\uD800-\uDBFF]$/,'').trimEnd()+suffix
  }
  return {name,animal:profile.animal,color:profile.color}
}
