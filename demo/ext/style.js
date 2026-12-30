/* Styles for the panel and for the ticket on each ad. Both live in shadow roots, so they never touch the page. */
(function (root) {
  'use strict';
  const BASE = `
:host{all:initial;--ink:#141c5c;--blue:#2438b4;--mark:#e6fb3c;--sky:#b7c1f0;--mist:#eef0fb;--line:#dde1f6;--soft:#565d8c;--f:Archivo,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}
*{box-sizing:border-box;min-width:0}
button,a,input,select,textarea{font:inherit;color:inherit}
button{cursor:pointer}
:focus-visible{outline:3px solid var(--blue);outline-offset:2px}
.i{flex:none;display:block}
.stamp{--r:2.5px;--c:var(--mark);flex:none;display:grid;place-items:center;font-weight:800;font-stretch:112%;letter-spacing:-.02em;color:var(--ink);
background:radial-gradient(var(--r),#0000 94%,var(--c)) round calc(var(--r)*-1.5) calc(var(--r)*-1.5)/calc(var(--r)*3) calc(var(--r)*3),linear-gradient(var(--c) 0 0) no-repeat 50%/calc(100% - var(--r)*3) calc(100% - var(--r)*3)}
.s-promising{--c:#2438b4;color:#fff}.s-testing{--c:#ccd5f7}.s-weak{--c:#e3e5ef;color:var(--soft)}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
`;

  const PANEL = BASE + `
.wrap{font:400 13px/1.45 var(--f);color:var(--ink);font-variant-numeric:tabular-nums}
.launcher{position:fixed;right:16px;bottom:16px;z-index:2147483000;display:flex;align-items:stretch;height:44px;padding:0;border:0;border-radius:10px;overflow:hidden;background:var(--ink);color:#fff;font-weight:650;font-size:14px;box-shadow:0 0 0 1px rgba(255,255,255,.5),0 10px 24px rgba(20,28,92,.3)}
.launcher:hover{background:var(--blue)}
.launcher span{display:flex;align-items:center;padding:0 14px}
.launcher .hl{background:var(--mark);color:var(--ink)}
.launcher .hid{background:var(--sky);color:var(--ink)}
.mark{width:28px;height:28px;flex:none;display:block;margin:8px 0 8px 9px}
.panel{position:fixed;right:16px;bottom:72px;width:444px;max-width:calc(100vw - 32px);height:calc(100vh - 96px);max-height:880px;display:flex;background:#fff;border-radius:16px;box-shadow:0 0 0 1px rgba(20,28,92,.14),0 24px 64px rgba(20,28,92,.32);z-index:2147483000;overflow:hidden}
.col{flex:1;display:flex;flex-direction:column}
.side{display:none}
.wide{inset:16px;width:auto;max-width:none;height:auto;max-height:none}
.wide .col{flex:0 0 444px;border-right:1px solid var(--line)}
.wide .side{flex:1;display:block;overflow:auto;scrollbar-width:thin;scrollbar-color:var(--sky) transparent}
.solo .col{flex:1;border-right:0}
.solo .side{display:none}
.solo .disc,.solo .window{width:100%;max-width:980px;margin:0 auto}
.env{position:relative;flex:none;background:var(--blue);color:#fff;padding:10px 12px 12px}
.waves{position:absolute;inset:0;width:100%;height:100%;display:block}
.head{position:relative;display:flex;align-items:center;gap:6px;padding:0 0 8px 2px;font-weight:650;font-size:13.5px}
.name{background:var(--blue);padding:2px 7px;border-radius:5px}
.head .x:first-of-type{margin-left:auto}
.x{width:30px;height:30px;display:grid;place-items:center;background:var(--blue);border:0;border-radius:8px}
.x:hover{background:var(--ink)}
.head :focus-visible,.up :focus-visible{outline-color:var(--mark)}
.window{position:relative;background:#fff;color:var(--ink);border-radius:12px;padding:14px 16px 8px;box-shadow:inset 0 2px 0 rgba(20,28,92,.18)}
.top{display:flex;align-items:center;gap:12px;margin-top:4px}
.top .of{flex:1;margin:0}
.find{margin:0;font-size:27px;line-height:1.05;font-weight:800;font-stretch:116%;letter-spacing:-.015em}
.of{color:var(--soft)}
.dist{display:flex;gap:2px;height:14px;margin-top:12px}
.dist button{border:0;padding:0;min-width:8px;border-radius:2px;background:var(--c)}
.dist button.off{opacity:.28}
.keys{display:flex;flex-wrap:wrap;gap:0 2px;margin:5px -7px 0}
.key{display:flex;align-items:center;gap:6px;border:0;background:none;border-radius:6px;padding:5px 7px;font-size:12.5px;white-space:nowrap}
.key:hover{background:var(--mist)}
.key.on{background:var(--ink);color:#fff}
.key i{width:9px;height:9px;border-radius:2px;background:var(--c);box-shadow:inset 0 0 0 1px rgba(20,28,92,.22)}
.key b{font-weight:750}
.c-validated{--c:#e6fb3c}.c-promising{--c:#2438b4}.c-testing{--c:#b7c1f0}.c-weak{--c:#e3e6f2}
.dist .c-validated,.dist .c-weak{box-shadow:inset 0 0 0 1px rgba(20,28,92,.2)}
.tabs{flex:none;display:flex;gap:20px;padding:0 16px;border-bottom:1px solid var(--line)}
.tab{border:0;background:none;padding:11px 0 9px;font-weight:600;color:var(--soft);border-bottom:3px solid transparent}
.tab:hover{color:var(--ink)}
.tab.on{color:var(--ink);font-weight:750;border-bottom-color:var(--blue)}
.bar{flex:none;border-bottom:1px solid var(--line)}
.tools{display:flex;align-items:center;gap:8px;padding:8px 14px}
.tools .r{margin-left:auto;color:var(--soft);font-size:12.5px;white-space:nowrap}
.pick{display:flex;align-items:center;gap:4px;color:var(--soft);white-space:nowrap}
.pick select{border:0;background:none;font-weight:650;color:var(--ink);padding:6px 2px;cursor:pointer;border-radius:6px;field-sizing:content}
.sheet{display:grid;gap:10px;padding:12px 14px 14px;border-bottom:1px solid var(--line);background:var(--mist)}
.sheet>div{display:grid;grid-template-columns:88px 1fr;gap:8px;align-items:center}
.sheet .k,.set .k{color:var(--soft)}
.sheet .chip,.set .chip{background:#fff}
.sheet .chip:hover,.set .chip:hover{background:var(--sky)}
.sheet .chip.on,.set .chip.on{background:var(--ink)}
.sheet select,.set select{height:34px;border:1px solid #aeb7e4;border-radius:8px;padding:0 8px;background:#fff;width:100%}
.chips{display:flex;flex-wrap:wrap;gap:6px}
.chip{display:inline-flex;align-items:center;border:0;border-radius:7px;padding:5px 10px;background:var(--mist);font-weight:600;font-size:12.5px;text-decoration:none;line-height:1.45}
.chip:hover{background:var(--sky)}
.chip.on{background:var(--ink);color:#fff}
.field{width:100%;height:34px;border:1px solid #aeb7e4;border-radius:8px;padding:0 10px;background:#fff}
textarea.field{height:62px;padding:8px 10px;resize:vertical;display:block}
.field::placeholder{color:#6b73a6}
.sw{display:flex;align-items:center;gap:10px;cursor:pointer;font-weight:600}
.sw input{appearance:none;flex:none;margin:0;width:38px;height:22px;border-radius:11px;background:#8f99cf;position:relative;cursor:pointer;transition:background .15s}
.sw input::after{content:"";position:absolute;left:3px;top:3px;width:16px;height:16px;border-radius:50%;background:#fff;transition:transform .15s}
.sw input:checked{background:var(--blue)}
.sw input:checked::after{transform:translateX(16px)}
.main{flex:1 1 auto;overflow:auto;scrollbar-width:thin;scrollbar-color:var(--sky) transparent}
.list{margin:0;padding:0;list-style:none}
.axis{position:sticky;top:0;z-index:2;display:flex;justify-content:space-between;background:#fff;padding:6px 76px 5px 80px;font-size:11.5px;color:var(--soft);border-bottom:1px solid var(--line)}
.offer{border-bottom:1px solid var(--line)}
.offer.open{background:#f8f9ff}
.offer.sel{background:#e9edfd}
.line{position:relative;display:grid;grid-template-columns:54px 1fr 50px;gap:12px;align-items:center;padding:11px 14px 11px 14px}
.line:hover{background:#f4f6fe}
.line>*{position:relative;pointer-events:none}
.line>.hit{position:absolute;inset:0;border:0;background:none;padding:0;pointer-events:auto}
.line>.hit:focus-visible{outline-offset:-3px}
.pic{width:54px;height:66px;border-radius:7px;overflow:hidden;background:linear-gradient(160deg,#dfe4fa,#c5cef5);display:block}
.ini{display:grid;place-items:center;width:100%;height:100%;font-size:26px;font-weight:800;font-stretch:112%;color:#6f7cc9}
.pic img,.cr img{width:100%;height:100%;object-fit:cover;display:block}
.pl{position:absolute;left:5px;bottom:5px;width:18px;height:18px;border-radius:5px;background:rgba(20,28,92,.85);display:grid;place-items:center}
.pl::after{content:"";border-left:6px solid #fff;border-top:4px solid transparent;border-bottom:4px solid transparent;margin-left:2px}
.end{display:grid;justify-items:center;gap:1px}
.end .stamp{width:50px;height:42px;font-size:19.5px}
.end .star{pointer-events:auto}
.label{font-weight:700;font-size:14.5px;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.track{position:relative;height:8px;margin:7px 0 6px;background:#e6e9f8;border-radius:2px}
.run{position:absolute;right:0;top:0;bottom:0;min-width:3px;border-radius:2px;background:var(--blue)}
.run.stopped{background:repeating-linear-gradient(90deg,#8d99dc 0 4px,transparent 4px 7px)}
.run.cut::before{content:"";position:absolute;left:5px;top:-2px;bottom:-2px;width:3px;background:#fff;transform:skewX(-18deg)}
.meta{display:flex;flex-wrap:wrap;gap:0 10px;font-size:12px;color:var(--soft);white-space:nowrap;overflow:hidden}
.meta b{color:var(--ink);font-weight:700}
.meta b,.meta .lib,.pace,.dy,.blk h4,.agk b{word-spacing:.14em}
.meta .lib{color:var(--ink);background:var(--mark);border-radius:3px;padding:0 5px;font-weight:700}
.star{width:34px;height:26px;display:grid;place-items:center;border:0;background:none;border-radius:7px;color:#7f89c4}
.star:hover{background:var(--mist);color:var(--blue)}
.star.on{color:var(--blue)}
.star.on path{fill:currentColor}
.locked .pic{filter:saturate(.6)}
.bar0{height:12px;max-width:100%;border-radius:3px;background:#cfd5f1;margin:3px 0 2px}
.lock{justify-self:end;font-size:11px;font-weight:750;background:var(--mark);color:var(--ink);border-radius:4px;padding:1px 5px;line-height:1.35}
.body{padding:0 16px 6px}
.blk{padding:13px 0 14px;border-top:1px solid var(--line)}
.blk h4{display:flex;align-items:center;gap:8px;margin:0 0 8px;font-size:14px;line-height:1.3;font-weight:750}
.blk h4 .r{margin-left:auto;white-space:nowrap}
.blk p{margin:0}
.pitch{color:var(--soft)}
.lnk{border:0;background:none;padding:3px 6px;margin:-3px -6px;color:var(--blue);font-weight:650;font-size:12.5px;border-radius:6px;display:inline-flex;align-items:center;gap:5px;text-decoration:none}
.lnk:hover{background:var(--mist);color:var(--ink)}
.go{display:flex;align-items:center;gap:12px;margin-top:10px;color:var(--soft);font-size:12.5px}
.strip{display:flex;gap:8px;overflow-x:auto;scrollbar-width:thin;scrollbar-color:var(--sky) transparent;padding-bottom:6px}
.cr{position:relative;flex:none;width:92px;height:118px;border:0;padding:0;border-radius:8px;overflow:hidden;background:var(--mist)}
.cr:hover{box-shadow:0 0 0 3px var(--blue)}
.dy{position:absolute;right:5px;bottom:5px;background:rgba(20,28,92,.85);color:#fff;border-radius:4px;padding:1px 5px;font-size:11px;font-weight:650;line-height:1.35}
.big{display:flex;align-items:center;gap:12px}
.big b{font-size:36px;line-height:1;font-weight:800;font-stretch:116%;letter-spacing:-.02em}
.big span{line-height:1.3;overflow-wrap:anywhere}
.big small{display:block;font-size:12px;color:var(--soft)}
.pace{font-size:12px;font-weight:700;border-radius:4px;padding:1px 6px;background:var(--mist);white-space:nowrap}
.pace.growing{background:var(--mark)}
.ages{display:flex;gap:2px;height:14px;margin:12px 0 7px}
.ages i{border-radius:3px;min-width:4px}
.scan{position:relative;overflow:hidden;display:flex;gap:2px;height:30px;margin:2px 0 10px;border-radius:5px}
.scan i{flex:3;background:#dfe4fa}
.scan i+i{flex:1}
.scan::after{content:"";position:absolute;top:0;bottom:0;left:0;width:64px;border-right:3px solid var(--blue);background:linear-gradient(90deg,transparent,rgba(36,56,180,.3));animation:sc 1.15s ease-in-out infinite alternate}
@keyframes sc{from{transform:translateX(-62px)}to{transform:translateX(352px)}}
.a3{background:#2438b4}.a2{background:#7d8ce0}.a1{background:#c3ccf5}
.agk{display:grid;grid-template-columns:repeat(3,auto);justify-content:space-between;gap:4px 12px;font-size:12px;color:var(--soft)}
.agk b{display:flex;align-items:center;gap:5px;font-size:14px;color:var(--ink)}
.agk i{width:9px;height:9px;border-radius:2px}
.who{margin-top:11px!important}
.who a{color:var(--blue);text-underline-offset:2px;overflow-wrap:anywhere}
.who a:hover{color:var(--ink)}
.trend{display:flex;align-items:center;gap:12px;margin-top:11px;color:var(--soft);font-size:12.5px}
.trend b{color:var(--ink)}
.aud{display:grid;grid-template-columns:repeat(7,1fr);gap:2px;align-items:end;height:52px;margin-top:12px}
.aud i{background:var(--blue);border-radius:3px 3px 0 0;min-height:2px}
.audk{display:grid;grid-template-columns:repeat(7,1fr);gap:2px;font-size:11px;color:var(--soft);text-align:center;border-top:1px solid var(--sky);padding-top:3px}
.facts{margin:0}
.facts div{display:flex;justify-content:space-between;gap:16px;padding:6px 0;border-bottom:1px solid var(--line)}
.facts div:last-child{border-bottom:0;padding-bottom:0}
.facts dt{color:var(--soft);flex:none}
.facts dd{margin:0;text-align:right;font-weight:650;overflow-wrap:anywhere}
.facts .hi{background:var(--mark);padding:1px 6px;margin-right:-2px}
.facts a{color:var(--blue);text-underline-offset:2px}
.facts a:hover{color:var(--ink)}
.quote{color:#333b74;white-space:pre-line;display:-webkit-box;-webkit-line-clamp:5;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.state{padding:8px 10px;border-radius:8px;background:#e4e8fb;display:flex;align-items:center;gap:9px}
.state.warn{background:#fff3d6;color:#5c4100;margin-bottom:10px!important}
.spin{width:14px;height:14px;flex:none;border-radius:50%;border:2.5px solid var(--sky);border-top-color:var(--blue);animation:sp .8s linear infinite}
@keyframes sp{to{transform:rotate(1turn)}}
.acts{display:flex;gap:8px;flex-wrap:wrap}
.btn{min-height:34px;display:inline-flex;align-items:center;justify-content:center;gap:7px;border:0;border-radius:8px;padding:0 12px;background:#fff;color:var(--ink);box-shadow:inset 0 0 0 1px #c3caee;font-weight:650;font-size:12.5px;text-decoration:none;white-space:nowrap}
.btn:hover{box-shadow:inset 0 0 0 2px var(--blue)}
.btn.on{background:var(--ink);color:#fff;box-shadow:none}
.btn.primary{background:var(--blue);color:#fff;box-shadow:none}
.btn.primary:hover{background:var(--ink)}
.btn[disabled]{opacity:.55;cursor:default}
.note2{display:grid;gap:8px}
.up{position:relative;overflow:hidden;background:var(--blue);color:#fff;padding:12px}
.up .card{position:relative;background:var(--blue);border-radius:10px;padding:14px}
.up h4{margin:0;font-size:22px;line-height:1.1;font-weight:800;font-stretch:115%;letter-spacing:-.01em}
.up p{margin:8px 0 14px}
.up p.bill{margin:12px 0 0;font-size:12px;color:#dfe4fa}
.up .btn{min-height:40px}
.up .btn.primary{background:var(--mark);color:var(--ink);font-size:13.5px;padding:0 16px}
.up .btn.primary:hover{background:#fff}
.up .btn.ghost{background:none;color:#fff;box-shadow:inset 0 0 0 1px rgba(255,255,255,.6)}
.up.flash .btn.primary{animation:fl 1.2s ease-out}
@keyframes fl{0%{box-shadow:0 0 0 0 rgba(230,251,60,.9)}100%{box-shadow:0 0 0 16px rgba(230,251,60,0)}}
.tail{padding:14px 16px 18px;font-size:12px;color:var(--soft)}
.foot{flex:none;display:flex;gap:8px;padding:10px 12px;border-top:1px solid var(--line);background:#fff}
.foot .btn{min-height:40px;font-size:13px}
.foot .primary,.foot .grow{flex:1 0 auto}
.empty{padding:32px 24px 24px;color:var(--soft);font-size:14px;max-width:400px}
.empty .btn{margin-top:14px}
.perm{flex:none;padding:10px 16px;background:#fff3d6;color:#5c4100;display:flex;gap:12px;align-items:center;justify-content:space-between}
.perm .btn{flex:none}
.disc{padding:16px;display:grid;gap:18px}
.disc h4{margin:0 0 8px;font-size:14px;font-weight:750}
.disc h3{margin:0;font-size:20px;line-height:1.15;font-weight:800;font-stretch:112%;letter-spacing:-.01em}
.set{display:grid;gap:10px;padding:12px;background:var(--mist);border-radius:12px}
.set>div{display:grid;grid-template-columns:88px 1fr;gap:8px;align-items:center}
.own{display:flex;gap:8px}
.side .open1{padding:22px 26px 26px;max-width:1100px;border-bottom:0}
.ttl{display:flex;align-items:flex-start;gap:18px;padding-bottom:16px}
.ttl .stamp{--r:4px;width:96px;height:80px;font-size:38px}
.ttl h2{margin:0;font-size:30px;line-height:1.08;font-weight:800;font-stretch:114%;letter-spacing:-.015em;overflow-wrap:anywhere}
.ttl p{margin:6px 0 0;color:var(--soft);font-size:14px}
.side .body{padding:0;columns:2 340px;column-gap:32px}
.side .blk{break-inside:avoid}
.side .blk.full{column-span:all}
.side .cr{width:132px;height:166px}
.side .quote{-webkit-line-clamp:12}
.viewer{position:fixed;inset:0;z-index:2147483001;background:rgba(12,17,58,.78);display:grid;place-items:center;padding:20px}
.sheet2{display:grid;grid-template-columns:minmax(0,440px) minmax(0,420px);max-height:calc(100vh - 40px);background:#fff;border-radius:16px;overflow:hidden}
.media{position:relative;background:#0c113a;display:grid;place-items:center;min-height:320px}
.media video,.media img{display:block;width:100%;height:100%;max-height:calc(100vh - 40px);object-fit:contain}
.txt{display:flex;flex-direction:column;gap:12px;padding:16px 18px;max-height:calc(100vh - 40px)}
.txt h3{margin:0;font-size:18px;font-weight:800;line-height:1.2;overflow-wrap:anywhere}
.txt .say{flex:1 1 auto;overflow:auto;white-space:pre-line;color:#333b74;overflow-wrap:anywhere;scrollbar-width:thin}
.txt .hd{display:flex;gap:6px;align-items:center}
.txt .hd .x{background:var(--mist);color:var(--ink)}
.txt .hd .x:hover{background:var(--sky)}
.txt .hd .x:last-child{margin-left:auto}
.toast{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:2147483002;background:var(--ink);color:#fff;border-radius:10px;padding:11px 16px;font-weight:600;box-shadow:0 0 0 1px rgba(255,255,255,.4),0 12px 30px rgba(20,28,92,.4);max-width:min(460px,90vw)}
@media(max-width:1100px){.wide .col{flex-basis:380px}.side .body{columns:1}}
@media(max-width:820px){.wide .side{display:none}.wide .col{flex:1}.sheet2{grid-template-columns:1fr;overflow:auto}.txt{max-height:none}}
`;

  const TICKET = BASE + `
:host{display:block;margin:8px 0 6px}
.tk{width:max-content;max-width:100%;border-radius:9px;background:#fff;box-shadow:0 0 0 1px #c3caee;overflow:hidden;font:500 12.5px/1 var(--f);color:var(--ink);font-variant-numeric:tabular-nums}
.tk.flash{animation:fl 1.4s ease-out}
@keyframes fl{0%{box-shadow:0 0 0 0 rgba(36,56,180,.6)}100%{box-shadow:0 0 0 14px rgba(36,56,180,0)}}
.tp{display:flex;align-items:center;gap:10px;width:100%;border:0;background:none;padding:6px 12px 6px 7px;text-align:left}
.tp:hover{background:#f4f6fe}
.tp:focus-visible,.ac button:focus-visible{outline-offset:-3px}
.stamp{width:42px;height:34px;font-size:16px;line-height:1}
.tx{display:grid;gap:5px}
.tx b{font-weight:750;font-size:13.5px}
.tx span{color:var(--soft);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.15}
.tx .lib{color:var(--ink);font-weight:700;word-spacing:.12em}
.ac{display:flex;flex-wrap:wrap;overflow:hidden;border-top:1.5px dashed #c3caee}
.ac button{flex:1 1 auto;display:flex;align-items:center;justify-content:center;gap:5px;height:31px;border:0;background:none;padding:0 9px;font-weight:600;font-size:12px;white-space:nowrap;color:#333b74}
.ac button{box-shadow:-1px -1px 0 var(--line)}
.ac button:hover{background:var(--mist);color:var(--ink)}
.ac button[disabled]{opacity:.6;cursor:default}
.ac .on{color:var(--blue)}
.ac .on path{fill:currentColor}
`;
  root.WOFStyle = { PANEL, TICKET };
})(self);
