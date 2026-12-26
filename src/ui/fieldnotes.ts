// Each plate opens on the first saved step that supports the observation. A tactic
// and a fight can finish the same objective, so the notes never presume a choice.
import type { QuestLog } from '../game/quests';

interface Sketch {
  step: string;
  place: string;
  title: string;
  note: string;
  lesson: string;
  subject: string;
  ink: string;     // silhouette and principal pen strokes
  hatch: string;   // hairlines, construction and shade
  wash: string;    // green-grey watercolour
  ochre: string;   // resin and brass
  mark: string;    // red pencil
}

const sketches: Sketch[] = [
  {
    step: 'mq1_tracks:wolves', place: 'Stillwater · West reeds', title: 'The wolf and the flame',
    note: 'Fire ought to turn a wolf. This pack would walk right through the light. There’s a fork of amber under the coat on either side of the chest.',
    lesson: 'A shot through the fork can stop a lunge. I get one chance before the seam splits.',
    subject: 'A wolf faces a torch. A fork of amber crosses its shoulder.',
    ink: `M53 141L45 69 61 67 60 141M46 83L62 78 60 72 44 76 44 71 61 66
      M51 67C35 58 47 48 40 39Q52 45 50 52C62 39 48 35 55 18Q58 31 66 39Q74 47 58 66
      M271 131Q253 103 227 82L233 84 207 62 213 64 198 52Q204 32 196 12Q186 18 172 38
      L164 37 151 20 151 42Q137 47 128 62L97 71Q97 82 107 85L114 93 143 94 156 103
      L162 122 166 117 176 141M98 80Q105 81 107 69L98 71ZM108 85Q121 88 139 80
      M137 61Q144 66 149 57L137 61ZM180 39L193 23 189 45 183 51M158 70Q177 81 185 100L176 97 187 115`,
    hatch: `M55 91L57 138M48 86L60 83M45 65L62 63M107 73L111 74M113 77L115 76
      M137 56L158 51 151 55M148 67L161 58M140 76L158 70 152 74M166 57L171 46M166 62L176 53
      M126 90L138 86M139 90L145 85M148 92L152 86M157 95L160 86M161 99L164 90M166 103L170 96
      M161 72L169 72 167 69 188 76M200 60L212 77M206 63L221 79M187 112L193 117 187 105
      M228 92L254 125M242 105L245 117M203 129L221 140M211 130L227 138M176 134L188 139
      M19 140L80 138M35 144L66 144M29 135Q25 117 17 114M31 131Q31 111 35 97M74 130L81 114`,
    wash: `M104 69L129 61 149 42 153 23 166 40 176 39 195 15 196 52 236 89 224 82 270 131 245 114 250 130 200 108 164 65 138 76 158 57ZM111 87L142 82 179 106 175 127 164 106 144 97Z`,
    ochre: 'M43 41L51 57Q63 40 54 25Q76 45 58 66L48 67ZM207 114L209 98 193 82 208 91 211 69 215 98 226 105 213 103 208 125ZM139 62L147 59 142 64Z',
    mark: 'M286 44Q259 43 221 85L223 76M221 85L230 82M29 56L19 51M34 35L30 29M74 31L79 22',
  },
  {
    step: 'mq2_tanner:stag', place: 'Hunters’ blind', title: 'One short stride',
    note: 'Willem’s prints go short, long, short. A second trail circles the blind. Two sharp points to each print, cut deep into the mud.',
    lesson: 'A stag will follow a false trail. Leave the rifle quiet for two seconds and crouch by Willem’s scent lure.',
    subject: 'Uneven boot marks meet a much larger pair of cloven hoofprints.',
    ink: `M57 93Q43 95 43 108L46 125 73 120Q73 91 57 93ZM46 131L48 142Q62 146 75 136L74 126Z
      M104 23Q87 26 89 57L116 61Q126 26 104 23ZM89 63L88 74Q101 81 113 78L115 67Z
      M157 12Q143 11 145 43L172 41Q177 11 157 12ZM146 50L146 60Q157 65 171 60L172 47Z
      M215 37Q176 68 193 94Q208 105 217 83Q223 67 215 37ZM222 36Q223 97 246 87Q266 71 222 36Z
      M204 111Q188 106 201 122L206 117ZM248 99Q261 91 258 110L250 106Z`,
    hatch: `M48 100L55 102 63 96M47 107L55 110 66 103M48 115L57 117 68 110M54 134L64 132
      M96 31L102 37 112 34M94 39L101 45 113 42M94 48L100 53 112 50M94 69L108 72
      M148 21L155 24 166 18M148 29L155 32 167 26M149 37L155 39 168 34M152 54L167 53
      M210 47Q190 78 198 88M201 66L205 61M199 75L208 65M199 83L210 70M202 89L212 78
      M227 46Q245 65 243 82M230 59L236 56M232 64L239 61M233 72L243 65M236 77L244 72M242 82L249 75
      M184 91L179 101M182 103L178 111M251 58L263 73M270 75L267 92M278 95Q280 70 296 62M283 93L298 82`,
    wash: 'M45 103L64 92 69 119 46 126ZM91 30L109 25 116 57 90 54ZM146 26L157 11 169 38 146 43ZM213 39Q179 68 193 93Q222 108 213 39ZM225 40Q225 100 248 81Q254 71 225 40Z',
    ochre: 'M44 130L72 126 73 138 50 144ZM91 62L113 66 111 77 88 75ZM146 49L172 46 171 60 145 61Z',
    mark: 'M93 123Q109 112 117 88M90 118L96 127M112 87L121 89M126 75L151 70M127 70L126 81M149 66L152 76M262 123Q285 115 278 100M277 100L273 109M278 100L286 106',
  },
  {
    step: 'mq3_barrow:clear', place: 'Ashcloak camp', title: 'Borrowed orders',
    note: 'They came for the logs with amber in the grain. Up on the ridge they’ve left their field horn where any fool can reach it. Lucky for me.',
    lesson: 'Sound the retreat at the horn and the Ashcloaks will leave the camp.',
    subject: 'A curved brass horn, banded at the throat and mounted on a timber post.',
    ink: `M147 105L142 139M174 109L174 140M93 23C133 83 193 88 258 61L264 71C219 103 140 135 55 79
      M93 23C78 8 20 68 55 79C73 82 101 37 93 23ZM87 28C81 21 38 64 54 71Q73 72 87 28Z
      M89 95Q125 84 118 52L125 57Q131 85 98 100ZM181 108Q196 95 188 76L199 76Q205 91 193 106Z
      M239 68L245 82M245 66L252 78M254 63L260 74M135 85L171 121M145 83L176 113M142 97L168 78`,
    hatch: `M88 26Q81 48 57 68M81 31L80 44M76 33L74 51M71 38L69 57M66 43L64 61M61 49L59 64M55 55L54 64
      M94 36Q114 64 114 62M73 80Q90 86 100 84M80 78L80 84M86 77L85 87M92 76L91 88M98 76L97 85
      M136 71Q161 84 183 81M117 95L123 102M123 91L129 103M131 90L136 104M138 93L142 103
      M198 100Q216 95 233 84M148 135L153 111M156 129L155 142M162 132L170 127M119 142L219 139M139 146L194 144`,
    wash: 'M88 26Q83 49 56 71Q38 62 88 26ZM60 81Q94 85 111 61Q105 91 90 95ZM146 109L162 110 158 138 141 143Z',
    ochre: 'M96 32Q167 111 259 62L264 71Q155 139 66 82Q97 69 96 32Z',
    mark: 'M38 33L23 23M34 43L14 40M54 20L50 10M105 21C121 28 134 38 142 53M109 12Q140 22 155 48',
  },
  {
    step: 'mq4_lookout:seal', place: 'Cinder Lookout', title: 'The fire bell',
    note: 'The top landing still has its bell. The brass caught the light just as Vane raised his rifle.',
    lesson: 'A bullet on the rim just as Vane takes aim spoils his shot.',
    subject: 'The lookout bell swings from a beam. A pencil arrow points to the lip.',
    ink: `M52 12L249 7 247 20 53 25M59 25L61 142 73 142 73 25M72 57L103 23M72 70L118 22
      M160 9L161 27Q180 45 157 45Q141 39 154 24L154 11
      M152 39C105 29 114 79 80 91L75 98Q117 127 205 139L207 130C186 100 213 54 152 39Z
      M82 91Q136 121 207 130M117 55Q155 76 188 76M113 61Q161 81 191 81
      M132 123Q118 141 136 144Q148 144 146 127`,
    hatch: 'M62 20L138 14M191 14L239 11M64 31L67 114M62 125L67 133M121 50Q142 37 156 46M115 67L103 89M119 68L103 96M122 73L109 99M126 75L115 100M130 78L121 103M136 80L127 104M195 126L190 104M149 117L180 124M85 99L103 106M132 135L139 130',
    wash: 'M53 14L249 8 161 16 66 27 74 142 60 137ZM124 46L142 43 105 107 78 96ZM133 125L147 129 137 146 125 140Z',
    ochre: 'M159 41Q190 47 190 78L183 84 188 129 133 117 112 105ZM79 93Q119 119 206 130L203 139Q123 127 76 99Z',
    mark: 'M219 122Q251 112 252 74M221 121L232 123M220 122L225 111M105 123Q88 121 81 113M107 132Q87 130 78 119',
  },
  {
    step: 'mq5_seal:thane', place: 'Brakkenhold · Gate Hall', title: 'The steam sluice',
    note: 'When I put the seal back, a bell answered somewhere under my boots. The sluice has a brass half hoop over the wheel.',
    lesson: 'Catch the handle on the upper stroke. Steam drives the crawlers down the drains.',
    subject: 'A six-spoked wheel under a brass arc, with steam rising from the grate.',
    ink: `M91 73C87 9 191 4 191 73C192 139 89 143 91 73ZM98 74C97 18 183 18 184 73C184 131 97 133 98 74Z
      M83 73C82 -6 202 -5 200 74M86 73C86 -1 197 0 197 73M139 29L139 116M144 30L144 116
      M105 50L178 96M102 55L175 101M102 94L179 50M106 99L181 55
      M128 72C129 54 155 55 154 74C154 91 127 91 128 72ZM160 34Q164 23 172 29Q184 37 173 44Q162 50 160 34Z
      M107 129L41 134 85 147 260 137 217 126 170 128`,
    hatch: 'M121 26L108 37M112 111L119 115M135 72L141 66 148 70 147 78 136 80ZM64 134L89 142M85 134L109 141M105 133L132 141M125 133L155 139M149 133L178 138M171 132L196 138M193 131L212 136M208 130L229 135M226 115C247 91 200 90 228 63M244 108Q252 100 243 84Q234 64 251 55M234 77Q222 69 241 49',
    wash: 'M44 135L219 125 266 137 88 147ZM91 69Q115 147 182 99Q140 160 91 83ZM129 71L140 62 153 74 143 85 129 81Z',
    ochre: 'M81 71C88 -9 196 -8 201 70L189 58C182 5 95 12 90 67ZM159 32L172 27 180 36 171 46 161 44Z',
    mark: 'M57 99Q42 54 86 22M86 22L73 25M85 23L82 35',
  },
  {
    step: 'mq6_forge:hold', place: 'Brakkenhold · Great forge', title: 'True fire',
    note: 'Three valves shut and one pull on the bellows chain. Red fire at last. I had to put my gloves back on.',
    lesson: 'Dorrik takes a quarter off the coin cost of weapon upgrades at the hot forge. Bring the usual materials.',
    subject: 'A smith’s hammer rests on an anvil with fire rising behind the horn.',
    ink: `M44 71L77 71 82 64 223 64 219 87 190 88Q155 112 198 122L206 137 91 138 96 125Q135 114 110 92L80 91Q55 87 44 71Z
      M82 67L82 91M91 80L219 80M96 126L198 123M104 138L107 129 187 128 191 137
      M108 38L163 20 171 43 118 62 111 54ZM132 30L129 23 139 19 143 26M142 54L147 63M153 51L160 64
      M127 96L134 89 142 98 135 106ZM205 60Q182 42 200 21Q198 36 209 38Q227 25 218 11Q252 29 228 55`,
    hatch: 'M114 40L157 26M120 47L127 58M125 45L131 55M131 44L136 53M137 41L143 51M142 38L150 48M150 37L156 46M53 76L76 79M64 82L78 86M90 74L183 70M184 82L158 117M174 87L151 115M163 90L146 111M183 96L160 121M178 110L170 122M76 142L226 140M141 146L199 145',
    wash: 'M48 77L221 80 190 88 172 105 192 121 115 121 126 108 110 91 74 90ZM111 39L162 23 169 42 121 63ZM102 129L197 126 208 138 94 138Z',
    ochre: 'M203 63Q192 54 200 30L208 46Q229 32 221 16Q254 40 218 65ZM85 64L224 63 221 72 81 74Z',
    mark: 'M93 46L80 34M87 54L63 51M103 34L98 16M245 52L260 41M241 62L268 59',
  },
  {
    step: 'mq7_silverbough:moonwell', place: 'Silverbough · Aerie', title: 'Seven quiet voices',
    note: 'The hush chimes hang like strips of hide at Willem’s blind. Seven brass tubes. The long ones hang just off centre.',
    lesson: 'Crouch beside the chimes and let two seconds pass without a shot. One call sends the gloomwings away.',
    subject: 'Seven hanging chimes beside a curved flight feather.',
    ink: `M41 140L45 12 52 12 51 139M175 137L176 11 184 11 184 141M33 18L196 16 196 25 33 27Z
      M62 27L61 82 68 82 67 27M78 28L77 94 84 94 83 27M93 27L92 103 99 103 98 27M108 26L108 109 115 109 114 27
      M124 26L123 111 131 111 130 26M140 26L139 106 146 106 145 26M155 26L155 96 162 96 162 26
      M203 140Q245 85 272 26M220 113Q212 95 225 77L226 89Q226 52 277 18Q282 49 261 73L269 68Q262 87 240 95L251 94Q239 108 220 113Z`,
    hatch: 'M31 141L73 139M156 142L193 141M35 22L99 20M178 40L180 118M63 42L64 74M79 55L80 87M95 46L95 96M110 36L111 104M126 39L127 102M142 59L142 96M158 47L158 87M226 104L245 97M232 94L253 84M239 84L258 76M244 75L262 63M250 64L266 53M255 54L269 42M232 91L235 70M238 81L244 57M246 65L251 47',
    wash: 'M226 110L276 23Q268 70 254 74L268 70Q254 95 226 110ZM39 17L197 17 191 24 57 26 47 134 43 137Z',
    ochre: 'M61 28L68 27 68 85 62 86ZM78 26H83V98H76ZM93 27H98V107H92ZM108 26H113V114H107ZM123 27H130V116H122ZM140 26H145V111H139ZM155 26H161V102H155Z',
    mark: 'M70 105Q91 131 139 125M73 116Q87 135 119 135M144 119L151 115',
  },
  {
    step: 'mq8_seed:seed', place: 'Deep mine · Taproot Engine', title: 'The missing beat',
    note: 'I can still feel that thump in my teeth. Three rings of brass came up on the stroke. Now I can hear the little stones rolling under my boots.',
    lesson: 'Hit the rising piston and the pressure runs back into the Engine. That stalls the drive.',
    subject: 'A brass piston with three bands extends out of a heavy iron cylinder.',
    ink: `M120 36L129 21C130 10 177 11 178 20L189 33M129 20Q153 30 178 20
      M110 35Q151 49 197 34L195 93Q158 109 111 94ZM111 36L120 31M186 31L197 34
      M111 42Q147 56 197 41M111 62Q152 76 197 60L197 67Q152 82 111 69Z
      M111 87Q156 101 195 85M128 99L129 135M178 99L178 134M128 113C53 117 74 146 156 143C239 141 243 120 179 114
      M88 127Q154 151 221 125M211 136L237 144M96 139L90 148`,
    hatch: 'M129 28L127 36M134 29L132 37M140 30L138 37M117 49L116 59M123 50L121 62M129 51L127 64M135 53L133 63M117 73L116 84M123 74L121 87M129 75L127 88M135 77L133 88M136 102L136 134M142 106L142 134M149 113L149 132M176 51L176 61M179 71L179 84M80 97L81 78M85 112L86 71M223 50L223 99M229 63L228 86',
    wash: 'M128 100L165 103 155 137 127 135ZM89 127Q154 148 223 125L217 138 152 146 91 139ZM129 19L179 22 188 35 122 37Z',
    ochre: 'M113 36Q152 49 198 35L196 94Q150 107 110 93Z',
    mark: 'M61 111Q62 68 66 33L54 50M66 33L74 50M263 60L206 65M213 59L206 65 215 69',
  },
  {
    step: 'mq9_king:home', place: 'Heartpine · Crown', title: 'Bone again',
    note: 'First one antler, then the other. When the second knot broke, he knelt in a rain of amber. I’d forgotten how pale bone is.',
    lesson: 'The King walks free. The hollowed packs have gone from the west reeds, the dock and the north shore.',
    subject: 'The living stag faces forward. Amber falls away from both antlers.',
    ink: `M140 85Q116 71 96 43L85 16Q94 27 102 39Q109 43 106 8Q116 17 113 45L126 60Q131 55 128 29Q140 41 135 65L147 79
      M99 46Q64 44 47 16Q51 35 73 47L47 44Q68 56 104 53
      M175 80L193 61Q193 39 205 28L200 56 216 42Q225 30 223 8Q234 27 225 43Q239 40 251 16Q246 41 219 50L184 87
      M210 59Q259 59 282 25Q277 48 255 56L274 54Q248 69 202 66
      M137 85Q158 71 184 86L182 106 172 123 171 136Q161 150 149 136L148 122 138 108Z
      M136 94Q116 104 101 77Q122 73 136 88M184 94Q203 104 224 76Q200 75 184 89
      M140 99L149 104 145 104ZM180 99L172 104 176 104ZM152 126Q160 121 169 126L161 133Z`,
    hatch: 'M113 47L143 82M131 55L133 70M71 45L95 49M186 78L213 48M219 54L249 60M140 91L152 99 155 117M181 90L169 99 165 114M148 134L137 147M173 133L184 146M153 135L167 135M111 82L131 93M211 81L192 93M152 81L154 91M157 80L159 88M167 81L164 93',
    wash: 'M139 85L154 90 149 101 157 124 144 113ZM183 87L164 95 173 102 167 118 181 108ZM113 81L139 92 118 96ZM219 79L186 95 202 96ZM153 126L168 125 160 133ZM112 47L145 80 136 76 87 36ZM185 85L218 48 231 41 204 65Z',
    ochre: 'M88 65Q80 81 89 81Q97 80 88 65ZM64 82Q58 94 65 95Q72 93 64 82ZM236 69Q226 87 236 86Q244 86 236 69ZM251 98Q244 112 251 112Q258 111 251 98ZM111 107Q104 118 111 120Q117 120 111 107Z',
    mark: 'M70 63L68 72M89 96L88 110M113 60L112 68M229 100L228 110M255 73L254 84M209 118L207 127',
  },
];

