<script lang="ts">
  import {isWolf,type Role} from './deck'
  let {role}:{role:Role}=$props()
  const id=$props.id()
  const palettes:Record<Role,string[]>={
    'Alpha Wolf':['#361321','#ac2828','#ffce70'],
    'Serial Killer':['#12152f','#832044','#ff8870'],
    Werewolf:['#421b37','#e35442','#ffb270'],
    'Wolf Mage':['#291545','#693da4','#e1b1ff'],
    Villager:['#193a42','#488879','#ffe098'],
    'Fortune Teller':['#241537','#a53463','#ffd585'],
    Seer:['#2b2054','#8266c0','#dfbcff'],
    Guardian:['#162e51','#4186b5','#b1f6fe'],
    Witch:['#152b40','#217c76','#bcffb5'],
    Hound:['#153535','#438178','#ffdb87'],
    Hunter:['#18352c','#537445','#ffcb79'],
    Enchanter:['#321945','#ac397d','#ffaee9'],
    Missionary:['#3d2b34','#bc792d','#fff2b6'],
    Priest:['#13344b','#398aa4','#fff4ba'],
    Officer:['#142441','#326bb3','#ffdf91'],
    Mayor:['#48243c','#b46938','#ffe48b'],
    Cupid:['#5a1d4d','#e25b7e','#ffd99e'],
    Medium:['#112c4b','#489796','#b6fff6'],
    Jester:['#361c52','#a54662','#ffcd7b']
  }
  let colors=$derived(palettes[role])
</script>

