<script lang="ts">
  import Notice from './Notice.svelte'
  import {finished} from './match'
  import {t,ui} from './session.svelte'
  let s=$derived(ui.view)
  let pack=$derived(finished(s.phase)?s.pack:s.pack.filter(id=>id!==s.id))
</script>

{#if s.partner}
  <div class="couple">♥ {s.names[s.partner.id]} · {t(s.partner.role)}</div>
{:else if s.couple.length}
  <div class="couple">♥ {s.couple.map(id=>s.names[id]).join(' · ')}</div>
{/if}
{#if s.detained}
  <div class="channel">{t('Interrogation')} · {t('Officer')}</div>
{:else if s.interrogation!=null}
  <div class="channel">{t('Interrogation')} · {s.names[s.interrogation]}</div>
{:else if s.phase==='Night'&&s.nightStep==='Hunt'&&s.allowed&&s.online&&!pack.length}
  <div class="channel">{t(s.channel==='Ghosts'?(s.deck.Medium?'mediumAndGhosts':'Ghosts'):'Pack')}</div>
{/if}
{#if s.recruited}<div class="channel">{t('youHaveJoinedACult')}</div>{/if}
{#if s.recruits.length}<div class="channel">{t('Recruited')} · {s.recruits.map(i=>s.names[i]).join(', ')}</div>{/if}
{#if pack.length||s.secret}
  <div id="secret">
    {#if pack.length}<div>{t('Pack')} · <b>{pack.map(i=>s.names[i]).join(', ')}</b></div>{/if}
    {#if s.secret}<div><Notice line={s.secret}/></div>{/if}
  </div>
{/if}
