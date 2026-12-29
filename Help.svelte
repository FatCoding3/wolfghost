<script lang="ts">
  import {panelKeys,t,ui} from './session.svelte'
  import PanelLayout from './PanelLayout.svelte'
  import RoleArt from './RoleArt.svelte'
  const tabs=['gettingStarted','gameFlow','Controls'] as const
  let tab=$state<typeof tabs[number]>(ui.menu||ui.view.phase==='Lobby'?'gettingStarted':'gameFlow')
  const shortcuts=[
    ['mouseLook','L'],['releaseCursor','Esc'],['Camera','C'],['previousNextPlayer','←','→'],
    ['nodShakeHead','↑','↓'],['selectOrPoint','E','leftClick'],['exileSpare','Y','N'],
    ['detectSnoop',panelKeys.secondaryAction,'rightClick'],
    ['holyWater',panelKeys.secondaryAction,'rightClick'],['Detention',panelKeys.secondaryAction,'rightClick'],['skipTurn','S'],['Deck','D'],['Chat','T'],['toggleOrHoldToSpeak','M'],['Settings','G'],['howToPlay','K']
  ] as const
</script>

<PanelLayout title="howToPlay" {tabs} bind:active={tab}>
  {#if tab==='gettingStarted'}
    <div class="grid">
      {#each ['Villager','Werewolf'] as const as role}
        <section class="box team">
          <div class="art"><RoleArt {role}/></div>
          <div>
            <h3 class={{wolf:role==='Werewolf'}}>{t(role==='Werewolf'?'Wolf team':'Village team')}</h3>
            <p>{t(role==='Werewolf'?'wolfGoal':'villageGoal')}</p>
          </div>
        </section>
      {/each}
      <section class="box">
        <h3>{t('hostGame')}</h3>
        <p>{t('helpHost')}</p>
      </section>
      <section class="box">
        <h3>{t('joinGame')}</h3>
        <p>{t('helpJoin')}</p>
      </section>
      <p class="full"><kbd>D</kbd> {t('helpDeck')}</p>
    </div>
  {:else if tab==='gameFlow'}
    <div class="grid">
      <section class="box night">
        <h3>{t('Night')}</h3>
        <h4>{t('Pairing')}</h4>
        <p>{t('helpPairing')}</p>
        <h4>{t('Lovers')}</h4>
        <p>{t('helpLovers')}</p>
        <h4>{t('sharedNightTurn')}</h4>
        <p>{t('helpHunt')}</p>
        <p>{t('helpNightChat')}</p>
        <h4>{t('Hound')}</h4>
        <p>{t('helpHound')}</p>
        <h4>{t('Fortune Teller')}</h4>
        <p>{t('helpFortuneTeller')}</p>
        <h4>{t('Wolf Mage')} · <kbd>{panelKeys.secondaryAction}</kbd></h4>
        <p>{t('helpWolfMage')}</p>
        <h4>{t('Alpha Wolf')}</h4>
        <p>{t('helpAlphaWolf')}</p>
        <h4>{t('Serial Killer')} · {t('Independent')}</h4>
        <p>{t('helpSerialKiller')}</p>
        <h4>{t('Medium')}</h4>
        <p>{t('helpMedium')}</p>
        <h4>{t('Witch')}</h4>
        <p>{t('helpWitch')}</p>
        <h4>{t('Enchanter')}</h4>
        <p>{t('helpEnchanter')}</p>
        <h4>{t('Missionary')} · {t('Independent')}</h4>
        <p>{t('helpMissionary')}</p>
      </section>
      <section class="box day">
        <h3>{t('Daytime')}</h3>
        <h4>{t('Discussion')} · {t('Nomination')}</h4>
        <p>{t('helpNomination')}</p>
        <h4>{t('votingPerNominee')}</h4>
        <p>{t('helpVoting')}</p>
        <p><kbd>Y</kbd> {t('Exile')}　<kbd>N</kbd> {t('Spare')}</p>
        <h4>{t('voteResult')}</h4>
        <p>{t('helpVerdict')}</p>
        <h4>{t('Officer')} · <kbd>{panelKeys.secondaryAction}</kbd></h4>
        <p>{t('helpOfficer')}</p>
        <h4>{t('Priest')} · <kbd>{panelKeys.secondaryAction}</kbd></h4>
        <p>{t('helpPriest')}</p>
        <h4>{t('Hunter')}</h4>
        <p>{t('helpHunter')}</p>
        <h4>{t('Jester')} · {t('Independent')}</h4>
        <p>{t('helpJester')}</p>
      </section>
      <p class="full"><kbd>S</kbd> {t('helpSkip')}</p>
    </div>
  {:else}
    <div class="grid">
      <section class="box full">
        <h3>{t('lookAround')}</h3>
        <p>{t('helpActions')}</p>
        <p>{t('helpLook')} {t('helpTarget')}</p>
      </section>
      {#each [shortcuts.slice(0,7),shortcuts.slice(7)] as group}
        <div class="box">
          {#each group as [name,...keys]}
            <div class="shortcut">{t(name)}<span>{#each keys as key}<kbd>{key==='leftClick'||key==='rightClick'?t(key):key}</kbd>{/each}</span></div>
          {/each}
        </div>
      {/each}
      <p class="full">{t('helpMarkers')}</p>
    </div>
  {/if}
</PanelLayout>

<style>
  .grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--gap);font-size:14px}
  .full{grid-column:1/-1}
  p{margin:0;color:#d1dbec;line-height:1.55}
  p+p{margin-top:8px}
  h4{margin:13px 0 4px;color:#fff0d8}
  .team{display:flex;gap:16px;align-items:center}
  .team h3{font: bold 21px Georgia,serif;color:#9bddc6}
  .team h3.wolf{color:#ffac96}
  .art{width:82px;flex:none;filter:drop-shadow(0 5px 6px #0008)}
  .night h3,.day h3{font:bold 21px Georgia,serif;padding-bottom:8px;border-bottom:var(--line)}
  .night h3{color:#c3c8ff}
  .shortcut{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:39px}
  .shortcut+.shortcut{border-top:var(--line)}
  .shortcut span{display:flex;gap:4px}
  @media(max-width:660px){
    .grid{grid-template-columns:1fr;font-size:13px}
    .art{width:62px}
  }
</style>
