<script lang="ts">
  import {seerResult,type Role} from './deck'
  import {t} from './session.svelte'
  let {role,partner}:{role:Role,partner?:Role}=$props()
  let result=$derived(seerResult(role,partner))
</script>

<span class="nature">· <strong class={'nature-value '+result}>{t('Nature')} {t(result)}</strong></span>

<style>
  .nature{color:#c4d2e5;letter-spacing:normal;white-space:nowrap;font-weight:500}
</style>
