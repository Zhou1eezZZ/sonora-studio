import { lanes, systems } from './score.js'

const options = (items) =>
  items.map(([val, name]) => `<grow-option value="${val}">${name}</grow-option>`).join('')
const icon = (name, size = 18) => `<grow-icon name="${name}" size="${size}"></grow-icon>`
const tool = (id, name, label) =>
  `<grow-button id="o-${id}" variant="ghost" size="sm" aria-label="${label}" title="${label}" shape="square">${icon(name, 16)}</grow-button>`
const pad = (n) => String(n).padStart(2, '0')
export const container = `<style>
grow-dialog#dialog[data-orbit]::part(panel){inline-size:min(1000px,calc(100vw - 24px));border-radius:24px}
#dialog[data-orbit] .sheet{margin-top:1px;gap:9px}
#dialog[data-orbit]::part(body){scrollbar-width:thin}
#dialog[data-orbit] .sheet:has([data-form-error]:not([hidden])) [data-form-error]{order:-1}
#dialog[data-orbit] [slot=footer]{margin-top:14px}
@media(max-width:820px){
 grow-dialog#dialog[data-orbit]::part(panel){inline-size:min(510px,calc(100vw - 18px));padding:17px}
}
@media(max-width:480px){
 grow-dialog#dialog[data-orbit]::part(panel){max-inline-size:calc(100vw - 18px);padding:16px 13px}
 #dialog[data-orbit] [slot=footer]{margin-top:12px}
}
</style><div id="orbit-host"></div>`

