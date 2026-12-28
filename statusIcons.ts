import type {NightEvent} from './nightEvents'

const assets=import.meta.glob<string>('./status-icons/*.svg',{eager:true,query:'?inline',import:'default'})
export function statusIconUrl(kind:NightEvent['kind']|'prediction'){
  return assets[`./status-icons/${kind}.svg`]
}
