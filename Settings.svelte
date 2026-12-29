<script lang="ts">
  import {cameraSteps,cameraViews,defaults} from './settings'
  import PanelLayout from './PanelLayout.svelte'
  import {t,ui,closePanel,toggleMic,disconnectMic,limit} from './session.svelte'
  import PlayerVolumes from './PlayerVolumes.svelte'
  import RoomTab from './RoomTab.svelte'
  const prefs=ui.settings
  const baseTabs=['General','Sound','playerVolumes'] as const
  const tabs=$derived(ui.menu||ui.watch?baseTabs:[...baseTabs,'Room'] as const)
  let s=$derived(ui.view)
  const playback=[
    ['master','masterVolume'],['music','backgroundMusic'],['ambience','Ambience'],
    ['effects','gameEffects'],['interfaceVolume','interfaceSounds']
  ] as const
  const voices=[
    ['volume','voicePlayback'],['micVolume','microphoneVolume']
  ] as const
  const asGhost=[
    ['livingVolume','livingVoices'],['ghostVolume','ghostVoices']
  ] as const
  function reset(){
    Object.assign(prefs,defaults,{language:prefs.language})
    ui.playerVolumes.fill(100)
    ui.playerMuted.fill(false)
  }
</script>

<PanelLayout title="Settings" {tabs} bind:active={ui.settingsTab}>
  {#if ui.settingsTab==='General'}
    <div class="grid">
      <section class="box">
        <h3>{t('Camera')} <kbd>C</kbd></h3>
        <div class="choice">
          {#each cameraViews as view,i}
            <button class="choice-toggle" aria-pressed={prefs.cameraView===view} onclick={()=>prefs.cameraView=view}>
              <svg viewBox="0 0 52 34" aria-hidden="true">
                {#if i===0}
                  <path d="M4 17Q26 -9 48 17Q26 43 4 17Z"/><circle cx="26" cy="17" r="8"/><circle cx="26" cy="17" r="3" fill="currentColor"/>
                {:else}
                  <path d="M12 31Q13 23 20 21M40 31Q39 23 32 21M17 15Q16 3 26 3T35 15Q35 24 26 25Q17 24 17 15Z"/>
                  {#if i===2}<path d="M22 14v2m8-2v2m-7 3q3 3 6 0"/>
                  {:else}<path d="M18 16q8 6 16 0M6 11V4h7m26 0h7v7M6 24v7h4m32 0h4v-7"/>{/if}
                {/if}
              </svg>
              {t(view)}
            </button>
          {/each}
        </div>
        {#if prefs.cameraView!=='First person'}
          <h4>{t('cameraDistance')}</h4>
          <div class="choice">
            {#each cameraSteps as step}
              <button class="choice-toggle" aria-pressed={prefs.cameraDistance===step} onclick={()=>prefs.cameraDistance=step}>{t(step==='Medium'?'midDistance':step)}</button>
            {/each}
          </div>
        {/if}
        <label class="sensitivity">{t('lookSensitivity')} <output>{prefs.sensitivity}%</output>
          <input type="range" min="25" max="200" step="5" bind:value={prefs.sensitivity}/>
        </label>
      </section>
      <div class="stack">
        <section class="box">
          <label>{t('Language')}
            <select bind:value={prefs.language}>
              <option value="en" lang="en">{t('english')}</option>
              <option value="vi" lang="vi">{t('vietnamese')}</option>
            </select>
          </label>
        </section>
        <section class="box">
          <h3>{t('Controls')}</h3>
          <label>{t('startMatchesWithMouseLookOn')}<input type="checkbox" bind:checked={prefs.mouseLook}/></label>
          <label>{t('invertVerticalLook')}<input type="checkbox" bind:checked={prefs.invertY}/></label>
        </section>
        <section class="box">
          <h3>{t('Display')}</h3>
          <label>{t('showPlayerNames')}<input type="checkbox" bind:checked={prefs.labels}/></label>
          <label>{t('lowerResolutionToSavePower')}<input type="checkbox" bind:checked={prefs.economy}/></label>
        </section>
      </div>
    </div>
  {:else if ui.settingsTab==='Sound'}
    <div class="grid">
      <div class="stack">
        {@render levels('gameAudio',playback)}
        {#if s.online}{@render levels('onlyWhenYouAreAGhost',asGhost)}{/if}
      </div>
      <div class="stack">
        {@render levels('voiceAndMicrophone',voices)}
        <section class="box mic">
          <h3>{t('microphoneMode')} <kbd>M</kbd></h3>
          <div class="choice modes">
            <button class="choice-toggle" aria-pressed={!prefs.pushToTalk} onclick={()=>prefs.pushToTalk=false}>{t('Toggle')}</button>
            <button class="choice-toggle" aria-pressed={prefs.pushToTalk} onclick={()=>prefs.pushToTalk=true}>{t('holdToSpeak')}</button>
          </div>
        </section>
        {#if s.online}
          <section class="box mic">
            <h3>{t(s.channel)} · {t(s.allowed?'youCanSpeak':'listenOnly')}</h3>
            <button disabled={ui.mic.busy||(!ui.mic.connected&&!s.allowed)} onclick={()=>ui.mic.connected?disconnectMic():toggleMic()}>
              {t(ui.mic.connected?'disconnectMicrophone':'enableMicrophone')}
            </button>
            {#if ui.hosting}
              <label>{t('mixFourLoudestSpeakersPerListener')}<input type="checkbox" checked={ui.mic.limit} onchange={e=>limit(e.currentTarget.checked)}/></label>
            {/if}
            {#if ui.error}<p role="alert">{t(ui.error)}</p>{/if}
          </section>
        {:else}
          {@render levels('onlyWhenYouAreAGhost',asGhost)}
        {/if}
      </div>
    </div>
  {:else if ui.settingsTab==='Room'}
    <RoomTab/>
  {:else}
    <section class="box"><PlayerVolumes/></section>
  {/if}
  {#if !ui.saved}<p class="note">{t('storageUnavailable')}</p>{/if}
  {#snippet actions()}
    {#if ui.settingsTab!=='Room'}
      <button onclick={reset}>↺ {t('resetDefaults')}</button>
    {/if}
    <button class="gold" onclick={closePanel}>{t('Done')}</button>
  {/snippet}
</PanelLayout>

{#snippet levels(title:'gameAudio'|'onlyWhenYouAreAGhost'|'voiceAndMicrophone',group:typeof playback|typeof voices|typeof asGhost)}
  <section class="box">
    <h3>{t(title)}</h3>
    {#each group as [key,name]}
      <label class="level">
        <span>{t(name)}</span>
        <input type="range" name={key} aria-label={t(name)} min="0" max="100" step="5" bind:value={prefs[key]}/>
        <output>{prefs[key]}%</output>
      </label>
    {/each}
  </section>
{/snippet}

<style>
  .grid,.stack,.choice{display:grid;gap:var(--gap)}
  .grid{grid-template-columns:repeat(2,minmax(0,1fr));align-items:start}
  .choice{grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
  h3 kbd,.sensitivity output{float:right}
  h4{margin:16px 0 8px;font-size:14px;font-weight:500}
  svg{display:block;width:44px;margin:0 auto 7px;color:inherit;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round}
  .gold{margin-left:auto}
  .choice button{padding:10px 4px;font-size:13px;color:#cad4e6}
  .choice button:has(svg){display:grid;grid-template-rows:auto 1fr;align-items:start;text-wrap:balance}
  label{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:40px;font-size:14px;cursor:pointer}
  .level{display:grid;grid-template-columns:40% minmax(0,1fr) 43px;gap:6px;min-height:45px}
  .sensitivity{display:block;margin-top:16px;border-top:var(--line);padding-top:14px}
  .choice.modes{grid-template-columns:1fr 1fr}
  .mic button{width:100%;margin:4px 0}
  select{color:#ffda9d;background:#111a2c;border:1px solid #ffefcd42;border-radius:8px;padding:7px 10px;font:inherit}
  output{text-align:right;color:#ffcf89;font-variant-numeric:tabular-nums}
  input{cursor:pointer;margin:0}
  input[type=range]{padding:0;display:block;min-width:0;accent-color:#ffcf89}
  .sensitivity input{margin-top:10px}
  input[type=checkbox]{appearance:none;flex:none;width:38px;height:22px;padding:3px;border:0;border-radius:14px;background:#44526b}
  input[type=checkbox]:before{content:'';display:block;width:16px;height:16px;border-radius:50%;background:#f1f5ff;transition:transform .14s}
  input:checked{background:#ffd18b}
  input:checked:before{transform:translateX(16px);background:#302016}
  @media(max-width:660px){
    .grid{grid-template-columns:1fr}
    button,.choice button{font-size:12px;padding:9px 4px}
    label{font-size:13px}
    .gold{min-width:88px}
  }
</style>
