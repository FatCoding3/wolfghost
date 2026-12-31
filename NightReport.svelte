<script lang="ts">
  import {onMount} from 'svelte'
  import Notice from './Notice.svelte'
  import ReportCard from './ReportCard.svelte'
  import {inspectionIcon} from './skillIcons'
  import {finishReport,t,ui} from './session.svelte'

  let dialog:HTMLDialogElement
  let card=$derived(ui.notifications[0])
  let last=$derived(ui.notifications.length===1||card.type==='hunter'&&ui.view.hunter>=0)
  onMount(()=>{
    dialog.showModal()
    return ()=>dialog.close()
  })
</script>

<dialog bind:this={dialog} closedby="none" oncancel={e=>e.preventDefault()} aria-labelledby="report-title">
  {#key card}
    {#if card.type==='public'}
      {const r=$derived(card.report)}
      <ReportCard heading={t(r.instant?'causesOfDeath':r.night?'nightReport':'dayReport')+' · '+t(r.night?'nightName':'dayName',String(r.day))}
        detail={card.index+' / '+card.total} title={t(r.title)}
        icons={r.kinds??[r.kind]} accent={r.color} {last} next={finishReport}>
        <Notice message={r.text} name={r.name} causes={r.causes}/>
      </ReportCard>
    {:else if card.type==='couple'}
      <ReportCard heading={t('Cupid')+' · '+t('nightName',String(card.night))}
        title={t('Lovers')} icons={['couple']} accent="#ff91a5" {last} next={finishReport}>
        <Notice message="fellInLove" name={card.name}/>
      </ReportCard>
    {:else if card.type==='prediction'}
      <ReportCard heading={t(card.role)+' · '+t('nightName',String(card.night))}
        title={t(card.role==='Hound'?'trailResult':card.role==='Wolf Mage'?'detectSnoop':'predictionResult')}
        icons={[inspectionIcon(card.role)]} accent="#fff" {last} next={finishReport}>
        <Notice line={card.secret}/>
      </ReportCard>
    {:else}
      <ReportCard heading={t('Hunter shot')} title={t(ui.view.shotByHunter?'youWereShotByAnotherHunter':'yourFinalShot')}
        icons={['shot']} accent="#ffb482" {last} next={finishReport}>
        {t(ui.view.hunter===ui.view.id?'chooseALivingPlayerToShoot':'waitForShot')}
      </ReportCard>
    {/if}
  {/key}
</dialog>
