<script lang="ts">
  import {announcementParts,noticeParts,resultTone,type InspectionResult,type TextKey} from './i18n'
  import {t,ui} from './session.svelte'

  let props:{line:string}|{message:TextKey,name?:string,causes?:TextKey[]}=$props()
  let parts:ReturnType<typeof noticeParts>&{reading?:InspectionResult}=$derived('line' in props
    ?announcementParts(ui.settings.language,props.line)
    :noticeParts(ui.settings.language,props.message,props.name,undefined,props.causes))
</script>

{parts.before}{#if parts.name}<strong class="player-name">{parts.name}</strong>{/if}{#if parts.reading}
  {' · '}<strong class={'nature-value '+resultTone[parts.reading]}>{t(parts.reading)}</strong>
{:else}{parts.after}{/if}

<style>
  .player-name{
    color:#ffda8c;font-weight:800;overflow-wrap:anywhere;
    background:#ffbc451a;border-radius:.3em;padding:0 .18em;
    box-decoration-break:clone;-webkit-box-decoration-break:clone
  }
</style>
