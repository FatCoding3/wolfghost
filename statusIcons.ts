import type {StatusIcon} from './skillIcons'

const assets=import.meta.glob<string>('./status-icons/*.svg',{eager:true,query:'?inline',import:'default'})
export function statusIconUrl(kind:StatusIcon){
  return assets[`./status-icons/${kind}.svg`]
}
