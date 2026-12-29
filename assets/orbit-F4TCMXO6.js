import{c as Vt}from"./chunk-KXJIP25R.js";import{a as At}from"./chunk-TVXGEQJ6.js";import{E as Bt,F as Jt,G as Gt,I as Ut,J as Xt,N as Yt,S as Qt,s as Rt,x as Mt}from"./chunk-CFYKJGYV.js";var D=[{name:"鼓组",icon:"drum",ink:"#ff9271",color:1,vol:75,pan:0,tone:89,space:6,delay:0,origin:0},{name:"贝斯",icon:"guitar",ink:"#51ecc7",color:2,vol:77,pan:0,tone:72,space:3,delay:0,origin:6},{name:"和弦",icon:"piano",ink:"#70baff",color:3,vol:66,pan:-8,tone:76,space:36,delay:6,origin:11},{name:"琶音",icon:"waves",ink:"#d1a0ff",color:5,vol:60,pan:15,tone:80,space:28,delay:15,origin:2},{name:"旋律",icon:"bell",ink:"#ffe69a",color:6,vol:62,pan:-6,tone:82,space:36,delay:17,origin:9}],it=[{name:"星雾",mode:"小调",bpm:99,root:9,seed:1741,scale:[0,2,3,5,7,8,10],chords:[0,5,2,6,0,5,3,4],voices:["dust","round","keys","pluck","bell"],pulses:[[1,"1010101010111010"],[1,"1000001010010010"],[2,"1000010010000010"],[1,"0010011000100100"],[2,"1001001010010100"]]},{name:"脉冲",mode:"多利亚",bpm:124,root:2,seed:7384,scale:[0,2,3,5,7,9,10],chords:[0,0,3,3,5,2,6,4],voices:["kit","bass","pad","pluck","lead"],pulses:[[1,"1010101010101011"],[1,"0010001000100110"],[2,"1000000010000000"],[1,"1011010010101010"],[1,"1000001001000010"]]},{name:"星潮",mode:"利底亚",bpm:76,root:5,seed:4105,scale:[0,2,4,6,7,9,11],chords:[0,1,4,0,5,4,1,0],voices:["dust","round","string","keys","bell"],pulses:[[2,"1000101010011000"],[2,"1000001010000100"],[4,"1000100010001010"],[2,"1001001010010010"],[4,"1000110010100110"]]},{name:"晨光",mode:"大调",bpm:110,root:0,seed:5702,scale:[0,2,4,5,7,9,11],chords:[3,4,2,5,1,4,0,0],voices:["kit","round","keys","pluck","lead"],pulses:[[1,"1010101010101110"],[1,"1001001010001000"],[1,"1000001000100000"],[1,"0100100101001010"],[2,"1010011010100100"]]}],N=(t,a=16)=>(t%a+a)%a,Pt=t=>t.reduce((a,e)=>a+e,0);function It(t,a=0){return Array.from({length:16},(e,l)=>+(N((l-a)*t)<t))}function Et(t,a){return t.map((e,l)=>t[N(l-a)])}function zt(t=0){let{bpm:a,root:e,seed:l,pulses:s}=it[t];return{system:t,bpm:a,root:e,bars:8,seed:l,rows:s.map(([o,p])=>({cycle:o,bits:[...p].map(Number),reverse:!1,muted:!1,solo:!1}))}}function xt(t){let a=typeof t=="string"?JSON.parse(t):t,e=(w,k,y)=>Number.isInteger(w)&&w>=k&&w<=y;if(!a||!e(a.system,0,it.length-1)||!e(a.bpm,60,180)||!e(a.root,0,11)||!e(a.seed,0,9999)||![8,16].includes(a.bars)||!Array.isArray(a.rows)||a.rows.length!==D.length)throw Error("星轨参数无效");let{system:l,bpm:s,root:o,bars:p,seed:g}=a,f=a.rows.map(({cycle:w,bits:k,reverse:y,muted:u,solo:n})=>{if(![1,2,4].includes(w)||!Array.isArray(k)||k.length!==16||k.some(c=>c!==0&&c!==1)||[y,u,n].some(c=>typeof c!="boolean"))throw Error("轨道参数无效");return{cycle:w,bits:k.slice(),reverse:y,muted:u,solo:n}});return{system:l,bpm:s,root:o,bars:p,seed:g,rows:f}}function gt(t,a,e){let l=t+1^Math.imul(a+17,2538058380)^Math.imul(e+1,827816381);return l=Math.imul(l^l>>>16,569420461),l=Math.imul(l^l>>>15,1935289751),((l^l>>>15)>>>0)/4294967296}function Zt(t){let a=xt(t);a.seed=N(t.seed+3617,1e4);for(let e=0;e<a.rows.length;e++){let l=a.rows[e],s=[7,3,2,4,3][e],o=[6,4,3,7,5][e],p=s+Math.floor(gt(a.seed,e,0)*o),g=e===0||e===2?0:Math.floor(gt(a.seed,e,1)*16);if(l.bits=It(p,g),e===0)for(let f of[0,4,8,12])l.bits[f]=1;e===1&&(l.bits[0]=1)}return a}var Tt=(t,a)=>N(a/t.cycle*(t.reverse?-1:1)),St=(t,a)=>N(Math.floor(a/t.cycle)*(t.reverse?-1:1));function at(t,a){let e=t.rows[a];return Xt(e,t.rows.some(l=>l.solo))}function po(t,a,e){let l=it[t.system],s=a%8,o=l.chords[a>=8&&s<4?N(s+4,8):s],p=l.scale,g=c=>t.root+p[N(c,7)]+Math.floor(c/7)*12,f=g(o),w=[0,2,4,6].map(c=>g(o+c)-f),k=Mt[f%12]+(w[2]===6?"ø7":w[1]===3?"m7":w[3]===11?"maj7":"7"),y,u=1/0;for(let c=-8;c<=8;c++){let h=Array.from({length:4},(j,O)=>f+48+w[N(c+O,4)]+12*Math.floor((c+O)/4));if(h[0]<48||h[3]>72)continue;let x=h.reduce((j,O,q)=>j+Math.abs(O-(e?.voiced[q]??53+q*3))+.11*Math.abs(O-(52+q*4)),0);x<u&&(y=h,u=x)}let n=29+N(f-29,12);return{name:k,voiced:y,bass:n,degree:c=>g(o+c),root:f}}function uo(t,a,e,l,s,o){let p=l,g=p%8===4,f=p%8===0;(f||g&&s===1||!g&&[3,7,11].includes(p))&&t(36,1,o+(f?8:0)),g&&(t(38,1,o-10),(s===1||s===3)&&t(39,1,o-29)),!f&&!g&&p%8===6&&e%2?t(46,1,o-33):(!f||s!==2)&&t(42,1,o-(p%2?49:41)),e%4===3&&a>=14&&s!==2&&t(45,1,o-24)}function go(t,a,e,l){let s=t.rows[e],{bits:o,cycle:p}=s,{seed:g}=t,f=[[0,4,2,6,4,2,0,4],[2,4,7,4,6,4,2,0],[4,2,0,4,2,6,4,2],[7,6,4,2,0,2,4,2]],w=f[Math.floor(gt(g,e,211)*f.length)],k=[0,2,1,3,2,1,2,3],y;for(let u=0;u<t.bars;u+=4){let n=Gt(u,4,D[e].name+" · "+String.fromCharCode(65+u/4));a.clips.push(n);for(let c=0;c<64;c+=p){let h=St(s,c);if(!o[h])continue;let x=u+Math.floor(c/16),j=l[x],O=c+u*16,q=Math.floor(O/p),W=Rt(Math.round(99+gt(g,e,O)*11-(h%4===0?0:h%2===0?8:17)+(x%8===6?6:0)),55,119),F=(L,J,X)=>Yt(n,c,L,J,X),T=p;for(;T<16&&T+c<64&&!o[St(s,c+T)];)T+=p;if(T=Math.min(T,16-c%16),e===0&&uo(F,c%16,x,h,t.system,W),e===1){let L=j.bass+(h!==0&&gt(g,3,h+u)<.27?h%2?j.degree(4)-j.root:12:0);F(L,Math.min(T,p*3),W-7)}if(e===2)for(let[L,J]of j.voiced.entries())F(J,Math.min(T,15),W-21+L*2);if(e===3){let L=k[N(q+Math.floor(gt(g,2,42)*5)+(x%4===3?2:0),8)];F(j.voiced[L]+12,Math.min(T,2*p),W-16)}if(e===4){let L=w[N(q+(x%4===2?2:0),8)],J=j.degree(L),X=y===void 0?74:y*.58+74*.42+2*Math.sin(q*.7),m=Array.from({length:3},(b,z)=>60+J%12+z*12).filter(b=>b>=65&&b<=86).sort((b,z)=>Math.abs(b-X)-Math.abs(z-X))[0];F(m,Math.min(T,4*p),W-10),y=m}}}}function Ot(t,a=null){let e=it[t.system],l="星轨 · "+e.name+" "+String(t.seed).padStart(4,"0"),s=Bt(l,t.bars,t.bpm),o=[];for(let p=0;p<t.bars;p++)o.push(po(t,p,o.at(-1)));for(let[p,g]of D.entries()){let f=t.rows[p],w=Jt(e.voices[p],g.color,g.name);a?.tracks[p]&&(w.id=a.tracks[p].id),Object.assign(w,{vol:g.vol,pan:g.pan,tone:g.tone,space:g.space,delay:g.delay,solo:f.solo,muted:f.muted}),go(t,w,p,o),s.tracks.push(w)}return{song:s,names:o.map(p=>p.name)}}var to=t=>t.map(([a,e])=>`<grow-option value="${a}">${e}</grow-option>`).join(""),ut=(t,a=18)=>`<grow-icon name="${t}" size="${a}"></grow-icon>`,pt=(t,a,e)=>`<grow-button id="o-${t}" variant="ghost" size="sm" aria-label="${e}" title="${e}" shape="square">${ut(a,16)}</grow-button>`,fo=t=>String(t).padStart(2,"0"),oo=`<style>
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
</style><div id="orbit-host"></div>`,ho=`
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
`;function eo(){return`<style>${ho}</style>
 <div class="o-layout">
   <section class="visual" aria-label="星轨演奏">
     <div class="orbit-sky">
       <canvas id="o-map" aria-hidden="true"></canvas>
       <div class="bar o-legend"><div><b id="o-now"></b><small id="o-form"></small></div><span id="o-time"></span></div>
       <div class="o-readout"><i></i><span id="o-current"></span><span id="o-period"></span></div>
     </div>
     <div id="o-chords" role="group" aria-label="跳转和弦"></div>
     <div class="bar o-playline">
       <grow-button id="o-listen" shape="circle" aria-label="播放星轨">${ut("play",21)}</grow-button>
       <grow-button id="o-stop" shape="circle" variant="secondary" aria-label="停止并回到开头" title="停止并回到开头">${ut("stop",17)}</grow-button>
       <grow-slider id="o-bpm" label="速度 (BPM)" min="60" max="180" step="1"></grow-slider>
     </div>
   </section>
   <section class="control-panel" aria-label="星轨参数">
      <div class="o-preset">
        <div class="bar">
          <h3>星系</h3>
          <div class="line tools">
            ${pt("undo","undo","撤销星轨编辑")}
            ${pt("redo","redo","重做星轨编辑")}
            ${pt("restore","replay","恢复当前星系的初始设置")}
            <grow-button id="o-fresh" variant="secondary" size="sm">${ut("dice",16)}变奏</grow-button>
          </div>
        </div>
        <grow-segmented id="o-presets" label="星系">${to(it.map(({name:t},a)=>[a,t]))}</grow-segmented>
      </div>
      <div class="bar">
        <div class="line o-key">${pt("lower","minus","降低一个半音")}<b id="o-key"></b>${pt("raise","plus","升高一个半音")}</div>
        <grow-switch id="o-long">展开为 16 小节</grow-switch>
      </div>
      <div class="o-edit">
         <div class="bar"><h3>轨道</h3><span id="o-total"></span></div>
         <div id="o-lanes" role="group" aria-label="编辑轨道">
           ${D.map((t,a)=>`<grow-button data-lane="${a}" variant="ghost" style="--ink:${t.ink}">${ut(t.icon,19)}<span>${t.name}</span></grow-button>`).join("")}
         </div>
         <div class="bar o-lanebar">
          <b id="o-rhythm"></b>
          <div class="line">
           <grow-button id="o-mute" size="sm" variant="ghost">${ut("mute",15)}静音</grow-button>
           <grow-button id="o-solo" size="sm" variant="ghost">${ut("headphones",15)}独奏</grow-button>
          </div>
         </div>
         <div id="o-grid" class="o-pads" role="group" aria-label="发声点">${Array.from({length:16},(t,a)=>`<grow-button data-node="${a}" variant="ghost">${fo(a+1)}</grow-button>`).join("")}</div>
      </div>
      <div class="bar o-rhythm">
         <grow-slider id="o-density" label="均分节奏" min="0" max="16" step="1"></grow-slider>
         <div class="line">${pt("left","chevron-left","节奏向左移一步")}${pt("right","chevron","节奏向右移一步")}</div>
      </div>
      <div class="bar">
        <span class="quiet">每圈</span>
        <grow-segmented id="o-cycles" label="每圈小节数">${to([1,2,4].map(t=>[t,t+" 小节"]))}</grow-segmented>
        <grow-switch id="o-reverse">逆行</grow-switch>
      </div>
   </section>
 </div>
 <p class="o-hint" id="o-guide"><strong>点亮轨道上的星点来发声。</strong>也可以逐格编辑，拖动「均分节奏」把发声点均匀分布到一圈。另存会生成 5 条可编辑音轨，原工程保留。</p>`}var ht=2*Math.PI,lt=(t,a=0,e=1)=>Math.min(e,Math.max(a,t)),ro=t=>t-Math.floor(t);function nt(t,a,e,l,s){t.beginPath(),t.arc(a,e,l,0,ht),t.fillStyle=s,t.fill()}function ft(t,a,e,l,s){let o=t.createRadialGradient(a,e,0,a,e,l);o.addColorStop(0,s+"cc"),o.addColorStop(.19,s+"6e"),o.addColorStop(.53,s+"17"),o.addColorStop(1,s+"00"),nt(t,a,e,l,o)}function Lt(t,a=t){let e=document.createElement("canvas");return e.width=Math.ceil(t),e.height=Math.ceil(a),e}function ao(t){let a=At(t),e=Float32Array.from({length:256**2},()=>a()*.5+.5),l=(o,p)=>e[(o&255)+(p&255)*256],s=o=>o*o*(3-2*o);return(o,p)=>{let g=Math.floor(o),f=Math.floor(p),w=s(ro(o)),k=s(ro(p));return((1-w)*l(g,f)+w*l(g+1,f))*(1-k)+((1-w)*l(g,f+1)+w*l(g+1,f+1))*k}}function mo(){let a=Lt(184),e=a.getContext("2d"),l=e.createImageData(a.width,a.height),s=ao(372);for(let o=-92;o<92;o++)for(let p=-92;p<92;p++){let g=p/92,f=o/92,w=Math.hypot(g,f);if(w>1)continue;let k=Math.sqrt(1-w*w),y=g*4+k*1.7,u=f*4-k,n=s(y+s(u,y),u+s(y,u)),c=.46*s(y*5+n,u*5+n)+.34*s(y*13,u*13)+.2*s(y*27,u*27),h=lt(.6*k+.32*n+1.2*(c-.38)+.16),x=(p+92+(o+92)*92*2)*4;l.data[x]=255,l.data[x+1]=68+181*h,l.data[x+2]=28+187*h*h,l.data[x+3]=255*lt((1-w)*92)}return e.putImageData(l,0,0),a}function bo(t,a,e){let l=Lt(t*e,a*e),s=l.getContext("2d"),o=Lt(360,Math.round(360*a/t)),p=o.getContext("2d"),g=p.createImageData(o.width,o.height),f=ao(1957),w=At(92830),k=()=>w()*.5+.5,y=(u,n)=>{let c=f(u*3+12,n*3)*.34,h=n-c+u*.27,x=f(u*5,h*5)*.46+f(u*13,h*13)*.32+f(u*28,h*28)*.15+f(u*95,n*95)*.07;return lt((x-.26)*1.45)*Math.exp(-Math.abs(h-.49)*4.3)};for(let u=0;u<o.height;u++)for(let n=0;n<o.width;n++){let c=n/o.width,h=u/o.height,x=4*(n+u*o.width),j=Math.exp(-2.5*((c-.5)**2+(h-.5)**2)),O=y(c,h)*(1.4+w()*.19),q=lt((c-.29)*2.4),W=w()*1.7;g.data[x]=5+8*j+O*(33+q*14)+W,g.data[x+1]=6+8*j+O*(32-q*18)+W,g.data[x+2]=16+15*j+O*71+W,g.data[x+3]=255}p.putImageData(g,0,0),s.drawImage(o,0,0,l.width,l.height),s.scale(e,e),s.globalCompositeOperation="lighter";for(let u=0;u<2800;u++){let n=k()*t,c=k()*a,h=k()**9,x=.28+.64*h;s.globalAlpha=.18+h*.67;let j=["#9cc7ff","#d4d1ff","#ffe8c9"][u%3];nt(s,n,c,x,j),h>.965&&(s.globalAlpha*=.58,ft(s,n,c,x*6,j))}s.globalAlpha=.24;for(let u=0;u<780;u++){let n=k(),c=.22+.66*(1-n)+w()*.17;nt(s,n*t,c*a,k()*.6,"#bdc5ff")}return l}function wo(t,a){let e=Math.min(t*.456,a*.589),l=lt(.437*a/e,.43,.9),s=-.17,o=Math.cos(s),p=Math.sin(s);function g(w,k){let y=(D[w].origin+k)*ht/16-Math.PI/2,u=(.336+w*.163)*e,n=Math.sin(y)*u/e,c=1/(1-.049*n),h=u*Math.cos(y)*c,x=n*e*l*c;return{x:t/2+h*o-x*p,y:a/2+h*p+x*o,z:n}}function f(w,k,y=-1){let u=Math.max(10,Math.min(20,.103*e)),n;for(let c=0;c<D.length;c++)if(!(y>=0&&y!==c))for(let h=0;h<16;h++){let x=g(c,h),j=Math.hypot(w-x.x,k-x.y);j<u&&(u=j,n={i:c,j:h})}return n}return{size:e,point:g,closest:f}}function xo(t,a,e,l,s){let{x:o,y:p}=a,g=Math.atan2(s.y-p,s.x-o);t.save(),t.translate(o,p),t.rotate(g);let f=t.createRadialGradient(e*.66,-.14*e,e*.04,e*.45,0,e*1.46);f.addColorStop(0,"white"),f.addColorStop(.2,l),f.addColorStop(.57,l+"c8"),f.addColorStop(.84,"#192747"),f.addColorStop(1,"#060817"),nt(t,0,0,e,"#0a0f22"),nt(t,0,0,e,f),t.lineWidth=.85,t.strokeStyle=l+"aa",t.stroke(),t.restore()}function no(t,{signal:a,paint:e,gesture:l,request:s}){let o=t.getContext("2d",{alpha:!1});if(!o)throw Error("此浏览器无法绘制星轨");let p=mo(),g,f,w,k,y,u,n,c,h,x=()=>performance.now(),j=At(493),O=Array.from({length:315},(m,b)=>({i:b%5,phase:j()*8,delta:j()*.085,r:.7+j()*.32}));function q(){let m=t.clientWidth,b=t.clientHeight;if(!m||!b)return;let z=lt(devicePixelRatio||1,1.3,2.5);m===g&&b===f&&w===z||(w=z,g=m,f=b,t.width=Math.round(m*z),t.height=Math.round(b*z),o.setTransform(z,0,0,z,0,0),k=bo(g,f,z),y=wo(g,f))}function W(m,b,z,K,et,rt,st){o.globalAlpha=et,o.strokeStyle=K,o.lineWidth=rt,o.beginPath();for(let B=0;B<=st;B++){let{x:A,y:_}=y.point(m,b+(z-b)*B/st);B?o.lineTo(A,_):o.moveTo(A,_)}o.stroke()}function F(m,b,z,K,et,rt,st){if(q(),!y)return;let{size:B,point:A}=y,_=g/2,G=f/2,Ct={x:_,y:G},tt=lt(B/218,.69,1.16),mt=i=>rt||!st?0:lt((et?.[i]||0)*2);o.drawImage(k,0,0,g,f),o.save(),o.globalCompositeOperation="lighter",o.globalAlpha=.25,ft(o,_,G,B*.73,"#fc9144");for(let i of O){let S=i.phase+K*.48/(.7+.13*i.i)**1.5,$=A(i.i,S);o.globalAlpha=.14+.19*mt(i.i),nt(o,$.x+($.x-_)*i.delta,$.y+($.y-G)*i.delta,i.r*tt,D[i.i].ink)}for(let i=4;i>=0;i--){let S=m.rows[i],C=at(m,i)?1:.26,P=D[i].ink,E=Tt(S,z),ot=b===i;o.lineCap="round",W(i,0,16,P,C*(ot?.64:.31),ot?1.25:.86,136),ot&&W(i,0,16,P,.073,6*tt,136);let Q=S.reverse?1:-1;for(let R=0;R<34;R++){let bt=1-R/34;W(i,E+Q*R*.11,E+Q*(R+1)*.11,P,bt*bt*C*.83,(.9+bt*1.55)*tt,2)}}o.restore();for(let i=0;i<5;i++){let S=m.rows[i],$=at(m,i),C=D[i].ink;for(let P=0;P<16;P++){let E=A(i,P),ot=S.bits[P],Q=u?.i===i&&u.j===P,R=tt*(ot?3.47:2.23)*(b===i?1.12:1)*(Q?1.42:1);o.globalAlpha=$?1:.34,ot?(ft(o,E.x,E.y,R*3.65,C),nt(o,E.x,E.y,R,C),nt(o,E.x-R*.07,E.y-R*.19,R*.48,"#faedffad")):(nt(o,E.x,E.y,R,"#0a0d1d"),o.strokeStyle=Q?C:C+"9b",o.lineWidth=1,o.stroke()),P===0&&(o.lineWidth=.7,o.strokeStyle=C+"bd",o.beginPath(),o.arc(E.x,E.y,R+2.65*tt,0,ht),o.stroke())}}if(o.globalAlpha=1,!rt&&h){let i=x()-h.start;if(i>=735)h=null;else{let S=A(h.i,h.j),$=c.at(i).value;o.strokeStyle=D[h.i].ink,o.lineWidth=1.6,o.globalAlpha=(1-i/735)*.88,o.beginPath(),o.arc(S.x,S.y,(5+13*$)*tt,0,ht),o.stroke(),o.globalAlpha=1}}let Y=B*.098*(1+mt(0)*.1);o.save(),o.globalCompositeOperation="lighter",o.globalAlpha=.82,ft(o,_,G,Y*3.65,"#ff8b30"),ft(o,_,G,Y*1.66,"#ffca66");for(let i=0;i<210;i++){let S=i*ht/210+.12*K,$=Math.sin(S*32+K*.61)*Math.sin(S*7-K*.17),C=Y*(1.2+.27*$+.17*Math.cos(i*9));o.globalAlpha=.27+.13*$,o.strokeStyle=i%3?"#ff9728":"#ffdd67",o.lineWidth=.55,o.beginPath(),o.moveTo(_+.79*Y*Math.cos(S),G+.79*Y*Math.sin(S)),o.lineTo(_+C*Math.cos(S+.057),G+C*Math.sin(S+.057)),o.stroke()}o.restore(),o.save(),o.translate(_,G),o.rotate(K*.12),o.drawImage(p,-Y,-Y,2*Y,2*Y),o.restore();for(let i=0;i<5;i++){let S=m.rows[i],$=D[i].ink,C=A(i,Tt(S,z)),P=mt(i),E=(7.3+.65*i+P*2)*tt*(1+C.z*.1);o.globalAlpha=at(m,i)?1:.37,ft(o,C.x,C.y,E*(2.8+P),$),xo(o,C,E,$,Ct),i===b&&(o.save(),o.translate(C.x,C.y),o.rotate(-.48),o.beginPath(),o.ellipse(0,0,E*1.86,E*.38,0,0,ht),o.globalAlpha*=.74,o.lineWidth=tt*1.7,o.strokeStyle=$,o.stroke(),o.restore())}o.globalAlpha=1}let T=(m,b)=>t.addEventListener(m,b,{signal:a});function L(m,b){if(!y)return;let z=t.getBoundingClientRect();return y.closest((m.clientX-z.left)/z.width*g,(m.clientY-z.top)/z.height*f,b)}function J(m,b){h={i:m,j:b,start:x()},c=Vt(0,1,{damping:14,stiffness:158})}T("pointerdown",m=>{if(!m.isPrimary||m.button!==0||n)return;let b=L(m);if(!b)return;let{i:z,j:K}=b;l(!0);let et=e(z,K);n={id:m.pointerId,i:z,value:et,edited:new Set([K])};try{t.setPointerCapture(m.pointerId)}catch{}J(z,K),s()}),T("pointermove",m=>{if(!m.isPrimary)return;let b=L(m,n?.i);(b?.i!==u?.i||b?.j!==u?.j)&&(u=b,t.style.cursor=b?"pointer":"default",s()),!(!b||n?.id!==m.pointerId||n.edited.has(b.j))&&(n.edited.add(b.j),e(b.i,b.j,n.value),J(b.i,b.j),s())});let X=m=>{!n||n.id!==m.pointerId||(n=null,u=null,l(!1),s())};for(let m of["pointerup","lostpointercapture","pointercancel"])T(m,X);T("pointerleave",()=>{u=null,s()});let ct=new ResizeObserver(s);return ct.observe(t),a.addEventListener("abort",()=>{ct.disconnect(),k=null,t.width=t.height=1},{once:!0}),{draw:F,light:J}}var io="sonora:orbit:1",_t=t=>String(t).padStart(2,"0");function lo(){try{let t=JSON.parse(localStorage.getItem(io));return Array.isArray(t)?t.slice(0,24).filter(a=>typeof a?.id=="string"):[]}catch{return[]}}function yo(t){try{return xt(lo().find(a=>a.id===t)?.state)}catch{return zt()}}function so(t,a){try{let e=lo().filter(l=>l.id!==t);localStorage.setItem(io,JSON.stringify([{id:t,state:a},...e].slice(0,24)))}catch{}}function To({s:t,ui:a,engine:e,store:l,dialog:s,get:o,show:p,close:g,load:f,animate:w,say:k}){let y=t.project.id,u=i=>so(y,i),n=yo(y),c=3,{song:h,names:x}=Ot(n),j={project:e.project,step:e.step,click:e.metronome},O=Math.min(82,t.project.master),q=()=>n.rows.some((i,S)=>at(n,S)&&Pt(i.bits)>0),W=matchMedia("(prefers-reduced-motion: reduce)"),F=[],T=[],L=!1,J=!1,X=0,ct=0,m,b,z,K=!1,et=!1,rt=-1,st=!1,B,A=i=>b.getElementById("o-"+i),_=(i,S)=>{let $=A(i);$.textContent!==String(S)&&($.textContent=S)},G=(i,S)=>i.setAttribute("aria-pressed",String(S));function Ct(){L||(L=!0,cancelAnimationFrame(X),clearTimeout(ct),e.stop(),e.project=j.project,e.setMetronome(j.click),e.syncMix(),e.seek(j.step),a.jam=!1,B?.remove(),s.removeAttribute("data-orbit"),w())}async function tt(){if(J||(await l.pending,!Y()||J))return;if(l.state==="error")throw Error("请先为原工程保存一份备份");if(!q())throw Error("请至少点亮一条未静音的轨道");let i=Qt(h);J=!0,so(i.id,n),g(),await f(i)}function mt(i){s.setAttribute("data-orbit",""),B=o("orbit-host"),b=B.attachShadow({mode:"open"}),b.innerHTML=eo();let S=[...b.querySelectorAll("[data-lane]")],$=[...b.querySelectorAll("[data-node]")],C=(r,d,v)=>r.addEventListener(d,v,{signal:i}),P=(r,d)=>C(A(r),"click",d),E=(r,d)=>C(A(r),"change",()=>d(A(r))),ot=A("listen"),Q=[],R=s.querySelector("[data-form-error]"),bt=()=>{R.hidden=!0},Ht=r=>"var(--grow-day, "+["#aa4119","#06735d","#255dba","#6e41ac","#885809"][r]+") var(--grow-night, "+D[r].ink+")",Nt=A("guide").innerHTML,jt=0;function qt(r){jt!==r&&($[jt].toggleAttribute("skip-tab",!0),jt=r,$[r].toggleAttribute("skip-tab",!1))}$.forEach((r,d)=>{r.toggleAttribute("skip-tab",d!==0),C(r,"focusin",()=>qt(d)),C(r,"keydown",v=>{if(v.ctrlKey||v.metaKey||v.altKey||v.isComposing)return;let H={ArrowRight:N(d+1),ArrowLeft:N(d-1),ArrowDown:N(d+8),ArrowUp:N(d-8),Home:0,End:15}[v.key];typeof H=="number"&&(v.preventDefault(),v.stopPropagation(),qt(H),$[H].focus())})});function Dt(){O?q()?A("guide").innerHTML!==Nt&&(A("guide").innerHTML=Nt):A("guide").textContent="当前没有发声点。可以点亮格子、取消静音或退出独奏。":A("guide").textContent="主音量为零。请在工作台调高主音量后再试听。",o("commit").disabled=!q()}function yt(){let r=n.rows[c],d=D[c],v=it[n.system],H=Pt(r.bits);if(B.style.setProperty("--ink",d.ink),B.style.setProperty("--tone",Ht(c)),_("key",Mt[n.root]+" "+v.mode),_("total",Ut(h)+" 个音符"),_("form",v.name+" · "+String(n.seed).padStart(4,"0")),_("rhythm",d.name+" · "+H+"/16"),_("current",d.name),_("period","· "+r.cycle+" 小节一圈"),A("bpm").value=n.bpm,A("presets").value=String(n.system),A("long").checked=n.bars===16,A("density").value=H,A("cycles").value=String(r.cycle),A("reverse").checked=r.reverse,A("undo").disabled=!F.length,A("redo").disabled=!T.length,G(A("solo"),r.solo),G(A("mute"),r.muted),S.forEach((I,M)=>{G(I,M===c),I.toggleAttribute("data-muted",!at(n,M)),I.toggleAttribute("data-solo",n.rows[M].solo),I.style.setProperty("--tone",Ht(M));let V=D[M].name+(n.rows[M].solo?"，独奏":"")+(at(n,M)?"":"，无声");I.setAttribute("aria-label",V),I.title=V}),$.forEach((I,M)=>{G(I,!!r.bits[M]);let V=d.name+" · 第 "+_t(M+1)+" 步";I.setAttribute("aria-label",V),I.title=V}),Q.length!==x.length){Q.length=0,A("chords").replaceChildren();for(let[I]of x.entries()){let M=document.createElement("grow-button");M.setAttribute("variant","ghost"),M.dataset.bar=I,A("chords").append(M),Q.push(M)}}Q.forEach((I,M)=>{I.textContent=x[M],I.title="第 "+(M+1)+" 小节 · "+x[M],I.setAttribute("aria-label",I.title)}),rt=-1,Dt(),m()}let vt=0,Wt=0;function $t(r){if(L||document.hidden)return;let d=e.step,v=e.playing,H=Math.floor(d),I=Math.min(x.length-1,Math.floor(H/16));if(rt!==H||st!==v){let V=St(n.rows[c],d);_("now",x[I]),_("time",_t(I+1)+" / "+_t(x.length));for(let[Z,dt]of $.entries())V===Z&&v?dt.setAttribute("aria-current","step"):dt.removeAttribute("aria-current");for(let[Z,dt]of Q.entries())Z===I?dt.setAttribute("aria-current","step"):dt.removeAttribute("aria-current");if(st!==v||rt<0){let Z=v?"暂停星轨":"播放星轨";ot.querySelector("grow-icon").name=v?"pause":"play",ot.setAttribute("aria-label",Z),ot.title=Z}st=v,rt=H}let M=W.matches;(!vt||!M&&r-vt>14)&&(z.draw(n,c,M?0:d,M?0:d/16,M?null:e.readAudio().levels,M,v),vt=r),v&&M?ct=setTimeout(()=>$t(performance.now()),110):(v||!M&&r<Wt)&&(X=requestAnimationFrame($t))}m=()=>{L||(cancelAnimationFrame(X),clearTimeout(ct),vt=0,Wt=performance.now()+740,X=requestAnimationFrame($t))};function wt(r,d=!0){if(L||(r=xt(r),JSON.stringify(r)===JSON.stringify(n)))return;bt(),d&&((!K||!et)&&(F.length>=64&&F.shift(),F.push(n),et=!0),T.length=0);let v=n.system!==r.system||n.bpm!==r.bpm||n.bars!==r.bars,H=n.system!==r.system;n=r,{song:h,names:x}=Ot(n,h),h.master=O,v?(e.clearPreview(),H&&e.playing?e.seek(0):(H&&e.seek(0),e.refresh())):(e.updateScore(),e.syncMix()),K||u(n),yt()}function U(r){let d=xt(n);r(d.rows[c],d),wt(d)}function kt(r,d){!r.length||K||(d.push(n),wt(r.pop(),!1))}function co(r,d){if(!O||e.playing||!at(n,r))return;let v=n.rows[r],H=h.tracks[r],I=N((v.reverse?-1:1)*d)*v.cycle,M=H.clips[Math.floor(e.step/64)]||H.clips[0],V=Math.floor(e.step%64/(v.cycle*16))*v.cycle*16+I;for(let Z of M.notes)Z.s===V&&e.audition(H,Z.p,Z.v,null,Math.min(3,Z.d)).catch(dt=>{L||k(dt)})}function Ft(r,d,v){let H=c!==r;c=r;let I=n.rows[r].bits[d],M=v??1-I;return M!==I?(U(V=>V.bits[d]=M),M&&co(r,d)):H&&yt(),M}z=no(A("map"),{signal:i,paint:Ft,request:m,gesture:r=>{K=r,et=!1,r||u(n)}});async function Kt(){if(!e.playing&&(!O||!q())){Dt();return}try{await e.toggle()}catch(r){L||k(r)}m()}P("listen",Kt),P("stop",()=>{e.stop(),m()}),P("undo",()=>kt(F,T)),P("redo",()=>kt(T,F)),P("fresh",()=>wt(Zt(n))),P("restore",()=>wt(zt(n.system))),P("raise",()=>U((r,d)=>d.root=N(d.root+1,12))),P("lower",()=>U((r,d)=>d.root=N(d.root-1,12))),P("left",()=>U(r=>r.bits=Et(r.bits,-1))),P("right",()=>U(r=>r.bits=Et(r.bits,1))),P("solo",()=>U(r=>{r.solo=!r.solo,r.solo&&(r.muted=!1)})),P("mute",()=>U(r=>{r.muted=!r.muted,r.muted&&(r.solo=!1)})),E("presets",r=>wt(zt(+r.value))),E("long",r=>U((d,v)=>v.bars=r.checked?16:8)),E("reverse",r=>U(d=>d.reverse=r.checked)),E("cycles",r=>U(d=>d.cycle=+r.value)),E("density",r=>U(d=>d.bits=It(+r.value))),E("bpm",r=>U((d,v)=>v.bpm=+r.value));for(let[r,d]of S.entries())C(d,"click",()=>{c=r,yt()});for(let[r,d]of $.entries())C(d,"click",()=>{Ft(c,r),z.light(c,r),m()});C(A("chords"),"click",r=>{let d=r.target.closest("[data-bar]");d&&(e.seek(+d.dataset.bar*16),m())}),C(W,"change",m),C(document,"visibilitychange",m),C(s,"keydown",r=>{r.defaultPrevented||r.isComposing||((r.ctrlKey||r.metaKey)&&r.key.toLowerCase()==="z"?(r.preventDefault(),r.stopPropagation(),r.shiftKey?kt(T,F):kt(F,T)):r.code==="Space"&&!r.composedPath()[0].matches?.("button,input,select,a")&&(r.preventDefault(),r.repeat||Kt()))}),yt()}let Y=p({title:"星轨作曲",body:oo,large:!0,ok:"另存为工程",cancel:"返回",submit:tt,onExit:Ct,after(i){a.jam=!0,e.stop(),e.setMetronome(!1),h.master=O,e.project=()=>h,e.syncMix();try{mt(i)}catch(S){throw g(),S}}})}export{To as showOrbit};