const style = `
:host{display:block;color:var(--grow-fg);font:500 13px/1.44 var(--grow-font);font-variant-numeric:tabular-nums;user-select:none}
*,*::after,*::before{box-sizing:border-box}
.o-layout{display:grid;grid-template-columns:minmax(0,1.19fr) minmax(352px,1fr);gap:24px;align-items:stretch}
section{min-width:0}
h3,p{margin:0}
h3{font-size:14px;line-height:1.5;font-weight:660}
p,.quiet{font-size:12px;color:var(--grow-muted)}
.control-panel,.visual{display:flex;flex-direction:column;gap:13px;min-width:0}
.visual{gap:10px}
.control-panel{justify-content:space-between;padding-block:2px}
.bar,.line{display:flex;align-items:center;gap:9px;min-width:0}
.bar{justify-content:space-between}
.line{gap:5px}
.orbit-sky{border-radius:19px;background:#0a0d1d;position:relative;overflow:hidden;min-height:320px;flex:1}
#o-map{position:absolute;inset:0;display:block;width:100%;height:100%;touch-action:none}
.o-legend{position:absolute;inset:16px 17px auto;align-items:start;pointer-events:none}
.o-legend>div{display:flex;flex-direction:column;line-height:1.15;gap:6px}
.o-legend b{color:#fafaff;font-size:18px;letter-spacing:-.023em;font-weight:650}
.o-legend small,.o-legend span{font-size:11px;color:#c2c6dc;letter-spacing:.045em}
.o-readout{position:absolute;inset:auto 16px 14px;pointer-events:none;display:flex;gap:7px;align-items:center;color:#d5d9ef;font-size:11px}
.o-readout i,.pip{background:var(--ink);width:7px;height:7px;border-radius:50%;display:inline-block;flex:none}
.o-readout i{box-shadow:0 0 11px var(--ink)}
grow-button{--height:36px;--pad:11px;--gap:6px;font-size:12px}
grow-button[size=sm]{--height:34px;--pad:8px;--gap:5px}
grow-button[variant=ghost]::part(base){color:var(--grow-muted)}
grow-button[aria-pressed=true]::part(base){background:var(--chip);color:var(--grow-focus)}
grow-button[shape=square]{--pad:0;min-width:34px}
grow-button::part(base){font-weight:600}
grow-segmented{display:flex;width:100%;font-size:13px}
grow-option::part(base){min-height:32px;padding:5px 9px}
grow-switch{font-size:12px}
grow-slider{display:block;min-width:0;flex:1;font-variant-numeric:tabular-nums}
grow-slider::part(label){font-size:12px}
grow-slider::part(track){height:5px}
#o-chords{display:grid;gap:4px;grid-template-columns:repeat(8,minmax(0,1fr));min-width:0}
#o-chords grow-button{--pad:0;--height:32px;min-width:0;font-size:11px}
#o-chords grow-button::part(base){border:1px solid transparent;color:var(--grow-muted);padding:0;background:var(--grow-soft)}
#o-chords grow-button[aria-current]::part(base){border-color:var(--grow-accent);color:var(--grow-focus);background:var(--chip)}
#o-chords grow-button::part(content){overflow:hidden;min-width:0}
.o-playline{gap:10px}
#o-listen{--height:45px;--pad:0;--grow-button-radius:100px}
#o-stop{--height:38px}
#o-bpm{margin-inline-start:5px}
.tools{gap:2px}
.o-key{background:var(--grow-soft);padding:1px;border-radius:11px;gap:0;flex-shrink:0}
#o-key{min-width:68px;text-align:center;font-size:12px}
.o-preset{display:grid;gap:7px}
.o-edit{display:grid;gap:9px;border-top:1px solid var(--grow-line);padding-top:13px}
#o-lanes{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}
#o-lanes grow-button{display:block;--pad:0;min-width:0;--height:57px}
#o-lanes grow-button::part(base){width:100%;border:1px solid var(--grow-line);padding:3px 0;border-radius:12px;background:var(--subtle);color:var(--grow-fg)}
#o-lanes grow-button::part(content){display:flex;flex-direction:column;gap:3px;align-items:center}
#o-lanes grow-button[aria-pressed=true]::part(base){border-color:var(--tone);background:color-mix(in srgb,var(--ink) 19%,var(--grow-surface))}
#o-lanes grow-button grow-icon{color:var(--tone)}
#o-lanes [data-muted]::part(content){opacity:.56}
#o-lanes [data-muted] span{text-decoration:line-through}
#o-lanes [data-solo]::part(base){box-shadow:inset 0 -3px 0 var(--tone)}
.o-lanebar{gap:5px}
.o-lanebar b{color:var(--grow-fg);font-size:13px}
.o-lanebar grow-button::part(base){border:1px solid var(--grow-line)}
.o-lanebar grow-button[aria-pressed=true]::part(base){border-color:var(--grow-accent)}
.o-pads{display:grid;gap:5px;grid-template-columns:repeat(8,minmax(0,1fr))}
.o-pads grow-button{--pad:0;--height:35px;min-width:0;font-size:11px}
.o-pads grow-button::part(base){background:var(--step);border:0;color:var(--grow-day,#565970) var(--grow-night,#c6cade);border-radius:9px;width:100%;padding:0}
.o-pads grow-button:is(:nth-child(8n+1),:nth-child(8n+2),:nth-child(8n+3),:nth-child(8n+4))::part(base){background:var(--step2)}
.o-pads grow-button[aria-pressed=true]::part(base),.o-pads grow-button[aria-pressed=true]:nth-child(n)::part(base){background:var(--tone);color:var(--grow-day,#fff) var(--grow-night,#0d1426)}
.o-pads grow-button[aria-current]::part(base){box-shadow:inset 0 -3px 0 var(--grow-fg)}
.o-pads grow-button[aria-current][aria-pressed=true]::part(base){box-shadow:inset 0 -3px 0 var(--ink)}
#o-cycles{flex:1;min-width:0}
#o-cycles grow-option::part(base){min-height:30px}
.o-rhythm{gap:16px}
.o-rhythm .line{gap:2px;background:var(--grow-soft);border-radius:10px;padding:2px}
.o-hint{margin-top:12px;line-height:1.58}
.o-hint strong{color:var(--grow-fg);font-weight:600}
#o-total{white-space:nowrap;color:var(--grow-muted);font-size:12px}
@media (hover:hover){
 #o-lanes grow-button::part(base):hover{border-color:var(--tone)}
 .o-pads grow-button::part(base):hover{box-shadow:inset 0 0 0 1px var(--tone)}
}
@media(max-width:900px) and (min-width:821px){
 #o-chords{grid-template-columns:repeat(4,minmax(0,1fr))}
 .o-layout{gap:17px}
 .o-legend b{font-size:16px}
}
@media(max-width:820px){
 .o-layout{display:flex;flex-direction:column;gap:14px}
 .visual{gap:9px}
 .orbit-sky{min-height:0;flex:none;aspect-ratio:1.22;max-height:385px}
 .control-panel{gap:12px}
 .o-legend{inset:12px 13px auto}
 .o-legend b{font-size:15px}
 .o-legend small,.o-legend span,.o-readout{font-size:10px}
 .o-readout{inset:auto 13px 10px}
 #o-chords{grid-template-columns:repeat(4,minmax(0,1fr))}
 #o-chords grow-button{--height:29px}
 #o-variation,#o-fresh{--pad:8px}
}
@media(max-width:389px){
 .orbit-sky{aspect-ratio:1.04}
 .o-legend small,#o-period{display:none}
 .o-legend b{font-size:14px}
 .o-readout{inset:auto 11px 8px}
 .o-key grow-button,.tools grow-button{min-width:29px;--height:32px}
 #o-key{min-width:55px}
 #o-fresh grow-icon,.o-lanebar grow-button grow-icon{display:none}
 #o-lanes{gap:4px}
 #o-lanes grow-button{--height:51px}
 grow-option::part(base){padding:5px}
 grow-switch{font-size:11px}
 .bar{gap:5px}
 .o-lanebar b{font-size:12px}
 .line{gap:3px}
 .o-pads{gap:4px}
}
@media(forced-colors:active){
 grow-button[aria-pressed=true]::part(base){outline:2px solid Highlight;outline-offset:-3px}
}
`