<svg viewBox="0 0 156 224" aria-hidden="true">
  <defs>
    <linearGradient id={id} x2="0" y2="1">
      <stop stop-color={colors[0]}/><stop offset=".76" stop-color={colors[1]}/><stop offset="1" stop-color="#141427"/>
    </linearGradient>
  </defs>
  <rect width="156" height="224" rx="10" fill="#101426"/>
  <path d="M8 165V19L19 8H137L148 19V165Z" fill={'url(#'+id+')'}/>
  <circle cx="78" cy="84" r="48" fill={colors[2]}/>
  <circle cx="78" cy="84" r="53" fill="none" stroke={colors[2]} opacity=".65"/>
  {#each [1,-1] as side}
    <g transform={side===1?'':'translate(156 0) scale(-1 1)'}>
      <path fill={colors[0]} d="M8 112L24 92 39 109 62 78 84 125 83 165H8Z"/>
      <path fill="#101527" d="M8 165V120L16 107H11L21 91 16 93 24 71 31 93 27 91 37 107H32L41 121 50 108H45L54 87 67 126 81 143V165Z"/>
      <path fill="#ffdf9c" d="M31 30l1.6 6L38 38l-5.4 1.5L31 46l-1.6-6.5L24 38l5.4-2zM16 56l1 3 3 1-3 1-1 3-1-3-3-1 3-1zM54 18l1 3 3 1-3 1-1 3-1-3-3-1 3-1z"/>
      <path fill="none" stroke="#ffe0a0" stroke-width="1.2" d="M9 49V20L20 9H47M14 28l14-14H14zM14 156v-16m0 16h19"/>
    </g>
  {/each}

  {#if role==='Hound'}
    <path fill="#172d32" d="M17 165L31 137 56 123H100L126 137 139 165Z"/>
    <path fill="#54a393" d="M22 165L42 136 78 151 114 136 134 165Z"/>
    <path fill="#a34e2c" d="M36 93Q35 47 78 47Q121 47 120 93L105 125 78 147 51 125Z"/>
    <path fill="#fff0c8" d="M78 53L90 98 104 114 95 132 78 143 61 132 52 114 66 98Z"/>
    {#each [1,-1] as side}
      <g transform={side===1?'':'translate(156 0) scale(-1 1)'}>
        <path fill="#492735" d="M54 55Q18 55 21 115Q34 147 46 112L44 86Z"/>
        <path fill="#7c3a29" d="M46 61Q23 63 25 108L36 117Z"/>
        <path fill="#f3b35f" d="M45 84Q57 67 69 82L62 82Z"/>
        <circle cx="58" cy="93" r="8" fill="#251e2c"/>
        <circle cx="60" cy="90" r="2.5" fill="#fff5c2"/>
        <ellipse cx="67" cy="117" rx="16" ry="13" fill="#ffdda0"/>
        <path fill="none" stroke="#432532" stroke-width="2" d="M78 116Q76 131 61 125"/>
        <path fill="#b94332" d="M44 128L78 144V157L45 141Z"/>
      </g>
    {/each}
    <path fill="#251e2c" d="M64 108Q78 102 92 108Q88 120 78 120Q68 120 64 108Z"/>
    <path fill="#958397" d="M68 109Q76 105 82 109L70 112Z"/>
    <circle cx="78" cy="154" r="10" fill="#ffda77" stroke="#67382c" stroke-width="2"/>
    <path fill="#9b502a" d="M78 147L82 154 78 161 74 154Z"/>
  {:else if isWolf(role)}
    {#if role==='Wolf Mage'}
      <path fill="#1b142e" stroke="#df9673" stroke-width="2" d="M12 165L25 134 37 74Q40 42 78 29 118 46 120 74L131 134 144 165Z"/>
      <path fill="#833651" d="M20 161L43 88Q48 46 78 37L55 76 43 140 60 116 47 166Z"/>
    {/if}
    {#each [1,-1] as side}
      <g transform={side===1?'':'translate(156 0) scale(-1 1)'}>
        <path fill="#171324" d="M78 60L60 63 33 39 38 83 23 105 37 102 21 126 43 120 27 146 41 142 28 165H78Z"/>
        <path fill={side===1?'#53405c':'#383049'} d="M78 63L59 70 35 44 46 85 31 98 47 94 32 116 51 107 39 132 65 118 78 141Z"/>
        <path fill={colors[1]} d="M42 58L48 81 56 74Z"/>
        <path fill={role==='Wolf Mage'?'#f4d5aa':'#20182d'} d="M78 88L41 76 49 101 63 113 78 129Z"/>
        <path fill="#140f20" d="M78 98L46 85 61 104 78 108Z"/>
        <path fill="#ff7943" d="M53 91L71 96 65 100 59 99Z"/>
        <path fill="#fff5ac" d="M59 94L69 97 64 98Z"/>
        <path fill={role==='Wolf Mage'?'#ffe7bd':'#d6a093'} d="M78 103L68 113 53 105 62 123 78 135Z"/>
        <path fill="#ffebc6" d="M65 125L68 137 72 129Z"/>
        <path fill={colors[1]} d="M44 134L74 149 78 162Z"/>
      </g>
    {/each}
    <path fill="#140f21" d="M67 117L78 114 89 117 78 127Z"/>
    {#if role==='Wolf Mage'}
      <path d="M51 60L78 68 105 60 78 90Z" fill="#593677" stroke="#fcd58b" stroke-width="2"/>
      <path fill="#f9cdff" d="M78 50L82 67 93 71 82 75 78 87 74 75 63 71 74 67Z"/>
      <circle cx="78" cy="71" r="4" fill="#8f4df7"/>
      <path fill="#fcde8b" d="M61 32A18 18 0 0 0 95 32Q78 51 61 32"/>
    {:else if role==='Alpha Wolf'}
      <path fill="#a24124" stroke="#ffe29a" stroke-width="2" d="M49 44L68 56 78 32 88 56 107 44 98 73 78 81 58 73Z"/>
      <path fill="#ffca54" d="M49 44L66 64 78 32 90 64 107 44 96 69 78 75 60 69Z"/>
      <path fill="#a3102b" stroke="#fff7b7" stroke-width="2" d="M78 55L86 68 78 81 70 68Z"/>
      <path fill="#f27254" d="M108 74L99 94 104 89 87 117 96 96 91 99Z"/>
      <path stroke="#ffc96e" stroke-width="3" fill="none" d="M39 129L78 154 117 129M44 141L78 163 112 141"/>
    {:else}
      <path fill={colors[2]} d="M78 66L83 76 78 84 73 76Z"/>
    {/if}
  {:else}
    <path fill="#151729" d="M15 165L23 138 56 119 54 71 78 50 102 71 102 119 133 138 141 165Z"/>
    <path fill={colors[1]} d="M20 165L29 139 57 124 78 144 101 124 127 139 136 165Z"/>
    <path fill={colors[0]} d="M32 165L56 129 78 145 99 129 124 165Z"/>
    <path fill="#f7b77e" d="M54 81L78 65 102 81 98 111 78 130 58 111Z"/>
    <path fill="#c37059" d="M78 78L102 81 98 111 78 130 78 111 72 108 78 95Z"/>
    <path fill="#382032" d="M57 91L73 95 70 99 61 97ZM99 91L83 95 86 99 95 97ZM71 114H85L78 117Z"/>
    {#if role==='Villager'}
      <path fill="#733938" d="M47 78L56 58 99 66 111 82 102 128 94 132 99 97 87 83 66 89 57 87 60 122 50 133Z"/>
      <path fill="#d39847" d="M17 89L48 71 63 48 91 48 109 69 139 89 78 81Z"/>
      <path fill="#ffe2a0" d="M17 89L48 71 63 48 78 48 64 70 139 89 74 78Z"/>
      <path fill="#604035" d="M47 73L54 64 101 64 109 73Z"/>
      <path fill="none" stroke="#ffe7a4" stroke-width="3" d="M44 164L30 110M45 164L53 125"/>
      <path fill="#ffd67c" d="M32 125L22 117 21 109 29 115 27 99 34 108 33 117 39 110 38 120ZM39 140L27 134 25 126 36 131 41 121 43 130Z"/>
    {:else if role==='Seer'}
      <path fill="#332249" d="M21 165L35 118 39 70 78 38 117 70 121 118 135 165 98 143 99 81 78 72 57 81 58 143Z"/>
      <path fill="#9b79d9" d="M29 157L42 80 78 43 55 82 49 135ZM78 43L113 72 121 131 103 83Z"/>
      <path fill="#151128" d="M52 84L78 90 104 84 99 106 78 110 57 106Z"/>
      <path fill="#e0bcff" d="M59 92L73 96 68 100ZM97 92L83 96 88 100Z"/>
      <path fill="#fff2c5" d="M62 73Q78 54 94 73Q78 88 62 73"/>
      <circle cx="78" cy="72" r="6" fill="#4d315e"/>
      <circle cx="78" cy="149" r="22" fill="#9c81ef" stroke="#ffdc9f" stroke-width="2"/>
      <path fill="#fff" d="M78 130L82 144 94 149 82 152 78 165 74 152 62 149 74 144Z"/>
    {:else if role==='Fortune Teller'}
      <path fill="#341a37" d="M32 160L40 68 78 44 115 68 124 160 96 129 101 85 78 74 55 85 60 129Z"/>
      <path fill="#c44167" d="M35 82Q34 47 67 45L89 39Q119 48 121 83L77 78Z"/>
      <path fill="#792441" d="M36 80Q78 72 102 47L112 57 73 83Z"/>
      <path stroke="#ffd585" fill="none" stroke-width="3" d="M36 81Q78 60 120 81M45 90A7 12 0 1 0 54 98M111 90A7 12 0 1 1 102 98"/>
      <path fill="#ffe9a4" d="M78 58L87 73 78 90 69 73Z"/>
      <path fill="#43daca" d="M78 65L82 73 78 81 74 73Z"/>
      <path fill="#952746" d="M27 161L46 120 78 147 110 120 129 161Z"/>
      {#each [61,95] as x}
        <circle cx={x} cy="143" r="16" fill="#a35a32" stroke="#ffe299" stroke-width="3"/>
        <path transform={'translate('+x+' 143)'} fill="#ffe299" d="M0-12L3-3 11 0 3 3 0 12-3 3-11 0-3-3Z"/>
      {/each}
    {:else if role==='Cupid'}
      <path fill="#f19d4b" d="M52 100L40 78 49 58 62 59 70 43 95 50 116 71 100 102 91 79 61 88Z"/>
      <path fill="#ffefbf" d="M65 150L42 125 14 101 24 126 17 123 32 142 26 141 47 155ZM91 150L114 125 142 101 132 126 139 123 124 142 130 141 109 155Z"/>
      <path fill="#be224e" stroke="#ffe4a0" stroke-width="2" d="M78 158L61 140C52 123 73 120 78 132 83 120 104 123 95 140Z"/>
      <path stroke="#fff2ad" stroke-width="3" d="M48 157L106 117M94 117H106V129"/>
    {:else if role==='Medium'}
      <path fill="#182443" d="M22 158L38 73 78 38 118 73 134 158 103 142 91 82 78 75 65 82 53 142Z"/>
      <path fill="#81fff0" d="M41 112L46 77 78 44 110 77 115 112 98 78 78 60 58 78ZM56 92L73 97 67 101ZM100 92L83 97 89 101Z"/>
      <path fill="#dbffea" d="M72 58A9 9 0 1 0 87 67Q72 72 72 58M14 140Q11 103 27 104 46 106 37 132L48 142 29 135 26 143 21 132ZM142 140Q145 103 129 104 110 106 119 132L108 142 127 135 130 143 135 132Z"/>
      <path stroke="#15213f" stroke-width="4" d="M22 114v6m9-6v6m94-6v6m9-6v6"/>
      <path fill="#b3ffea" d="M78 118L86 139 78 155 70 139Z"/>
    {:else if role==='Guardian'}
      <path fill="#24334c" stroke="#b7eaff" stroke-width="2" d="M42 86Q44 53 78 49 113 53 114 86L108 123 92 134 95 91 78 96 61 91 64 134 47 123Z"/>
      <path fill="#8bb9d2" d="M47 80L60 61 78 51 66 76 102 82 78 88Z"/>
      <path fill="#eac681" d="M78 38L85 69 78 111 71 69Z"/>
      <path fill="#19243e" stroke="#edcf92" stroke-width="3" d="M37 134L78 117 119 134 113 165H43Z"/>
      <path fill="#577fa6" d="M78 122L113 137 109 165H78Z"/>
      <path fill="#fff1b5" d="M78 128L82 140 95 144 82 148 78 163 74 148 61 144 74 140Z"/>
    {:else if role==='Witch'}
      <path fill="#182032" d="M32 145L45 77 66 63 108 75 123 145 100 127 94 89 80 84 58 99 56 132Z"/>
      <path fill="#241a35" stroke="#ffdc98" stroke-width="2" d="M16 88L45 69 67 32 109 24 89 40 104 67 140 82 99 86 80 80 44 94Z"/>
      <path fill="#4d3364" d="M47 71L68 34 98 28 78 41 67 65Z"/>
      <path fill="#40c59b" d="M46 68L102 60 106 69 41 78Z"/>
      <path fill="#ffde93" d="M76 52L86 65 78 78 68 66Z"/>
      {#each [1,-1] as side}
        <g transform={side===1?'':'translate(156 0) scale(-1 1)'}>
          <path fill="#203144" stroke="#ffdf9d" stroke-width="2" d="M32 116H45V128A15 15 0 1 1 32 128Z"/>
          <path fill={side===1?'#59ffbc':'#de79ff'} d="M26 140Q32 135 39 139T51 138A12.5 12.5 0 1 1 26 140"/>
          <path stroke="#fff7c7" stroke-width="3" d="M30 117H47M30 141L32 146"/>
          <circle fill="#fff8d1" cx="39" cy="109" r="3"/>
        </g>
      {/each}
    {:else if role==='Serial Killer'}
      <path fill="#151326" stroke="#f26754" stroke-width="2" d="M22 150L36 77 55 49 78 37 104 51 121 82 137 152 97 143 78 158 53 136Z"/>
      <path fill="#462040" d="M33 123L46 75 78 42 59 74ZM78 42L105 66 118 113 101 80Z"/>
      <path fill="#ffdeb1" d="M51 84L78 66 105 84 98 115 78 135 57 115Z"/>
      <path fill="#bd7366" d="M78 66L105 84 98 115 78 135 85 107Z"/>
      <path fill="#180f27" d="M54 89L74 95 68 102 59 99ZM102 89L82 95 88 102 97 99ZM78 100L82 108H74Z"/>
      <path stroke="#4d1931" stroke-width="3" d="M72 113V119M78 113V123M84 113V119"/>
      <path fill="#e2e8ff" stroke="#4b2741" stroke-width="2" d="M37 137L22 78Q44 98 48 133Z"/>
      <path fill="#a61737" d="M24 84L38 108 34 105 34 116Z"/>
      <path stroke="#ebad5d" stroke-width="5" d="M29 140L55 131M42 134L47 155"/>
    {:else if role==='Priest'}
      <circle cx="78" cy="77" r="38" fill="#f5bd67" stroke="#fff9da" stroke-width="4"/>
      <path fill="#f7b77e" d="M54 81L78 65 102 81 98 111 78 130 58 111Z"/>
      <path fill="#c37059" d="M78 78L102 81 98 111 78 130 78 111 72 108 78 95Z"/>
      <path fill="#382032" d="M57 91L73 95 70 99 61 97ZM99 91L83 95 86 99 95 97ZM71 110H85L78 113Z"/>
      <path fill="#563645" d="M49 93L46 73 60 55 86 52 103 61 111 86 98 99 95 82 72 77 60 86 56 101Z"/>
      <path fill="#895341" d="M50 79L64 57 92 58 73 66 89 72 67 73Z"/>
      <path fill="#f7f0da" d="M25 151L55 119 78 136 101 119 131 151 78 165Z"/>
      <path fill="#147083" stroke="#fcd176" stroke-width="3" d="M43 129L54 120 73 158 55 157ZM113 129L102 120 83 158 101 157Z"/>
      <path fill="#12213c" stroke="#ffe9ad" stroke-width="2" d="M70 113H86V125A18 18 0 1 1 70 125Z"/>
      <path fill="#71ebff" d="M63 138Q70 133 78 137T93 136A15 15 0 1 1 63 138"/>
      <path stroke="#fff9dc" stroke-width="4" d="M68 115H88M78 130V150M71 137H85"/>
      <path fill="#fffae1" d="M38 87L41 98 50 101 41 104 38 115 35 104 26 101 35 98ZM114 100L117 107 124 110 117 112 114 119 112 112 105 110 112 107Z"/>
    {:else if role==='Officer'}
      <path fill="#1d2d54" stroke="#e7b667" stroke-width="2" d="M40 71L32 57 78 37 124 57 116 71 102 83H54Z"/>
      <path fill="#4779ac" d="M36 58L78 41 120 58 78 51Z"/>
      <path fill="#0a122a" d="M41 70Q78 60 115 70L106 83 78 91 50 83Z"/>
      <path fill="none" stroke="#ffd282" stroke-width="3" d="M41 70Q78 60 115 70"/>
      <path fill="#ffcd70" stroke="#fff1bd" d="M65 56L78 50 91 56 89 69 78 78 67 69Z"/>
      <path fill="#694125" d="M78 54L81 60 87 61 82 65 83 71 78 68 73 71 74 65 69 61 75 60Z"/>
      <path fill="#e2eafa" d="M56 120L78 132 100 120 90 155H66Z"/>
      <path fill="#132242" d="M67 132L78 130 89 132 82 140 87 159H69L74 140Z"/>
      <path fill="#37639a" d="M52 115L71 157 38 134 47 130 38 125ZM104 115L85 157 118 134 109 130 118 125Z"/>
      <path fill="#ffcf68" d="M109 129L112 136 120 137 114 143 115 150 109 146 102 150 104 143 98 137 106 136Z"/>
    {:else if role==='Hunter'}
      <path fill="#422836" d="M48 83L58 65H99L109 102 97 92 98 118 78 140 56 121 55 103 78 122 96 107 93 84 61 92 49 111Z"/>
      <path fill="#244532" stroke="#eed394" stroke-width="2" d="M19 94L47 74 58 48 97 42 111 68 136 77Z"/>
      <path fill="#88a755" d="M49 73L60 50 83 47 67 71Z"/>
      <path fill="#b85431" d="M46 73L110 65 113 73 35 82Z"/>
      <path fill="#ffcd7b" d="M91 72Q97 41 127 32L120 50 109 53 115 55Z"/>
      <path fill="#683525" stroke="#ffce85" stroke-width="2" d="M25 157L54 123 66 125 108 85 115 93 75 134 70 143 58 140 45 160Z"/>
      <path fill="#293443" stroke="#ffc37a" stroke-width="2" d="M68 121L130 59 137 66 75 128Z"/>
    {:else if role==='Enchanter'}
      <path fill="#311637" d="M23 158L44 70 78 46 112 70 133 158 101 132 94 83 78 92 62 83 55 132Z"/>
      <path fill="#843268" stroke="#ffd991" stroke-width="2" d="M43 57L68 71 78 39 88 71 113 57 101 84 78 93 55 84Z"/>
      <path fill="#ffe1ff" d="M78 59L85 76 78 87 71 76Z"/>
      <path fill="#552050" d="M56 103L78 111 100 103 96 124 78 141 60 124Z"/>
      <circle cx="78" cy="128" r="23" fill="none" stroke="#ffbbf2" stroke-width="2"/>
      <path fill="#fff2ba" d="M78 109L83 123 97 128 83 133 78 148 73 133 59 128 73 123ZM35 96l4 10 10 4-10 4-4 10-4-10-10-4 10-4ZM119 86l3 8 8 3-8 3-3 8-3-8-8-3 8-3Z"/>
    {:else if role==='Missionary'}
      <circle cx="78" cy="74" r="39" fill="#e99d41" stroke="#fffbd2" stroke-width="5"/>
      <path fill="#fff0c8" stroke="#663740" stroke-width="2" d="M29 156L45 72 78 40 111 72 127 156 93 130 102 86 78 66 54 86 63 130Z"/>
      <path fill="#e59962" d="M54 86L78 66 102 86 96 110 78 128 60 110Z"/>
      <path fill="#432638" d="M58 92L73 96 68 100 62 98ZM98 92L83 96 88 100 94 98ZM72 111H84L78 115Z"/>
      <path fill="#772d30" stroke="#ffe19c" stroke-width="3" d="M37 114L78 126 119 114 113 149 78 160 43 149ZM78 126V158"/>
      <path stroke="#ffdc82" stroke-width="4" d="M97 125V147M88 135L106 130"/>
    {:else if role==='Mayor'}
      <path fill="#612e32" d="M48 83L55 69 102 69 111 96 100 90 99 118 89 133 78 140 61 128 55 108 73 116 78 124 84 116 96 110 96 87 71 80 56 94Z"/>
      <path fill="#522539" d="M78 107Q62 101 54 117L78 112 102 117Q93 101 78 107"/>
      <path fill="#ffd67a" d="M51 79L40 45 63 60 78 34 93 60 116 45 105 79Z"/>
      <path fill="#ba643a" d="M51 66H106L104 74H52Z"/>
      <path fill="#ac2a39" d="M78 54L86 65 78 77 70 65Z"/>
      <path fill="#ffe8a9" d="M40 128L72 144 68 164 31 137ZM116 128L84 144 88 164 125 137Z"/>
    {:else if role==='Jester'}
      <path fill="#391d45" d="M41 93L45 62 78 48 112 62 115 93 95 85 62 85Z"/>
      <path fill="#cc4362" stroke="#ffda88" stroke-width="2" d="M49 85Q42 48 23 74Q32 25 75 59Q96 18 130 62Q108 50 104 83Z"/>
      <path fill="#58358a" stroke="#ffda88" stroke-width="2" d="M61 78Q55 38 97 31Q78 49 90 80Z"/>
      <path fill="#fff1cf" d="M48 82L78 88 108 82 100 115 78 133 56 115Z"/>
      <path fill="#351a40" d="M55 92L73 97 65 103ZM101 92L83 97 91 103ZM66 120Q78 107 90 120Q78 115 66 120"/>
      <path fill="#4786bc" d="M64 103L68 111 64 114 60 111Z"/>
      <path fill="#ffce75" d="M40 120L61 132 78 152 95 132 116 120 105 148 92 141 78 158 64 141 51 148Z"/>
      {#each [[23,74],[130,62],[97,31]] as bell}
        <circle cx={bell[0]} cy={bell[1]} r="5" fill="#ffe29b"/>
      {/each}
    {/if}
  {/if}
  <path fill="#101426" d="M8 151L78 164 148 151V217H8Z"/>
  <g stroke="#e7bb79" fill="none">
    <rect x="3" y="3" width="150" height="218" rx="8" stroke-width="2"/>
    <path d="M8 19L19 8H137L148 19V205L137 216H19L8 205ZM8 151L78 164 148 151M40 205H68M88 205H116"/>
    <path fill="#f6cf89" d="M78 155L85 164 78 173 71 164ZM78 201L82 205 78 209 74 205Z"/>
  </g>
  <path fill="#ffe6a4" d="M78 11L81 19 89 22 81 25 78 33 75 25 67 22 75 19Z"/>
</svg>

<style>
  svg{display:block;width:100%;margin:0;height:auto}
</style>
