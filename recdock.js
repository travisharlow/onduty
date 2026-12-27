/* Meeting recorder inside the app. It opens over the app on this same page, so Back can put it away without
   stopping it, and a bar at the bottom brings it back. Used by index.html and crew/index.html. */
(()=>{
const src=new URL('recorder.html?in=app',document.currentScript.src).href;
const css=document.createElement('style');
css.textContent=`#recDock{position:fixed;inset:0;width:100%;height:100%;border:0;z-index:40;background:#050f25}
#recDock.away{visibility:hidden;pointer-events:none}
#recBar{position:fixed;left:0;right:0;bottom:0;z-index:39;display:flex;align-items:center;gap:10px;width:100%;height:calc(56px + env(safe-area-inset-bottom));padding:0 16px env(safe-area-inset-bottom);border:0;border-top:2px solid #ffc83d;background:#bd1027;color:#fff;font:700 16px Inter,system-ui,sans-serif;text-align:left;cursor:pointer}
#recBar[hidden]{display:none}#recBar i{flex:none;width:12px;height:12px;border-radius:50%;background:#fff}#recBar.idle{background:#4a5f82}
#recBar span{flex:1;min-width:0}#recBar u{flex:none;text-decoration:none;border:1px solid #ffffffaa;border-radius:10px;padding:6px 12px}
#recBar:focus-visible{outline:3px solid #ffc83d;outline-offset:-5px}
.recbar #app,.recbar #chiefs{height:calc(100% - var(--rectop,0px) - 56px - env(safe-area-inset-bottom))!important}`;
document.head.append(css);
let f=null,bar=null,shown=false,st={on:false};
const time=s=>{s=Math.floor(s||0);const p=n=>String(n).padStart(2,'0'),h=Math.floor(s/3600);return(h?h+':'+p(Math.floor(s%3600/60)):p(Math.floor(s/60)))+':'+p(s%60)};
function draw(){const show=!shown&&st.on;bar.hidden=!show;document.body.classList.toggle('recbar',show);if(!show)return;
 bar.classList.toggle('idle',!!st.paused);bar.querySelector('span').textContent=(st.paused?'Paused ':st.deaf?'Not hearing words ':'Recording ')+time(st.secs)}
function build(){bar=document.createElement('button');bar.id='recBar';bar.type='button';bar.innerHTML='<i></i><span></span><u>Open</u>';bar.onclick=open;
 f=document.createElement('iframe');f.id='recDock';f.title='Meeting recorder';f.allow='microphone; clipboard-write; web-share; screen-wake-lock';f.src=src;document.body.append(f,bar)}
function open(){if(!f)build();if(shown)return;shown=true;f.classList.remove('away');try{history.pushState({rec:1},'')}catch(e){}draw();f.focus()}
function away(){if(!shown)return;shown=false;f.classList.add('away');f.blur();draw()}
/* Back in the recorder, or the phone's own back */
function back(){away();if(history.state&&history.state.rec)history.back()}
addEventListener('popstate',e=>{if(shown&&!(e.state&&e.state.rec))away()});
window.RecDock={open,back,state:s=>{st=s;if(bar)draw()}};
})();