export function render() {
  return `<style>${style}</style>
 <div class="o-layout">
   <section class="visual" aria-label="星轨演奏">
     <div class="orbit-sky">
       <canvas id="o-map" aria-hidden="true"></canvas>
       <div class="bar o-legend"><div><b id="o-now"></b><small id="o-form"></small></div><span id="o-time"></span></div>
       <div class="o-readout"><i></i><span id="o-current"></span><span id="o-period"></span></div>
     </div>
     <div id="o-chords" role="group" aria-label="跳转和弦"></div>
     <div class="bar o-playline">
       <grow-button id="o-listen" shape="circle" aria-label="播放星轨">${icon('play', 21)}</grow-button>
       <grow-button id="o-stop" shape="circle" variant="secondary" aria-label="停止并回到开头" title="停止并回到开头">${icon('stop', 17)}</grow-button>
       <grow-slider id="o-bpm" label="速度 (BPM)" min="60" max="180" step="1"></grow-slider>
     </div>
   </section>
   <section class="control-panel" aria-label="星轨参数">
      <div class="o-preset">
        <div class="bar">
          <h3>星系</h3>
          <div class="line tools">
            ${tool('undo', 'undo', '撤销星轨编辑')}
            ${tool('redo', 'redo', '重做星轨编辑')}
            ${tool('restore', 'replay', '恢复当前星系的初始设置')}
            <grow-button id="o-fresh" variant="secondary" size="sm">${icon('dice', 16)}变奏</grow-button>
          </div>
        </div>
        <grow-segmented id="o-presets" label="星系">${options(systems.map(({ name }, i) => [i, name]))}</grow-segmented>
      </div>
      <div class="bar">
        <div class="line o-key">${tool('lower', 'minus', '降低一个半音')}<b id="o-key"></b>${tool('raise', 'plus', '升高一个半音')}</div>
        <grow-switch id="o-long">展开为 16 小节</grow-switch>
      </div>
      <div class="o-edit">
         <div class="bar"><h3>轨道</h3><span id="o-total"></span></div>
         <div id="o-lanes" role="group" aria-label="编辑轨道">
           ${lanes.map((l, i) => `<grow-button data-lane="${i}" variant="ghost" style="--ink:${l.ink}">${icon(l.icon, 19)}<span>${l.name}</span></grow-button>`).join('')}
         </div>
         <div class="bar o-lanebar">
          <b id="o-rhythm"></b>
          <div class="line">
           <grow-button id="o-mute" size="sm" variant="ghost">${icon('mute', 15)}静音</grow-button>
           <grow-button id="o-solo" size="sm" variant="ghost">${icon('headphones', 15)}独奏</grow-button>
          </div>
         </div>
         <div id="o-grid" class="o-pads" role="group" aria-label="发声点">${Array.from({ length: 16 }, (_, i) => `<grow-button data-node="${i}" variant="ghost">${pad(i + 1)}</grow-button>`).join('')}</div>
      </div>
      <div class="bar o-rhythm">
         <grow-slider id="o-density" label="均分节奏" min="0" max="16" step="1"></grow-slider>
         <div class="line">${tool('left', 'chevron-left', '节奏向左移一步')}${tool('right', 'chevron', '节奏向右移一步')}</div>
      </div>
      <div class="bar">
        <span class="quiet">每圈</span>
        <grow-segmented id="o-cycles" label="每圈小节数">${options([1, 2, 4].map((n) => [n, n + ' 小节']))}</grow-segmented>
        <grow-switch id="o-reverse">逆行</grow-switch>
      </div>
   </section>
 </div>
 <p class="o-hint" id="o-guide"><strong>点亮轨道上的星点来发声。</strong>也可以逐格编辑，拖动「均分节奏」把发声点均匀分布到一圈。另存会生成 5 条可编辑音轨，原工程保留。</p>`
}
