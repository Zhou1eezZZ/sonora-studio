import{d as He,e as re,f as L,g as G,h as Pe,i as Re,j as Oe,k as Be}from"./chunk-XNY5OYVB.js";import{a as je,b as Ie,c as Ne,d as Fe,e as Le}from"./chunk-A5IPUBBH.js";import"./chunk-ME2VQSKX.js";import{t as Te}from"./chunk-6S3ZWTO5.js";import{c as qe}from"./chunk-KXJIP25R.js";var ot=o=>o&&Number.isInteger(o.scene)&&!!L[o.scene]&&Number.isInteger(o.color)&&!!G[o.color],be=o=>o.filter(Boolean).length,rt=o=>String(o).padStart(2,"0");function at(o,r,l){let u=Array(o.bars).fill(null),j=o.tracks.some(d=>d.solo),N=o.tracks.filter(d=>d.vol>0&&!d.muted&&(!j||d.solo)),A=u.map(()=>({level:0,voices:new Set}));for(let d of N)for(let b of d.clips)for(let i of b.notes){let m=b.start+Math.floor(i.s/16),v=b.start+Math.floor((i.s+i.d-1)/16);for(let t=m;t<=Math.min(o.bars-1,v);t++)A[t]&&(A[t].voices.add(d.voice),A[t].level+=d.vol/100*(i.v/127)*(t===m?1:.36))}let z=A.reduce((d,b)=>d+b.level,0)/A.length,s=[0,1,3,2,4],f=-r,g=-1,M=0;for(let d=0;d<u.length;d++){let b=A[d],i=A[d-1],m=i&&(Math.abs(i.level-b.level)>Math.max(.85,z*.57)||Math.abs(i.voices.size-b.voices.size)>=2);if(d!==0&&d-f<r&&!(m&&d-f>=Math.max(2,r*.55)))continue;let v=s[M%5];A.length>1&&z>0&&(b.level<z*.44?v=4:b.level>z*1.25?v=2:b.voices.has("swell")&&!i?.voices.has("swell")?v=1:(b.voices.has("bell")||b.voices.has("string"))&&(v=3),d===0&&(v=0)),v===g&&(v=s[(s.indexOf(v)+1)%s.length]),g=v,f=d,M++,u[d]={scene:v,color:l[v]}}return u}function De({project:o,by:r,settings:l,media:u,signal:j,notify:N,apply:A,mode:z,seek:s}){let f="sonora:stage:score:1:"+o.id,g=r("cue-grid"),M=[],d=[],b=new Array(o.bars).fill(null),i=!1,m=b,v=-1;try{let a=JSON.parse(localStorage.getItem(f));Array.isArray(a?.cues)&&(m=b.map((x,p)=>{let c=a.cues[p];return ot(c)?{scene:c.scene,color:c.color}:null}),i=!!a.enabled&&be(m)>0)}catch{}let t=()=>i&&!u.matches;function O(){try{localStorage.setItem(f,JSON.stringify({enabled:i,cues:m}))}catch{N("无法写入本机，分镜仅在本次演出保留")}}function $(a){if(!t())return;let x=null;for(let p=a;p>=0;p--)if(m[p]){x=m[p];break}x&&A(x)}function T(a){i=!!a&&be(m)>0,i&&z(),O(),i&&$(v),D()}function B(a){d.length>=48&&d.shift(),d.push([m,i]),m=a,be(m)||(i=!1),O(),D()}function J(a){let x=m.slice(),p={scene:l.scene,color:l.colors[l.scene]},c=x[a];x[a]=c?.scene===p.scene&&c.color===p.color?null:p,B(x),r("cue-edit").textContent=x[a]?"已写入第 "+(a+1)+" 小节 · "+L[p.scene].name:"已移除第 "+(a+1)+" 小节的分镜"}function D(){let a=be(m);r("cue-mode").checked=t(),r("cue-mode").disabled=u.matches||a===0,r("cue-open").toggleAttribute("data-enabled",t()),r("cue-clear").disabled=a===0,r("cue-undo").disabled=d.length===0,r("cue-total").textContent=a+" 处",r("cue-paint").textContent=L[l.scene].name+" · "+G[l.colors[l.scene]][0],r("cue-paint").style.color=G[l.colors[l.scene]][1];for(let x=0;x<M.length;x++){let p=M[x],c=m[x];p.toggleAttribute("data-assigned",!!c),p.style.setProperty("--swatch",c?G[c.color][1]:"var(--muted)");let H=c?L[c.scene].name:"+";p.lastElementChild.textContent!==H&&(p.lastElementChild.textContent=H),p.setAttribute("aria-label","第 "+(x+1)+" 小节，"+(c?H+"，"+G[c.color][0]:"未设置")),p.title=c?"第 "+(x+1)+" 小节 · "+H+" · "+G[c.color][0]:"写入第 "+(x+1)+" 小节"}}function V(a,x=!1){let p=re(Math.floor(a/16),0,o.bars-1);if(p!==v||x){M[v]?.removeAttribute("aria-current"),M[p]?.setAttribute("aria-current","true");let c=v<0||x||p<v||p>v+1;v=p,t()&&(c?$(v):m[p]&&A(m[p]))}}let W=(a,x,p)=>a.addEventListener(x,p,{signal:j});for(let a=0;a<m.length;a++){let x=document.createElement("grow-button");x.setAttribute("variant","ghost"),x.dataset.cue=a,x.innerHTML="<span>"+rt(a+1)+"</span><b></b>",g.append(x),M.push(x),W(x,"click",p=>{p.shiftKey?(s(a*16),V(a*16,!0)):J(a)})}return W(r("cue-mode"),"change",()=>T(r("cue-mode").checked)),W(r("cue-clear"),"click",()=>{B(b),r("cue-edit").textContent="已清空，可撤销"}),W(r("cue-undo"),"click",()=>{d.length&&([m,i]=d.pop(),i&&z(),O(),D(),r("cue-edit").textContent="已撤销上一次分镜操作")}),W(r("cue-generate"),"click",()=>{let a=at(o,l.interval,l.colors);B(a),T(!0),r("cue-edit").textContent="已按音轨密度生成 "+be(a)+" 处分镜"}),i&&z(),D(),{follow:t,snapshot:()=>t()?m.map(a=>a?{...a}:null):[],point:V,sync:D,disable:()=>{i&&T(!1)}}}var Ke={name:"clapperboard",paths:["M3 11h18v7a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3Z","M3 11 2 6l18-3.5 1 5ZM6 5.2 10 9.6M13 3.8l4 4.5"],motion:"fold"};var Ue={name:"film",paths:["M4.5 4H19.5a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H4.5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM7.5 4v16M16.5 4v16","M2.5 9h5M2.5 15h5M16.5 9h5M16.5 15h5"],motion:"shutter"};var We={name:"camera",paths:["M3 8q0-2 2-2h3l1.5-2h5L16 6h3q2 0 2 2v10q0 2-2 2H5q-2 0-2-2Z","M16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0"],motion:"focus"};var _e={name:"eye-off",paths:["M2.3 12q4-6 8.7-7m4 1q4 1 6.7 6-3 4-5.7 5m-5 2q-6-1-8.7-7","M3 3l18 18"],motion:"cross"};function Ee(o){let r=o,l,u=0,j=N=>l?N-u>=710?(r=l.target,l=null,r):l.at(Math.max(0,N-u)).value:r;return{read:j,get moving(){return!!l},move(N,A,z=!1){if(z){r=N,l=null;return}let s=j(A);l=l?l.retarget(Math.max(0,A-u),N):qe(s,N,{stiffness:168,damping:21}),u=A}}}function Ge({host:o,settings:r,previews:l,media:u,signal:j,onLoss:N,onReveal:A,notify:z}){let s,f,g=!1,M,d=0,b=0,i=1,m=0,v=0,t=0,O=0,$,T,B=-1,J=0,D=!1,V=0,W=1.84,a=0,x=!1,p=Ee(0),c=Ee(0),H=Ee(r.zoom/100),P=Re(),C={table:P.data,bands:P.levels,impulse:[0,0,0,0],view:[0,0,0,0],colors:[],hit:0,scene:0,t:W,zoom:1,bloom:1,transition:1},ge=G.map(k=>k.slice(1).map(Pe)),Z=!0,K=(k,w,h)=>k.addEventListener(w,h,{signal:j});function I(){Z=!0}function ae(k=!1){if(!f||x)return;let w=Math.max(1,o.clientWidth),h=Math.max(1,o.clientHeight),S=Math.min(2,devicePixelRatio||1,Math.sqrt((g?114e4:256e4)/(w*h)),3840/Math.max(w,h))*i,oe=Math.max(2,Math.round(w*S/2)*2),ie=Math.max(2,Math.round(h*S/2)*2);(k||oe!==d||ie!==b)&&(d=oe,b=ie,f.resize(d,b),J=0,m=0,v=0,Z=!0)}function ne(k){f.resize(180,112);for(let w=0;w<L.length;w++){let h=l[w];if(!h)continue;let y=h.getContext("2d");y&&(f.render({...C,view:[0,0,0,0],t:1.94,hit:0,transition:1,scene:w,zoom:w===4?.89:1.12,colors:ge[L[w].color]}),y.drawImage(k,0,0,h.width,h.height))}}function Q(k){if(!M||M.id!==k.pointerId)return;let w=k.clientX-M.x,h=k.clientY-M.y;if(!M.dragging&&Math.hypot(w,h)<5)return;M.dragging=!0;let y=Math.max(140,Math.min(o.clientWidth,o.clientHeight)*.46),S=performance.now();p.move(re(M.a+w/y,-1.85,1.85),S,!0),c.move(re(M.b+h/y,-1.12,1.12),S,!0),I()}function R(k,w=!1){if(!M||M.id!==k.pointerId)return;let h=M;w||Q(k),M=null;let y=performance.now();if(w)p.move(h.a,y,u.matches),c.move(h.b,y,u.matches);else if(!h.dragging&&!A()&&!u.matches){let S=o.getBoundingClientRect();C.impulse[0]=(k.clientX-S.left)/S.width,C.impulse[1]=1-(k.clientY-S.top)/S.height,a=y}I()}function ce(k=!1){let w=document.createElement("canvas");w.setAttribute("aria-hidden","true"),o.replaceChildren(w);function h(){let y=w.cloneNode();w.replaceWith(y),w=y,f=Be(y),g=!0}if(k)h(),ne(w);else try{f=Oe(w),ne(w)}catch{f?.dispose(),f=null,h(),ne(w)}s=w,o.dataset.engine=f.kind,K(s,"webglcontextlost",y=>{y.preventDefault(),!(j.aborted||g)&&(N(),f.dispose(),M=null,ce(!0),z("图形设备已切换，正在使用轻量画面"))}),K(s,"pointerdown",y=>{if(!y.isPrimary||y.button!==0)return;let S=performance.now();M={id:y.pointerId,x:y.clientX,y:y.clientY,a:p.read(S),b:c.read(S),dragging:!1};try{s.setPointerCapture(y.pointerId)}catch{}}),K(s,"pointermove",Q),K(s,"pointerup",y=>R(y));for(let y of["pointercancel","lostpointercapture"])K(s,y,S=>R(S,!0));K(s,"dblclick",()=>ue()),ae(!0)}function ue(){let k=performance.now();p.move(0,k,u.matches),c.move(0,k,u.matches),I()}function xe(){H.move(r.zoom/100,performance.now(),u.matches),I()}function ee(k,w,h,y=!1){let S=u.matches,oe=O?Math.min(Math.max(0,h-O),110):0;O=h;let ie=k.playing&&!S;if(ie){let pe=r.gain/100;V=P.sample(w,oe/1e3,h/1e3,pe),W+=oe/1e3*r.speed/100*(k.project.bpm/112)*(.78+.31*P.levels[1])}else(S||k.step===0)&&(V||P.levels.some(pe=>pe!==0))&&(V=0,P.reset(),I());let le=r.scene,me=ge[r.colors[le]];if(($!==me||B!==le)&&(D=B!==le,T=$||me,$=me,J=B<0||S?0:h,B=le,I()),!y&&!Z&&(!ie&&!p.moving&&!c.moving&&!H.moving&&!J&&!a||h-t<(g?31:13)))return;!y&&ie&&!x&&oe>0&&(m=oe>42?m+1:Math.max(0,m-1),v=oe<22?v+1:0,m>=14&&i>.64&&(i=Math.max(.63,i*.82),ae()),v>=180&&i<1&&(i=Math.min(1,i+.1),ae())),Z=!1;let _=S||!J?1:re((h-J)/470),fe=_*_*(3-2*_);_===1&&(J=0),C.scene=B,C.t=W,C.hit=S?0:V,C.colors=$===T||fe===1?$:$.map((pe,Ae)=>pe.map((Se,$e)=>Se*fe+T[Ae][$e]*(1-fe))),C.view[0]=p.read(h),C.view[1]=c.read(h),C.view[3]=o.classList.contains("centered")?0:o.clientWidth<660?.2:o.clientHeight>490?.114:.04,C.zoom=H.read(h)*(o.clientWidth<o.clientHeight?1.04:.92),C.bloom=r.glow/100,C.transition=D?fe:1,(S||h-a>1500)&&(a=0),C.impulse[2]=a?Math.max(0,h-a)*.001:0,C.impulse[3]=a?Math.exp(-2.15*C.impulse[2]):0,f.render(C),t=h}ce();let te=new ResizeObserver(()=>ae());return te.observe(o),j.addEventListener("abort",()=>{te.disconnect(),f.dispose(),g||s.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext(),s.width=s.height=1},{once:!0}),{frame:ee,mark:I,zoom:xe,resetView:ue,nudge(k,w){let h=performance.now();p.move(re(p.read(h)+k,-1.85,1.85),h,u.matches),c.move(re(c.read(h)+w,-1.12,1.12),h,u.matches),I()},freezeSize(k){x=k,k||ae()},get canvas(){return s},get kind(){return f.kind},still(){let k=!x&&Math.max(d,b)<1792,w=1792/Math.max(d,b);try{return k&&f.resize(Math.round(d*w),Math.round(b*w)),f.render({...C,transition:1,view:[...C.view.slice(0,3),0]}),new Promise(h=>s.toBlob(h,"image/png"))}finally{k&&f.resize(d,b),f.render({...C,transition:1}),I()}}}}function Ve(){return!globalThis.MediaRecorder||!HTMLCanvasElement.prototype.captureStream||!MediaRecorder.isTypeSupported?null:["video/webm;codecs=vp8,opus","video/webm;codecs=vp9,opus","video/mp4;codecs=avc1.42E01F,mp4a.40.2","video/mp4","video/webm"].find(o=>MediaRecorder.isTypeSupported(o))||null}function Xe(o,r,l,u){let j=r.context.createMediaStreamDestination(),N,A,z=!1,s=!1,f,g=0,M=[];function d(){if(clearTimeout(f),s){try{r.disconnect(j)}catch{}s=!1}for(let m of new Set([...N?.getTracks()||[],...j.stream.getTracks()]))m.stop()}function b(m){if(z)return;z=!0,d();let v=A?.mimeType||l,t=!m&&M.length&&g?new Blob(M,{type:v}):null;M.length=0,u(t,v.includes("mp4")?"mp4":"webm")}function i(){if(clearTimeout(f),!(z||!A||A.state==="inactive"))try{A.stop()}catch{b(!0)}}try{N=o.captureStream(30);let m=j.stream.getAudioTracks()[0];if(!N.getVideoTracks().length||!m)throw Error("No recording track");N.addTrack(m),r.connect(j),s=!0,A=new MediaRecorder(N,{mimeType:l,videoBitsPerSecond:68e5,audioBitsPerSecond:16e4}),A.ondataavailable=t=>{z||!t.data.size||(M.push(t.data),g+=t.data.size,g>=160*1024*1024&&i())},A.onerror=()=>b(!0),A.onstop=()=>b(!1),A.start(1e3);let v=performance.now();return f=setTimeout(i,18e4),{start:v,stop:i,abort(){if(!z){if(z=!0,clearTimeout(f),A.state!=="inactive")try{A.stop()}catch{}M.length=0,d()}}}}catch(m){throw d(),m}}function ve(o,r){let l=URL.createObjectURL(o),u=document.createElement("a");u.href=l,u.download=r,document.body.append(u),u.click(),u.remove(),setTimeout(()=>URL.revokeObjectURL(l),3e4)}var Ye=`
:host {
 --grow-font:Manrope,"PingFang SC","Microsoft YaHei","Noto Sans SC",system-ui,sans-serif;
 --grow-fg:#f3f7ff;--grow-muted:#b8bfcd;--grow-border:#727d95;--grow-line:#3b4253;
 --grow-surface:#12151e;--grow-soft:#222836;--grow-accent:#cabaff;--grow-focus:#d5c7ff;--grow-active:#ba9cff;
 --grow-on-accent:#151024;--grow-radius-control:12px;--grow-radius-panel:22px;
 --grow-button-radius:12px;--grow-icon-stroke:1.8;
 --txt:#f6f8ff;--muted:#bbc2d2;--edge:rgb(227 236 255 / .16);
 --side:clamp(20px,3.4vw,72px);
 display:block;isolation:isolate;position:relative;
 inline-size:100%;block-size:100%;background:#07080f;color:var(--txt);
 font:500 14px/1.42 var(--grow-font);color-scheme:dark;
 user-select:none;-webkit-user-select:none;overscroll-behavior:none;
}
*,*::before,*::after{box-sizing:border-box}
[hidden]{display:none!important}
canvas{display:block}
#viewport{position:absolute;inset:0;overflow:hidden;touch-action:none;cursor:grab}
#viewport:active{cursor:grabbing}
#viewport canvas{height:100%;width:100%;object-fit:contain}
.hud{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:space-between;
 padding:calc(22px + env(safe-area-inset-top)) max(var(--side),env(safe-area-inset-right)) calc(26px + env(safe-area-inset-bottom)) max(var(--side),env(safe-area-inset-left));
 background:linear-gradient(to bottom,rgba(3,4,11,.88),rgba(3,4,12,.4) 11%,transparent 26%,transparent 61%,rgb(2 3 8 / .54) 78%,rgba(2,3,9,.95));
 pointer-events:none;
}
.hud > * {pointer-events:auto}
:host([data-pointer]) grow-button::part(base):focus-visible,
:host([data-pointer]) grow-dialog::part(close):focus-visible{outline:none}
.top,.song,.tools,.row,.control,.transport,.sizer,.time-group,.panel-tilt{display:flex;align-items:center;min-width:0}
.top{justify-content:space-between;gap:18px}
.song{gap:13px;text-shadow:0 1px 12px #000a}
.song img{width:39px;height:39px;flex:none}
.song h1{font-size:18px;font-weight:670;line-height:1.33;margin:0 0 3px;letter-spacing:-.02em}
.song div{min-width:0}
.song h1,.song small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.song small{display:flex;align-items:center;gap:9px;color:var(--muted);font-size:12px}
.song i{height:3px;width:3px;flex:none;border-radius:50%;background:#9399a9}
.tools,.control{gap:7px;flex:none}
.tools{padding:4px;background:#10121d99;border:1px solid var(--edge);border-radius:17px;backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px)}
.gap{width:1px;height:20px;background:var(--edge);margin:0 3px}
grow-button{color:var(--txt);--pad:12px;--height:42px;--gap:7px;font-size:13px}
grow-button::part(base){font-weight:600}
grow-button[variant=ghost]::part(base){background:transparent;color:inherit}
grow-button[variant=ghost]:is([aria-pressed=true],[aria-expanded=true])::part(base){background:#dbe7ff20}
grow-button::part(base):focus-visible,.reveal:focus-visible{outline-color:var(--grow-focus);outline-offset:0}
@media (hover:hover){
 grow-button[variant=ghost]::part(base):hover{background:#e7efff1f}
}
#record grow-icon{color:#ff778c}
#record[aria-pressed=true]::part(base){color:#ffe7ea;background:#7e1e36}
#record[aria-pressed=true] grow-icon{color:#fff}
#recording {position:absolute;left:50%;top:calc(32px + env(safe-area-inset-top));transform:translateX(-50%);padding:6px 12px;background:#260515e6;
 display:flex;gap:8px;align-items:center;pointer-events:none;border-radius:99px;border:1px solid #ff82934a;font:600 12px/1.6 var(--grow-font);color:#ffc3cc;font-variant-numeric:tabular-nums}
#recording:before{content:"";width:7px;height:7px;border-radius:50%;background:#ff667f;box-shadow:0 0 9px #ff357b}
#resume-hud {position:absolute;right:calc(18px + env(safe-area-inset-right));top:calc(16px + env(safe-area-inset-top));color:white;
 opacity:.13;transition:opacity .25s}
#resume-hud::part(base){background:rgba(20,22,31,.65);border:1px solid var(--edge);border-radius:40px}
#resume-hud:is(:hover,:focus-within){opacity:1}
.bottom {width:100%;max-width:1880px;margin-inline:auto;display:grid;gap:21px}
.row{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:15px}
.scene-info{display:flex;align-items:center;gap:16px;text-shadow:0 2px 12px #000a}
.scene-info h2{margin:0;font-size:clamp(22px,2.2vw,39px);font-weight:640;letter-spacing:.015em}
#scene-index{font-size:13px;font-variant-numeric:tabular-nums;letter-spacing:.1em;color:var(--tone)}
#scene-index:after{content:"";height:1px;width:22px;display:inline-block;margin-left:13px;vertical-align:middle;background:currentColor}
#subtitle{font-size:12px;line-height:1.55;color:var(--muted);margin:5px 0 0;letter-spacing:.02em}
.picks {display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px}
.picks grow-button{display:block;width:min(6vw,97px);--pad:0;--height:0}
.picks grow-button::part(base){padding:0;border:none;display:block;border-radius:12px;width:100%;line-height:0;background:#131421;overflow:hidden;
 outline-offset:2px;box-shadow:0 0 0 1px #f1f4ff26;transition:transform .19s var(--grow-ease),box-shadow .16s}
.picks grow-button::part(content){display:block;position:relative;overflow:hidden;border-radius:inherit}
.picks canvas{width:100%;aspect-ratio:1.45;height:auto;opacity:.85}
.picks span{font-size:11px;font-weight:580;position:absolute;color:#f9f9ff;line-height:1.4;bottom:0;width:100%;left:0;
 padding:15px 0 4px;letter-spacing:.025em;background:linear-gradient(transparent,rgba(3,4,11,.85));text-shadow:0 1px 4px #000}
.picks [aria-pressed=true]::part(base){box-shadow:0 0 0 2px var(--tone),0 0 22px color-mix(in srgb,var(--tone) 28%,transparent);transform:translateY(-3px)}
.picks [aria-pressed=true] canvas{opacity:1}
.picks grow-button::part(base):focus-visible{outline:2px solid white;outline-offset:4px}
@media(hover:hover){.picks grow-button::part(base):hover{transform:translateY(-4px)}}
.control{justify-content:flex-end;gap:16px}
.control grow-switch{font-size:13px;white-space:nowrap}
.control grow-button::part(base){background:#161a27b8;border:1px solid var(--edge);border-radius:13px}
.transport{display:flex;gap:14px;position:relative}
.transport grow-button{flex:none}
#toggle{--height:48px;--pad:0;color:#0e1120}
#toggle::part(base){background:var(--tone);color:#09101d;border-color:transparent}
#stop{--height:41px}
#seek{min-width:0;flex:1;--grow-active:var(--tone);--grow-accent:var(--tone)}
#seek::part(label){display:none}
#seek::part(track){height:5px;background:#cbd9ff44;box-shadow:none}
#seek::part(fill){box-shadow:none}
#seek::part(control){touch-action:none}
#current,#length,#bar{font-variant-numeric:tabular-nums;white-space:nowrap;font-size:13px;line-height:1.5}
#bar{color:var(--muted);min-width:72px}
#length{color:var(--muted)}
#current,#length{min-width:3.2em;text-align:center}
#meter{width:86px;height:29px;margin-left:6px}
#settings{display:block;position:absolute;inset:auto max(var(--side),env(safe-area-inset-right)) calc(151px + env(safe-area-inset-bottom)) auto;
 padding:17px 20px 21px;border-radius:20px;background:rgba(17,20,33,.96);border:1px solid var(--edge);
 box-shadow:0 15px 62px #0007;backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);
 max-block-size:calc(100% - 180px - env(safe-area-inset-bottom) - env(safe-area-inset-top));overflow:auto; scrollbar-gutter:stable;
 width:min(338px,calc(100% - 32px));scrollbar-width:thin;overscroll-behavior:contain;z-index:4}
#settings h2{font-size:16px;letter-spacing:-.01em;margin:0}
#settings h3{font-size:13px;font-weight:550;margin:0 0 8px;color:#eef2ff}
#settings grow-slider{font-size:13px}
#settings grow-slider::part(value){color:#d1d4e4}
#settings grow-slider::part(track){height:5px}
#settings grow-segmented{width:100%}
#settings grow-option{font-size:13px}
#settings grow-option::part(base){padding-inline:7px}
#settings .panel-tilt{justify-content:space-between;gap:6px;font-size:13px;color:var(--muted)}
#gain,#speed,#glow,#zoom{--grow-accent:var(--tone);--grow-active:var(--tone)}
#settings #reset::part(base){color:var(--tone);font-weight:570;min-height:36px;padding-inline:5px}
#settings .small{color:var(--muted);font-size:12px;line-height:1.6}
#settings p {margin:0}
#palette{display:grid;grid-template-columns:repeat(6,1fr);gap:7px}
#palette grow-button{--height:38px;--pad:0;display:flex}
#palette grow-button::part(base){width:100%;padding:0;min-width:0;box-shadow:inset 0 0 0 1px #e9f4ff21;background:var(--swatch);border-radius:10px}
#palette grow-button[aria-pressed=true]::part(base){box-shadow:0 0 0 2px white,inset 0 0 0 1px #0003}
#palette grow-button::part(base):focus-visible{outline-offset:4px;outline-color:white}
#palette grow-icon{background:#0f182bbb;border-radius:40px;color:white;padding:3px;box-sizing:content-box}
#palette grow-button[aria-pressed=false] grow-icon{visibility:hidden}
#message{position:absolute;inset:calc(90px + env(safe-area-inset-top)) auto auto 50%;transform:translateX(-50%);
 max-width:calc(100% - 28px);width:max-content;font-size:13px;text-align:center;line-height:1.54;
 background:#101522ea;border:1px solid var(--edge);border-radius:16px;color:#f4f7ff;
 padding:10px 16px;pointer-events:none}
#message:empty{display:none}
#reduced{border-top:1px solid var(--edge);padding-top:10px}
#save-last{color:var(--tone)}
#cuts{position:absolute;bottom:calc(167px + env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);
 width:min(690px,calc(100% - 28px));padding:16px 20px 14px;
 max-height:calc(100% - 252px - env(safe-area-inset-bottom) - env(safe-area-inset-top));
 overflow:auto;background:rgba(17,20,33,.96);border-radius:20px;
 box-shadow:0 18px 62px #0008;border:1px solid var(--edge);backdrop-filter:blur(19px);-webkit-backdrop-filter:blur(19px)}
#cuts h2{font-size:17px;margin:0}
#cue-total,#cuts p{font-size:12px;color:var(--muted);margin:0;line-height:1.58}
#cue-grid{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:7px}
#cue-grid grow-button{--height:46px;--pad:0;min-width:0;display:flex;font-size:12px}
#cue-grid grow-button::part(base){border-radius:9px;padding:0;background:#222631;color:var(--swatch);border:1px solid #b4c2ff14}
#cue-grid [data-assigned]::part(base){background:color-mix(in srgb,var(--swatch) 12%,#141726);border-color:color-mix(in srgb,var(--swatch) 36%,transparent)}
#cue-grid grow-button::part(content){width:100%;gap:8px}
#cue-grid grow-button[aria-current]::part(base){box-shadow:inset 0 -3px 0 white;border-color:white}
#cue-grid span{font-variant-numeric:tabular-nums;color:#e4e8fb;font-size:12px}
#cue-grid grow-button:hover::part(base){border-color:#adc3ef}
#cue-grid b{font-weight:500}
#cuts #cue-generate::part(base){color:var(--tone);background:#222631}
#cue-mode{font-size:13px}
#cue-open[data-enabled]::part(base){color:var(--tone);border-color:var(--tone)}
.control{gap:9px}
@media(max-width:1150px){
 #cue-open .desktop{display:none}
 #cue-open{--pad:0;width:40px}
}
@media(max-width:1040px){
 .control{gap:8px}
 .picks grow-button{width:6.8vw}
 .scene-info{gap:9px}
 .scene-info h2{font-size:24px}
 .scene-info #scene-index:after{width:12px;margin-left:8px}
 #subtitle{font-size:11px}
 .control grow-button{--pad:9px}
 .tools{gap:1px}
 #recording{top:calc(85px + env(safe-area-inset-top))}
 #recording:not([hidden])+#message:not(:empty){transform:translate(-50%,34px)}
 #meter{width:62px}
}
@media(max-width:880px),(max-height:490px){
 #meter,.desktop,.tools .gap{display:none}
 .control #configure,.tools grow-button{--pad:0;--height:40px;width:40px}
 .control #configure::part(base),.tools grow-button::part(base){padding-inline:0}
 .tools{flex:none;gap:0}
 #subtitle{display:none}
 .transport{gap:8px}
 .picks{gap:7px}
}
@media(max-width:710px){
 #cue-grid{grid-template-columns:repeat(4,minmax(0,1fr))}
 #cuts{bottom:calc(190px + env(safe-area-inset-bottom));max-height:calc(100% - 262px - env(safe-area-inset-top) - env(safe-area-inset-bottom));padding:10px 14px}
 #cuts>grow-stack{gap:8px}
 #cuts #cue-grid{gap:6px}
 #cuts #cue-edit{line-height:1.4}
 #cue-mode{font-size:12px}
 #cuts #cue-grid grow-button{--height:42px}
 #cue-grid grow-button::part(content){gap:5px}
 #cuts #cue-close{--height:35px}
 #cue-open{width:40px}
 .hud{padding-inline: max(14px,env(safe-area-inset-left)) max(14px,env(safe-area-inset-right));
 padding-block:calc(13px + env(safe-area-inset-top)) calc(11px + env(safe-area-inset-bottom))}
 .song{gap:8px}
 .song img{display:none}
 .song h1{font-size:16px}
 .song small{font-size:11px;gap:6px}
 .top{gap:8px}
 .tools{border-radius:13px;padding:2px}
 .tools grow-button{--height:39px;width:39px}
 .row{grid-template-columns:minmax(0,1fr) auto;gap:11px 6px}
 .picks{order:5;grid-column:1/-1;gap:8px}
 .picks grow-button{width:100%}
 .picks canvas{height:clamp(44px,13vw,63px);aspect-ratio:auto;object-fit:cover}
 #bar,.transport .gap{display:none}
 .bottom{gap:9px}
 #stop{--height:36px}
 #toggle{--height:43px}
 .transport{gap:5px}
 .control{gap:7px}
 .control grow-switch{font-size:12px}
 .scene-info h2{font-size:21px}
 #settings{inset:auto 14px calc(17px + env(safe-area-inset-bottom));max-height:calc(100% - 94px - env(safe-area-inset-bottom) - env(safe-area-inset-top));width:auto;margin-inline-start:auto;max-width:360px;left:14px}
 #message,#recording{top:calc(70px + env(safe-area-inset-top))}
 #current,#length{font-size:12px;min-width:2.7em}
}
@media(max-height:490px){
 .hud{padding-block:calc(6px + env(safe-area-inset-top)) calc(5px + env(safe-area-inset-bottom));padding-inline:max(12px,env(safe-area-inset-left)) max(12px,env(safe-area-inset-right))}
 .top{gap:9px}
 .song img,#subtitle,#bar,.transport .gap{display:none}
 .row{display:grid;grid-template-columns:1fr auto 1fr;gap:6px}
 .bottom{gap:4px}
 .scene-info #scene-index{display:none}
 .scene-info h2{font-size:17px}
 .picks{order:initial;grid-column:auto;gap:5px}
 .picks grow-button{width:min(7.6vw,57px)}
 .picks canvas{height:38px}
 .picks span{font-size:10px;padding-bottom:2px}
 #toggle{--height:38px}
 #settings{top:7px;bottom:7px;max-height:none}
 #cuts{bottom:99px;max-height:calc(100% - 111px);width:min(670px,94%);padding:11px 14px}
 #cue-grid{grid-template-columns:repeat(8,minmax(0,1fr))}
 #cue-grid grow-button::part(content){gap:3px}
 #cue-total{display:none}
 #recording,#message{top:60px}
 .control grow-switch{font-size:0}
}
@media(max-width:480px) and (max-height:490px){
 .picks{display:flex}
 .control grow-switch,.scene-info{display:none}
 .row{display:flex;justify-content:space-between}
 .picks grow-button{width:11vw}
 #cue-grid{grid-template-columns:repeat(4,minmax(0,1fr))}
}
@media(max-width:375px){
 #cue-total{display:none}
 #cue-grid grow-button::part(content){gap:3px}
 #cuts{bottom:calc(169px + env(safe-area-inset-bottom));max-height:calc(100% - 231px - env(safe-area-inset-top) - env(safe-area-inset-bottom))}
 #cuts>grow-stack{gap:6px}
 #cuts #cue-grid grow-button{--height:38px}
 #cuts p{font-size:11px}
 .control{gap:5px}
 .control grow-switch{font-size:12px}
 .control #configure,.control #cue-open{--height:37px;width:37px}
 .song small span,.song small i{display:none}
 .tools grow-button{--height:40px;width:38px}
 .tools{padding:1px}
 .song h1{font-size:14px}
 .tools grow-button{width:36px}
 .top{gap:6px}
 .scene-info #scene-index:after{display:none}
}
@media(prefers-reduced-motion:reduce){
 .picks [aria-pressed=true]::part(base),.picks grow-button::part(base):hover{transform:none}
 *{transition:none!important;animation:none!important}
}
@media(forced-colors:active){
 #palette grow-button[aria-pressed=true]::part(base),.picks grow-button[aria-pressed=true]::part(base){outline:2px solid Highlight}
 .hud{background:none}
 .row,.transport,.top{background:Canvas}
}
`;for(let o of[Ke,Ue,We,Le,_e,Fe,Ne,Ie,je])Te.register({[o.name]:o.paths},{[o.name]:o.motion});var Ze="sonora:visual-stage:v1",Qe=()=>({scene:0,colors:L.map(o=>o.color),gain:100,speed:88,glow:98,zoom:100,auto:!1,interval:4}),Me={gain:[0,185,"响应强度"],speed:[0,180,"流动速度"],glow:[0,165,"辉光"],zoom:[55,168,"镜头缩放"]},Je=["低频拉伸环面，泛音点亮丝线","频谱随时间叠成发光的山脊","穿越沿节拍展开的光门","音色驱动花瓣舒展和聚拢","数万颗星尘沿着旋臂流动"],et=o=>String(Math.max(0,Math.floor(o))).padStart(2,"0"),ke=o=>Math.floor(o/60)+":"+et(o%60);function nt(){let o=Qe();try{let r=JSON.parse(localStorage.getItem(Ze));Number.isInteger(r?.scene)&&L[r.scene]&&(o.scene=r.scene),[2,4,8,16].includes(r?.interval)&&(o.interval=r.interval),Array.isArray(r?.colors)&&(o.colors=o.colors.map((l,u)=>Number.isInteger(r.colors[u])&&G[r.colors[u]]?r.colors[u]:l)),typeof r?.auto=="boolean"&&(o.auto=r.auto);for(let[l,[u,j]]of Object.entries(Me))Number.isFinite(r?.[l])&&(o[l]=re(Math.round(r[l]),u,j))}catch{}return o}var ze=(o,r=19)=>`<grow-icon name="${o}" size="${r}"></grow-icon>`,X=(o,r,l,u="",j="")=>`<grow-button id="${o}" variant="ghost" aria-label="${l}" title="${l}" ${j}>${ze(r)}${u?'<span class="desktop">'+u+"</span>":""}</grow-button>`;function it(){return`<style>${Ye}</style>
 <div id="viewport" role="img" aria-label="音乐驱动的动态画面"></div>
 <div class="hud" id="controls">
   <div class="top">
     <div class="song">
       <img src="./mark.svg" width="39" height="39" alt="">
       <div><h1 id="song"></h1><small><span>音画舞台</span><i></i><b id="tempo"></b></small></div>
     </div>
     <div class="tools" role="group" aria-label="画面和录制">
       ${X("capture","camera","保存 PNG 截图")}
       ${X("record","record","录制演出","录制",'aria-pressed="false"')}
       ${X("movie","clapperboard","生成音乐视频","出片","hidden")}
       <i class="gap"></i>
       ${X("hide","eye-off","隐藏控制栏 (H)")}
       ${X("wide","fullscreen","进入全屏 (F)")}
       <i class="gap"></i>
       ${X("back","close","返回编曲 (Esc)","返回编曲")}
     </div>
   </div>
   <div class="bottom">
     <div class="row">
       <div><div class="scene-info"><span id="scene-index"></span><h2 id="visual-name"></h2></div><p id="subtitle"></p></div>
       <div class="picks" role="group" aria-label="舞台场景">
         ${L.map(({name:o},r)=>`<grow-button variant="ghost" data-scene="${r}" aria-label="${o} (${r+1})" title="${o} · ${r+1}"><canvas width="180" height="112" aria-hidden="true"></canvas><span>${o}</span></grow-button>`).join("")}
       </div>
       <div class="control">
         <grow-switch id="auto" aria-label="自动切景">自动切景</grow-switch>
         ${X("cue-open","film","分镜台","分镜",'aria-expanded="false" aria-controls="cuts"')}
         ${X("configure","sliders","画面调节","调节",'aria-expanded="false" aria-controls="settings"')}
       </div>
     </div>
     <div class="transport" role="group" aria-label="播放控制">
       <grow-button id="toggle" aria-label="播放" shape="circle">${ze("play",22)}</grow-button>
       ${X("stop","stop","停止并回到开头","",'shape="circle"')}
       <span id="current"></span>
       <grow-slider id="seek" min="0" step="0.01" value="0" aria-label="播放位置（秒）"></grow-slider>
       <span id="length"></span>
       <i class="gap"></i>
       <span id="bar"></span>
       <canvas id="meter" width="172" height="58" aria-hidden="true"></canvas>
     </div>
   </div>
 </div>
 <grow-card id="settings" hidden aria-label="调节舞台画面" role="region">
   <grow-stack gap="13">
    <grow-stack row spread gap="8">
     <h2>画面调节</h2>
     <grow-stack row gap="2">
      <grow-button id="reset" variant="link">重置</grow-button>
      ${X("done","close","收起调节","",'shape="circle" size="sm"')}
     </grow-stack>
    </grow-stack>
    <div><h3>场景配色</h3>
     <div id="palette" role="group" aria-label="场景配色">
       ${G.map(([o,...r],l)=>`<grow-button variant="ghost" data-color="${l}" style="--swatch:linear-gradient(130deg,${r.join(",")})" title="${o}" aria-label="${o}">${ze("check",16)}</grow-button>`).join("")}
     </div>
    </div>
    <grow-stack gap="4">
      ${Object.entries(Me).map(([o,[r,l,u]])=>`<grow-slider id="${o}" label="${u} (%)" min="${r}" max="${l}" step="1"></grow-slider>`).join("")}
    </grow-stack>
    <div><h3>自动切景间隔</h3>
      <grow-segmented id="interval" label="自动切景间隔">
        ${[2,4,8,16].map(o=>`<grow-option value="${o}">${o} 小节</grow-option>`).join("")}
      </grow-segmented>
    </div>
    <p class="small">拖动画面调整视角，双击回正。数字键 1–5 切换场景，H 隐藏控制栏。</p>
    <p class="small" id="limit" hidden>录像只包含画面和工程声音。单次最多 3 分钟或约 160 MB，暂停或离开页面时结束。</p>
    <p class="small" id="reduced" hidden>系统已减少动态。画面保持静止，可手动切换场景。</p>
    <div class="panel-tilt"><span id="engine"></span><grow-button id="save-last" hidden variant="link">再次保存录像</grow-button></div>
   </grow-stack>
 </grow-card>
 <grow-card id="cuts" hidden aria-label="分镜台" role="region">
   <grow-stack gap="11">
    <grow-stack row spread gap="6">
     <grow-stack row gap="10"><h2>分镜台</h2><span id="cue-total"></span></grow-stack>
     <grow-stack row gap="13">
       <grow-switch id="cue-mode" aria-label="按分镜演出">按分镜演出</grow-switch>
       ${X("cue-close","close","收起分镜台","",'shape="circle" size="sm"')}
     </grow-stack>
    </grow-stack>
    <p>点小节写入 <b id="cue-paint"></b>，重复点按可移除。按住 Shift 点按可跳转。</p>
    <div id="cue-grid" role="group" aria-label="小节分镜"></div>
    <grow-stack row spread wrap gap="10">
      <grow-button id="cue-generate" variant="secondary" size="sm">${ze("spark",16)}生成分镜</grow-button>
      <grow-stack row gap="14">
       <grow-button id="cue-undo" variant="link" size="sm">撤销</grow-button>
       <grow-button id="cue-clear" variant="link" size="sm">清空</grow-button>
      </grow-stack>
    </grow-stack>
    <p id="cue-edit" role="status">仅保存在此浏览器，不随工程文件导出。</p>
   </grow-stack>
 </grow-card>
 <div id="recording" hidden aria-live="off"></div>
 <div id="message" role="status"></div>
 ${X("resume-hud","eye","显示控制栏 (H)","",'hidden shape="circle"')}
 `}var ye=null;function Dt({getState:o,readAudio:r,togglePlay:l,stop:u,seek:j,onClose:N=()=>{}}){if(ye)return ye;let A=new AbortController,{signal:z}=A,s=(e,n,E,U={})=>e.addEventListener(n,E,{...U,signal:z}),f=matchMedia("(prefers-reduced-motion: reduce)"),g=nt(),M=document.activeElement,d=document.fullscreenElement,b=document.createElement("dialog");b.id="sonora-stage",b.setAttribute("aria-label","音画舞台"),b.setAttribute("data-grow-theme","dark"),b.style.cssText="background:#07080f;color:#fff;position:fixed;inset:0;width:100%;max-width:none;height:100%;max-height:none;margin:0;padding:0;overflow:hidden;border:0;border-radius:0;";let i=document.createElement("div");i.style.display="block",i.tabIndex=-1,i.style.outline="none",i.toggleAttribute("data-pointer",!M?.matches(":focus-visible")),s(i,"pointerdown",()=>i.setAttribute("data-pointer",""),{capture:!0}),s(i,"keydown",()=>i.removeAttribute("data-pointer"),{capture:!0});let m=i.attachShadow({mode:"open"});m.innerHTML=it(),b.append(i),document.body.append(b);let v=e=>m.querySelector(e),t=e=>m.getElementById(e),O=e=>[...m.querySelectorAll(e)],$=(e,n)=>s(t(e),"click",n),T=(e,n)=>{e.textContent!==n&&(e.textContent=n)},B=(e,n)=>{e.title!==n&&(e.title=n,e.setAttribute("aria-label",n))},J=document.documentElement.style.overflow,D=0,V=0,W=0,a=null,x=!1,p=null,c,H,P=null,C,ge=0,Z=-1/0,K=null,I=0,ae=Ve(),ne=t("meter").getContext("2d"),Q=()=>{try{localStorage.setItem(Ze,JSON.stringify(g))}catch{}};function R(e){clearTimeout(W),T(t("message"),e),W=setTimeout(()=>T(t("message"),""),2450)}function ce(){z.aborted||(ye=null,A.abort(),cancelAnimationFrame(D),clearTimeout(V),clearTimeout(W),a?.abort(),p=null,document.fullscreenElement===i&&!d&&document.exitFullscreen?.().catch(()=>{}),b.open&&b.close(),b.remove(),document.documentElement.style.overflow=J,M?.isConnected&&M.focus?.({preventScroll:!0}),N())}let ue=()=>o().project.title.replace(/[\\/:*?"<>|\n\r]/g,"-").slice(0,70)||"Sonora";function xe(){if(a||x){a&&_(),R("正在整理录像，保存后可退出");return}ce()}function ee(e,n=!0){e&&te(!1,!1),t("settings").hidden=!e,t("configure").setAttribute("aria-expanded",String(e)),n&&t(e?"done":"configure").focus({preventScroll:!0})}function te(e,n=!0){e&&ee(!1,!1),t("cuts").hidden=!e,t("cue-open").setAttribute("aria-expanded",String(e)),n&&t(e?"cue-close":"cue-open").focus({preventScroll:!0})}function k(e){ee(!1,!1),te(!1,!1),t("controls").hidden=e,t("viewport").classList.toggle("centered",e),t("resume-hud").hidden=!e,(e?i:t("hide")).focus({preventScroll:!0}),c.mark(),F()}function w(){return t("controls").hidden?(k(!1),!0):!1}function h(){let e=g.colors[g.scene],n=G[e][1];i.style.setProperty("--tone",n);for(let E of O("[data-color]"))E.setAttribute("aria-pressed",String(+E.dataset.color===e));H?.sync(),c.mark()}function y(){let e=g.scene;T(t("visual-name"),L[e].name),T(t("scene-index"),et(e+1)),T(t("subtitle"),Je[e]),t("viewport").setAttribute("aria-label",L[e].name+"，"+Je[e]),T(t("engine"),c.kind==="webgl2"?"WebGL 2":"Canvas · 轻量模式");for(let n of O("[data-scene]"))n.setAttribute("aria-pressed",String(+n.dataset.scene===e));for(let n of Object.keys(Me))t(n).value=g[n];t("interval").value=String(g.interval),t("auto").checked=g.auto&&!f.matches;for(let n of["speed","gain","interval","auto"])t(n).disabled=f.matches;t("reduced").hidden=!f.matches,h()}function S(e,n=!1){g.scene=(e+L.length)%L.length,n||(I=0),y(),n||(Q(),F())}function oe(){let e=document.fullscreenElement===i;v("#wide grow-icon").name=e?"minimize":"fullscreen",B(t("wide"),e?"退出全屏 (F)":"进入全屏 (F)")}async function ie(){try{document.fullscreenElement===i?await document.exitFullscreen():await i.requestFullscreen()}catch{R("此浏览器需要用系统全屏按钮")}}async function le(){if(!x){a&&_();try{await l()}catch{R("无法播放，请检查工程音轨")}F()}}function me(){a&&_(),u(),P=null,I=0,K=null,c.mark(),F()}function _(){a?.stop()}async function fe(){if(a)return _();if(x||!ae||document.hidden)return;x=!0;let e=t("record");e.loading=!0;try{if(o().playing||await l(),z.aborted)return;let n=r()?.analyser;if(!n||!o().playing)throw Error("No audio output");c.freezeSize(!0);let E=ue()+" · 演出";a=Xe(c.canvas,n,ae,(U,Y)=>{if(a=null,!z.aborted){if(c.freezeSize(!1),t("recording").hidden=!0,e.setAttribute("aria-pressed","false"),B(e,"录制演出"),T(v("#record .desktop"),"录制"),v("#record grow-icon").name="record",U){let q=E+"."+Y;p={blob:U,file:q},t("save-last").hidden=!1,ve(U,q),R("录像已生成，可在画面调节里再次保存")}else R("未能生成录像，请重试");w(),F()}}),e.setAttribute("aria-pressed","true"),B(e,"结束录像并保存"),T(v("#record .desktop"),"结束录像"),v("#record grow-icon").name="stop",t("recording").hidden=!1,F()}catch{c?.freezeSize(!1),R("此浏览器无法录制带声视频，可以保存 PNG")}finally{x=!1,e.loading=!1}}async function pe(){let e=t("movie");if(a||x){R("请先结束当前录像");return}if(!(e.loading||t("stage-movie"))){e.loading=!0,ee(!1,!1),te(!1,!1);try{let{openFilm:n}=await import("./film-EXK5YNJC.js");if(z.aborted||a||x)return;await n({root:m,signal:z,project:o().project,settings:{...g,colors:g.colors.slice(),auto:g.auto&&!f.matches},cues:H.snapshot(),thumbs:O(".picks canvas"),name:ue(),reduced:f.matches,pause:async()=>{o().playing&&await l(),F()}})}catch(n){z.aborted||R(n.message?.startsWith("此浏览器")?n.message:"无法打开成片面板，请稍后再试")}finally{e.loading=!1}}}async function Ae(){if(t("capture").loading)return;let e=ue()+" · "+L[g.scene].name;t("capture").loading=!0;try{let n=await c.still();if(!n)throw Error("No image");ve(n,e+".png"),R("纯画面 PNG 已生成")}catch{R("无法生成截图")}finally{t("capture").loading=!1}}function Se(e,n){if(ne){ne.clearRect(0,0,172,58),ne.fillStyle="#fff";for(let E=0;E<24;E++){let U=Math.floor(Math.pow(1.29,E)),Y=n&&!f.matches?(e?.spectrum?.[U]||0)/255:0,q=4+Y*48;ne.globalAlpha=.36+.62*Y,ne.fillRect(E*7+1,29-q/2,4,q)}}}function $e(e,n,E){let{project:U,playing:Y}=e,{bpm:q,bars:he}=U,se=he*240/q,de=K??e.step*15/q,Ce=t("seek");Y!==C&&(v("#toggle grow-icon").name=Y?"pause":"play",B(t("toggle"),Y?"暂停":"播放")),T(t("song"),U.title),T(t("tempo"),q+" BPM"),T(t("current"),ke(de)),T(t("bar"),"第 "+Math.min(he,Math.floor(de*q/240)+1)+" / "+he+" 小节"),T(t("length"),ke(se)),+Ce.max!==se&&(Ce.max=String(se)),K===null&&(Ce.value=String(de)),a&&T(t("recording"),"REC  "+ke((E-a.start)/1e3)),Se(n,Y)}function we(e){if(z.aborted||document.hidden)return;let n=o(),E=n.playing&&!f.matches?r():null;a&&!n.playing&&_();let{step:U,project:Y,playing:q}=n;if(H.point(U,P===null),q&&C&&P!=null&&g.auto&&!f.matches){let se=U-P,de=Y.loop;se<0&&de?.on&&(se+=(de.to-de.from)*16),se>0&&se<8&&(I+=se),I+1e-4>=g.interval*16&&(I%=g.interval*16,S(g.scene+1,!0))}let he=!!a&&f.matches&&e-Z>55;c.frame(n,E,e,he),(q!==C||e-Z>=75||e<Z)&&($e(n,E,e),Z=e),P=U,C=q,q&&!f.matches||e<ge||a?D=requestAnimationFrame(we):V=setTimeout(tt,q?172:480)}function tt(){z.aborted||document.hidden||we(performance.now())}function F(){z.aborted||(cancelAnimationFrame(D),clearTimeout(V),ge=performance.now()+1510,Z=-1/0,D=requestAnimationFrame(we))}try{document.documentElement.style.overflow="hidden",b.showModal(),c=Ge({host:t("viewport"),settings:g,signal:z,media:f,previews:O(".picks canvas"),onLoss(){_(),queueMicrotask(y)},onReveal(){return t("settings").hidden?w():(ee(!1),!0)},notify:R}),t("record").hidden=t("limit").hidden=!ae,He().then(e=>{z.aborted||(t("movie").hidden=!e.length,t("movie").setAttribute("data-ready",""))}),t("wide").hidden=!document.fullscreenEnabled||!i.requestFullscreen||!!d,s(document,"fullscreenchange",oe),s(document,"visibilitychange",()=>{document.hidden?(_(),cancelAnimationFrame(D),clearTimeout(V)):(P=null,c.mark(),F())}),s(window,"pagehide",()=>{_()}),s(f,"change",()=>{I=0,y(),F()}),s(b,"cancel",e=>{e.preventDefault(),t("settings").hidden?t("cuts").hidden?w()||xe():te(!1):ee(!1)}),s(b,"close",ce),s(i,"keydown",e=>{if(e.ctrlKey||e.altKey||e.metaKey||e.isComposing||e.defaultPrevented)return;let n=e.composedPath()[0],E=n.matches?.("input,select,textarea");if(/^Digit[1-5]$/.test(e.code)&&!E)S(Number(e.code.at(-1))-1);else if(!E&&e.code==="KeyH")k(!t("controls").hidden);else if(!E&&e.code==="KeyF"&&!t("wide").hidden)ie();else if(!E&&e.code==="Digit0")c.resetView(),F();else if(!E&&(e.key==="ArrowLeft"||e.key==="ArrowRight"))e.shiftKey?(c.nudge(e.key==="ArrowLeft"?-.25:.25,0),F()):S(g.scene+(e.key==="ArrowLeft"?-1:1));else if(!E&&e.shiftKey&&(e.key==="ArrowUp"||e.key==="ArrowDown"))c.nudge(0,e.key==="ArrowUp"?-.25:.25),F();else if(!E&&e.code==="Space"&&!n.matches?.("button,a"))e.repeat||le();else return;e.stopPropagation(),e.preventDefault()}),H=De({by:t,settings:g,project:o().project,signal:z,media:f,notify:R,apply:e=>{g.colors[e.scene]=e.color,S(e.scene,!0),c.mark()},mode:()=>{g.auto=!1,t("auto").checked=!1,I=0,Q()},seek:e=>{P=null,j(e),F()}}),$("cue-open",()=>te(t("cuts").hidden)),s(t("cuts"),"click",F),$("cue-close",()=>te(!1)),$("back",xe),$("wide",ie),$("hide",()=>k(!0)),$("resume-hud",()=>k(!1)),$("toggle",le),$("stop",me),$("record",fe),$("capture",Ae),$("movie",pe),$("save-last",()=>{p&&ve(p.blob,p.file)}),$("configure",()=>ee(t("settings").hidden)),$("done",()=>ee(!1)),$("reset",()=>{H.disable(),Object.assign(g,Qe()),I=0,y(),c.zoom(),c.resetView(),Q(),F()});for(let e of O("[data-scene]"))s(e,"click",()=>S(+e.dataset.scene));for(let e of O("[data-color]"))s(e,"click",()=>{g.colors[g.scene]=+e.dataset.color,h(),Q(),F()});s(t("auto"),"change",()=>{g.auto=t("auto").checked,g.auto&&H.disable(),I=0,Q()}),s(t("interval"),"change",()=>{g.interval=Number(t("interval").value),I=0,Q()});for(let e of Object.keys(Me)){let n=t(e);s(n,"input",()=>{g[e]=+n.value,e==="zoom"&&c.zoom(),c.mark(),F()}),s(n,"change",Q)}return s(t("seek"),"input",()=>{K=Number(t("seek").value),T(t("current"),ke(K))}),s(t("seek"),"change",()=>{let e=Number(t("seek").value)*o().project.bpm/15;K=null,P=null,I=0,j(e),c.mark(),F()}),s(t("seek"),"focusout",()=>{K=null}),s(i,"pointerdown",e=>{let n=e.composedPath();!t("settings").hidden&&!n.includes(t("settings"))&&!n.includes(t("configure"))&&ee(!1,!1),!t("cuts").hidden&&n.includes(t("viewport"))&&te(!1,!1)}),s(i,"pointermove",e=>{e.buttons&&!o().playing&&F()},{passive:!0}),s(i,"pointerup",F,{passive:!0}),y(),we(performance.now()),t("toggle").focus({preventScroll:!0}),ye=ce,ce}catch(e){throw ce(),e}}export{Dt as openStage};
