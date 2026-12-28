<script lang="ts">
  import Notice from './Notice.svelte'
  import ReportCard from './ReportCard.svelte'
  import {outcomes,reportCards,reportMessage,reportTitle} from './nightEvents'
  import {finishReport,t,ui} from './session.svelte'

  let index=$state(0)
  let evening=$derived(ui.view.dayEvents.length>0)
  let day=$derived(ui.view.day-(evening&&ui.view.phase==='Night'?1:0))
  let cards=$derived(reportCards(evening?ui.view.dayEvents:ui.view.nightEvents))
  let card=$derived(cards[index])
  let outcome=$derived(outcomes[card.kinds[0]])
  let last=$derived(index+1===cards.length)
  function next(){
    if(last)finishReport()
    else index++
  }
</script>

{#key index}
  <ReportCard heading={t(evening?'Day report':'Night report')+' · '+t(evening?'Day {name}':'Night {name}',String(day))}
    detail={index+1+' / '+cards.length} title={t(reportTitle(card.kinds))}
    icons={card.kinds} accent={outcome.color} {last} {next}>
    <Notice {...reportMessage(card.kinds)} name={ui.view.names[card.target]}/>
    {#if card.role}<br/><strong>{t(card.role)}</strong>{/if}
  </ReportCard>
{/key}
