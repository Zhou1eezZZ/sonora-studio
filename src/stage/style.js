// All stage rules live inside the stage's own shadow tree.
export default `
:host {
 --grow-font:Manrope,-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",system-ui,sans-serif;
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
`
