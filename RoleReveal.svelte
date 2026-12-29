<script lang="ts">
  import {finished} from './match'
  import {team,type Role} from './deck'
  import {cardText,t,ui,closePanel,confirmReady} from './session.svelte'
  import RoleNature from './RoleNature.svelte'
  import RoleArt from './RoleArt.svelte'
  import RoleNotes from './RoleNotes.svelte'
  import Logo from './Logo.svelte'

  let {role,otherRole,partnerName}:{role:Role,otherRole?:Role,partnerName?:string}=$props()
  let s=$derived(ui.view)
  let waiting=$derived(s.waitingForReady??[])
  let dealing=$derived(s.phase==='Reveal')
  let ready=$derived(!waiting.includes(s.id))
  let name=$derived(t(role))
  let card=$derived(cardText(role,s.inLoversTeam))
  let side=$derived(team(role,otherRole))
</script>

<section class={{reveal:true,dealing,review:!dealing,wolf:side==='Wolf team',solo:side==='Independent'||side==='Lovers team'}}>
  {#if !dealing}<div class="heading">{partnerName?t('loverLabel')+' · '+partnerName:t('yourRole')}</div>{/if}
  <div class="layout">
    <div class="stage" aria-hidden="true">
      <div class="flip">
        <div class="back">
          <div class="seal"><Logo/></div>
        </div>
        <div class="front">
          <RoleArt {role}/>
          <span class={{long:name.length>10}}>{name}</span>
        </div>
      </div>
    </div>
    <div class="copy">
      {#if dealing}<div class="eyebrow">{t('yourRole')}</div>{/if}
      <h2>{name}</h2>
      <div class="team">{t(side)} <RoleNature {role} partner={otherRole}/></div>
      <p>{finished(s.phase)?card.summary:card.detail}</p>
      {#if !partnerName}<div class="notes"><RoleNotes/></div>{/if}
      {#if dealing}
        <button id="ready" class="gold" disabled={ready} onclick={confirmReady}>
          {ready?'✓ '+t('waitingForPlayers'):t('Ready')}
        </button>
        {#if s.humans.length>1}
          <div class="status" role="status">
            {t('readyPlayers')} · {s.humans.length-waiting.length} / {s.humans.length}
            {#if ready}<div>{waiting.map(id=>s.names[id]).join(' · ')}</div>{/if}
          </div>
        {/if}
      {:else}
        <button id="return-game" class="gold" onclick={closePanel}>{t('backToGame')}</button>
      {/if}
    </div>
  </div>
</section>

<style>
  :global(dialog:has(.reveal.dealing)){
    width:100%;max-width:none;height:100dvh;max-height:none;margin:0;padding:0;border:0;border-radius:0;
    background:linear-gradient(110deg,#0b1326df,#090f20f2);color:#fff2d5;overscroll-behavior:contain
  }
  :global(dialog:has(.reveal.dealing)::backdrop){background:#04091770;backdrop-filter:blur(7px)}
  .reveal{--tint:#99e6d4;--glow:#419a97;display:grid;min-height:100%;align-items:center;overflow:clip;
    background:radial-gradient(ellipse at 30% 50%,#2e426765,transparent 65%);padding:clamp(20px,5vmin,64px)}
  .wolf{--tint:#ffb69f;--glow:#cb4940}
  .solo{--tint:#e1bcff;--glow:#9351c9}
  .layout{display:grid;grid-template-columns:auto minmax(0,430px);gap:clamp(26px,7vw,106px);align-items:center;
    width:min(100%,920px);margin:auto;justify-content:center}
  .stage{width:min(32vw,49dvh,320px);perspective:1100px;position:relative}
  .stage:before{content:'';position:absolute;inset:-24%;background:radial-gradient(ellipse,var(--glow),transparent 68%);opacity:.45}
  .flip{position:relative;transform-style:preserve-3d;aspect-ratio:156/224}
  .back,.front{position:absolute;inset:0;backface-visibility:hidden;overflow:hidden;border-radius:6.4% / 4.5%;
    box-shadow:0 3px 0 #725333,0 18px 45px #020511a8}
  .back{transform:rotateY(180deg);display:grid;place-items:center;border:2px solid #f0c984;
    background:repeating-linear-gradient(45deg,#eac78910 0 1px,transparent 1px 14px),
      repeating-linear-gradient(-45deg,#eac78910 0 1px,transparent 1px 14px),radial-gradient(#314563,#10192e)}
  .back:before,.back:after{content:'';position:absolute;border:1px solid #edc780;inset:4% 6%;border-radius:4%}
  .back:after{inset:6% 9%;border-color:#edc78070}
  .seal{width:54%;aspect-ratio:1;border:1px solid #ffe2a6;display:grid;place-items:center;transform:rotate(45deg);
    background:#14223d;box-shadow:0 0 0 5px #17263b,0 0 0 6px #e3b7769c}
  .seal :global(svg){width:76%;margin:0;color:#ffe0a6;transform:rotate(-45deg)}
  .front{container-type:inline-size;background:#101426}
  .front span{position:absolute;inset:75% 6% 8%;display:grid;place-items:center;text-align:center;text-wrap:balance;
    font:bold 12cqw/1 Georgia,"Times New Roman",serif}
  .front span.long{font-size:10cqw}
  .eyebrow{display:flex;align-items:center;gap:14px;font-size:13px;font-weight:700;text-transform:uppercase;
    letter-spacing:.18em;color:#ebc790}
  .eyebrow:after{content:'';width:80px;height:1px;background:linear-gradient(90deg,#ebc790,transparent)}
  h2{margin:10px 0;font-size:clamp(36px,5vw,68px);line-height:1.08;text-wrap:balance}
  .team{color:var(--tint);font-size:16px;font-weight:650}
  .team:before{content:'◆';font-size:.7em;margin-right:8px;vertical-align:middle}
  p{font-size:clamp(16px,1.5vw,20px);line-height:1.6;color:#ecedf3;margin:18px 0 0}
  .notes{display:grid;gap:6px;font-size:15px;overflow-wrap:anywhere}
  .notes:not(:empty){margin-top:14px}
  button{margin-top:28px;min-width:min(100%,200px);padding:13px 24px;font-size:16px}
  .status{margin-top:12px;font-size:14px;color:#c4d2e5;overflow-wrap:anywhere}
  @media(max-width:650px) and (orientation:portrait){
    .layout{grid-template-columns:1fr;justify-items:center;gap:24px;text-align:center}
    .stage{width:min(49vw,25dvh,240px)}
    .eyebrow{justify-content:center;font-size:11px}
    .eyebrow:after{display:none}
    h2{font-size:clamp(30px,8vw,44px);margin:4px 0}
    p{margin-top:12px;font-size:15px}
    button{margin-top:20px}
  }
  @media(max-height:520px) and (orientation:landscape){
    .layout{gap:5vw}
    .eyebrow{font-size:11px}
    h2{font-size:30px;margin:3px 0}
    .team,p,.notes{font-size:14px}
    p{margin-top:8px;line-height:1.4}
    button{margin-top:12px;padding:9px 16px;font-size:14px}
  }
  :global(dialog:has(.reveal.review)){
    width:min(680px,92vw);max-height:88dvh;padding:0;overflow:hidden;border-color:#b19164;
    background:radial-gradient(ellipse at top,#25314b,#101729 75%);box-shadow:0 20px 65px #000a
  }
  :global(dialog:has(.reveal.review) #close){position:absolute;right:12px;top:10px;z-index:1}
  .review{display:flex;flex-direction:column;align-items:stretch;min-height:0;max-height:calc(88dvh - 2px);padding:0}
  .heading{padding:12px 56px;text-align:center;font:24px/32px Georgia,serif;color:#ffe1ab;border-bottom:1px solid #ffedcd22}
  .review .layout{padding:clamp(16px,4vmin,30px);gap:clamp(18px,4vw,36px);overflow:auto;overscroll-behavior:contain}
  .review .stage{width:min(26vw,34dvh,175px)}
  .review .stage:before{inset:-6%}
  .review h2{font-size:clamp(25px,4vw,36px);margin:0 0 6px}
  .review p,.review .notes:not(:empty){font-size:15px;line-height:1.5;margin-top:12px}
  .review button{font-size:14px;min-width:130px;padding:10px 16px;margin-top:18px}
  @media(max-width:650px) and (orientation:portrait){
    .review .stage{width:min(36vw,19dvh)}
    .review .layout{gap:16px}
  }
  @media(prefers-reduced-motion:no-preference){
    .dealing .flip{animation:turn 1.25s cubic-bezier(.22,.74,.23,1) both}
    .dealing .copy{animation:appear .38s .76s both}
    .dealing .front:after{content:'';position:absolute;inset:0;background:linear-gradient(115deg,transparent 30%,#fff6,transparent 70%);
      animation:shine .68s .76s both}
    @keyframes turn{
      0%{transform:translateY(9%) rotateZ(-6deg) rotateY(180deg) scale(.82)}
      32%{transform:rotateY(180deg) scale(.95)}
      72%{transform:rotateY(-7deg) scale(1.04)}
      100%{transform:rotateY(0)}
    }
    @keyframes appear{from{visibility:hidden;opacity:0;transform:translateY(10px)}to{visibility:visible;opacity:1;transform:none}}
    @keyframes shine{from{transform:translateX(-105%)}to{transform:translateX(105%)}}
  }
</style>
