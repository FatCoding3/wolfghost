const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export function roomCode(){
  return Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>alphabet[n%32]).join('')
}
export function normalizeCode(value:string){
  const code=value.trim().toUpperCase()
  return code.length===6&&[...code].every(c=>alphabet.includes(c))?code:''
}
