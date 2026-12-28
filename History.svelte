<script lang="ts">
  import {t,ui} from './session.svelte'
  import Notice from './Notice.svelte'
  import {statusIconUrl} from './statusIcons'
</script>

<section class="history">
  <h2>{t('Event history')}</h2>
  <ol>
    {#each ui.history as row}
      <li>
        <span class={{period:true,night:row.night}}>{t(row.night?'Night {name}':'Day {name}',String(row.day))}</span>
        {#if row.kinds && row.kinds.length>1}
          <span class="icons">
            {#each row.kinds as kind}<img src={statusIconUrl(kind)} alt=""/>{/each}
          </span>
        {:else if row.kind}
          <img src={statusIconUrl(row.kind)} alt=""/>
        {:else}
          <span class="mark" aria-hidden="true">◆</span>
        {/if}
        <div>
          {#if row.private}<small>{t('Only you')}</small>{/if}
          {#if row.secret}<Notice line={row.secret}/>
          {:else}<Notice message={row.text} name={row.name} causes={row.causes}/>{/if}
          {#if row.role}<strong> · {t(row.role)}</strong>{/if}
        </div>
      </li>
    {:else}
      <li class="empty">{t('No events yet.')}</li>
    {/each}
  </ol>
</section>

<style>
  :global(dialog:has(.history)){width:min(620px,94vw);padding:0;overflow:hidden;background:linear-gradient(150deg,#20324a,#101a2c);border-color:#82725a}
  :global(dialog:has(.history) #close){position:absolute;right:14px;top:12px}
  h2{font-size:21px;color:#ffda9d;margin:0;padding:14px 60px 14px 20px}
  ol{list-style:none;margin:0;padding:0 12px 12px;max-height:calc(84dvh - 64px);overflow:auto;overscroll-behavior:contain}
  li{display:grid;grid-template-columns:68px 36px 1fr;align-items:center;gap:12px;padding:11px 8px;border-top:1px solid #ffffff1c;font-size:14px;overflow-wrap:anywhere}
  img{width:100%}
  .icons{display:grid;justify-items:center;gap:2px}
  .icons img{width:24px}
  .period,.mark,.empty{text-align:center}
  .period{font-size:12px;font-weight:650;border-radius:8px;padding:4px 0;background:#543f2d;color:#ffe1ab}
  .night{color:#c2dcff;background:#253f67}
  .mark{color:#ffda9d}
  strong{color:#b9cee9;font-weight:500}
  small{display:block;color:#95ebdc;font-size:11px;font-weight:bold}
  .empty{display:block;color:#c8d5e8;padding:30px 0}
  @media(max-width:480px){li{grid-template-columns:56px 30px 1fr;gap:7px;padding:10px 0;font-size:13px}}
</style>