export function fieldSketches(log: Pick<QuestLog, 'isStepReached'>): Sketch[] {
  return sketches.filter(s => log.isStepReached(s.step));
}

function illustration(s: Sketch): string {
  return `<svg class="pp-drawing" viewBox="0 0 320 156" role="img" aria-label="${s.subject}">
    <g stroke="none"><path fill="#365e50" opacity=".34" d="${s.wash}"/><path fill="#d68821" opacity=".7" d="${s.ochre}"/></g>
    <path stroke-width=".8" opacity=".34" transform="translate(1.2 1)" d="${s.ink}"/>
    <path stroke-width="1.7" d="${s.ink}"/><path stroke-width=".95" d="${s.hatch}"/>
    <path stroke="#a44725" stroke-width="1.8" d="${s.mark}"/></svg>`;
}

export function fieldRow(pages: Sketch[], selected: boolean): string {
  const last = pages.at(-1);
  if (!last) return '';
  return `<button type="button" class="pp-srow2 pp-sketch-row${selected ? ' sel' : ''}" data-act="sketch">
    <div><b>Field sketches</b><small>Latest · ${last.title}</small></div><span class="n">${pages.length}<small>/${sketches.length}</small></span>
  </button>`;
}

export function fieldPage(pages: Sketch[], step: string): string {
  if (!pages.length) return '';
  const current = pages.find(s => s.step === step) ?? pages[pages.length - 1];
  const i = pages.indexOf(current);
  const page = (n: number) => String(n + 1).padStart(2, '0');
  if (step === 'index') {
    return `<div class="pp-plates"><h2>Field sketches</h2>${pages.map((s, n) =>
      `<button type="button" data-act="sketch" data-arg="${s.step}"><small>${page(n)}</small>${s.title}</button>`).join('')}</div>`;
  }
  const turn = (next: boolean) => {
    const other = pages[i + (next ? 1 : -1)];
    return `<button type="button" data-act="sketch" aria-label="${next ? 'Next' : 'Previous'} sketch" ${other ? `data-arg="${other.step}"` : 'disabled'}>${next ? '›' : '‹'}</button>`;
  };
  return `<nav class="pp-leaves" aria-label="Field sketches">${turn(false)}
    <button type="button" data-act="sketch" data-arg="index">Sketch index · ${i + 1} / ${pages.length}</button>${turn(true)}</nav>
    <article class="pp-plates">
      <header><small>${current.place}</small><small>№ ${page(i)}</small></header>
      <h2>${current.title}</h2>${illustration(current)}
      <div><p>${current.note}</p><p>${current.lesson}</p></div>
    </article>`;
}
