<script lang="ts">
  import {panelKeys,t,ui} from './session.svelte'
  import PanelLayout from './PanelLayout.svelte'
  import {descriptions} from './deck'
  import RoleArt from './RoleArt.svelte'
  const tabs=['Getting started','Game flow','Controls'] as const
  let tab=$state<typeof tabs[number]>(ui.menu||ui.view.phase==='Lobby'?'Getting started':'Game flow')
  const shortcuts=[
    ['Mouse look','L'],['Release cursor','Esc'],['Camera','C'],['Previous / next player','←','→'],
    ['Nod / shake head','↑','↓'],['Select or point','E','Left click'],['Exile / spare','Y','N'],
    ['Holy water',panelKeys.dayAction,'Right click'],['Detention',panelKeys.dayAction,'Right click'],['Skip turn','S'],['Deck','D'],['Chat','T'],['Toggle or hold to speak','M'],['Settings','G'],['How to play','K']
  ] as const
</script>

<PanelLayout title="How to play" {tabs} bind:active={tab}>
  {#if tab==='Getting started'}
    <div class="grid">
      {#each ['Villager','Werewolf'] as const as role}
        <section class="box team">
          <div class="art"><RoleArt {role}/></div>
          <div>
            <h3 class={{wolf:role==='Werewolf'}}>{t(role==='Werewolf'?'Wolf team':'Village team')}</h3>
            <p>{t(role==='Werewolf'?'Win when no Serial Killers remain and wolves equal or outnumber all other survivors.':'Eliminate all wolves and Serial Killers.')}</p>
          </div>
        </section>
      {/each}
      <section class="box">
        <h3>{t('Host game')}</h3>
        <p>{t('Share the code privately. Anyone with it can join. In Game settings, choose cards, add bots and set timers. Start with 5–16 players.')}</p>
      </section>
      <section class="box">
        <h3>{t('Join game')}</h3>
        <p>{t('Enter the six-character code to join or wait for a seat.')}</p>
      </section>
      <p class="full"><kbd>D</kbd> {t('Check the deck to see which roles are in play. Read your card and select Ready. The first night starts when everyone is ready. Select the card at the bottom left to review it.')}</p>
    </div>
  {:else if tab==='Game flow'}
    <div class="grid">
      <section class="box night">
        <h3>{t('Night')}</h3>
        <h4>{t('Pairing')}</h4>
        <p>{t('On the first night, Cupid pairs two players. Missing choices are random.')}</p>
        <h4>{t('Lovers')}</h4>
        <p>{t('Lovers know each other’s roles, keep their teams and die together. They talk privately each night while alive.')}</p>
        <h4>{t('Shared night turn')}</h4>
        <p>{t('Wolves hunt, Seers inspect and Guardians protect at the same time. Tied hunts are decided at random.')}</p>
        <p>{t('Only your group sees you move. Ghosts talk to each other and to Mediums during the shared turn.')}</p>
        <h4>{t('Alpha Wolf')}</h4>
        <p>{t(descriptions['Alpha Wolf'])}</p>
        <h4>{t('Serial Killer')} · {t('Independent')}</h4>
        <p>{t(descriptions['Serial Killer'])}</p>
        <h4>{t('Medium')}</h4>
        <p>{t(descriptions.Medium)}</p>
        <h4>{t('Witch')}</h4>
        <p>{t(descriptions.Witch)}</p>
        <h4>{t('Enchanter')}</h4>
        <p>{t(descriptions.Enchanter)}</p>
        <h4>{t('Missionary')} · {t('Independent')}</h4>
        <p>{t(descriptions.Missionary)}</p>
      </section>
      <section class="box day">
        <h3>{t('Daytime')}</h3>
        <h4>{t('Discussion')} · {t('Nomination')}</h4>
        <p>{t('Survivors discuss, then each may nominate any survivor, including themselves. Ghosts can listen.')}</p>
        <h4>{t('Voting per nominee')}</h4>
        <p>{t('Each nominee gets a separate ballot. All living players, including the nominee, vote to exile or spare them. The Mayor’s exile vote counts twice.')}</p>
        <p><kbd>Y</kbd> {t('Exile')}　<kbd>N</kbd> {t('Spare')}</p>
        <h4>{t('Vote result')}</h4>
        <p>{t('Only the sole leader with more exile votes than half the living player count is exiled. A tie spares everyone.')}</p>
        <h4>{t('Officer')} · <kbd>{panelKeys.dayAction}</kbd></h4>
        <p>{t(descriptions.Officer)}</p>
        <h4>{t('Priest')} · <kbd>{panelKeys.dayAction}</kbd></h4>
        <p>{t(descriptions.Priest)}</p>
        <h4>{t('Hunter')}</h4>
        <p>{t(descriptions.Hunter)}</p>
        <h4>{t('Jester')} · {t('Independent')}</h4>
        <p>{t(descriptions.Jester)}</p>
      </section>
      <p class="full"><kbd>S</kbd> {t('Skip is unavailable during voting. Only players with an action or speaking turn left need to skip. Ghosts count only during the shared night turn with a living Medium.')}</p>
    </div>
  {:else}
    <div class="grid">
      <section class="box full">
        <h3>{t('Look around')}</h3>
        <p>{t('Aim at the ground at your feet to target yourself. Left-click to point during discussion. Confirm nominations and night actions in the prompt. Vote in the ballot window.')}</p>
        <p>{t('Move the mouse or swipe. With the cursor visible, drag with the left mouse button.')} {t('The closest eligible player to the cursor or crosshair is selected. Scroll to adjust external views.')}</p>
      </section>
      {#each [shortcuts.slice(0,7),shortcuts.slice(7)] as group}
        <div class="box">
          {#each group as [name,...keys]}
            <div class="shortcut">{t(name)}<span>{#each keys as key}<kbd>{key==='Left click'||key==='Right click'?t(key):key}</kbd>{/each}</span></div>
          {/each}
        </div>
      {/each}
      <p class="full">{t('A dot marks a human and a diamond marks a known wolf. Tap gesture keys faster to speed up.')}</p>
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
