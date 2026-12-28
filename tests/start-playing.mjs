// Advance through the private deal for tests that exercise later turns.
export function startPlaying(game){
  if(!game.start())return false
  for(const id of game.roster)if(!game.bots.includes(id))game.confirmReady(id,game.token)
  return true
}
