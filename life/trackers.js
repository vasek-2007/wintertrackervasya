// Adapted from the existing winter and study tracker applications. Both mount into shadow roots.
export function mountWinter(root, data, date, save) {
root.innerHTML = "<style>\n/* Same structure as before (top tabs, one column of cards). Only the look is new:\n   fixed satin / leopard / black-lace backdrop, frosted burgundy glass, thin serif headings. */\n:host{\n  --ink:#f6e8e4; --muted:#c9a7ad; --rose:#e6a6b2; --rose2:#c9748a; --gold:#e6c083; --golddim:#8f6f45;\n  --glass:rgba(36,5,17,.62); --glassline:rgba(226,160,172,.30); --deep:#14030a; --field:rgba(255,255,255,.06);\n  --m1:#5a4260; --m2:#86386c; --m3:#b8315e; --m4:#dca25c; --m5:#f4d58f;\n  --font-d:'Cormorant Garamond',Georgia,serif; --font-b:'Montserrat',system-ui,sans-serif;\n  color-scheme:dark;\n}\n*{box-sizing:border-box}\nhtml,:host{margin:0}\n:host{background:var(--deep);color:var(--ink);font-family:var(--font-b);font-size:15px;line-height:1.45;-webkit-text-size-adjust:100%}\nbutton,input,textarea{font:inherit;color:inherit}\n.bg{display:none;background:linear-gradient(180deg,#2a0612,#12030a)}\n.satin{position:absolute;inset:0;background:\n  radial-gradient(60% 38% at 72% 18%,rgba(160,32,66,.55),transparent 70%),\n  radial-gradient(55% 34% at 18% 62%,rgba(120,16,44,.60),transparent 70%),\n  radial-gradient(50% 30% at 80% 78%,rgba(140,24,56,.45),transparent 70%),\n  linear-gradient(118deg,transparent 18%,rgba(205,80,112,.16) 30%,transparent 38%,rgba(170,44,76,.18) 54%,transparent 64%,rgba(210,96,126,.13) 78%,transparent 88%),\n  linear-gradient(62deg,transparent 8%,rgba(0,0,0,.38) 28%,transparent 44%,rgba(0,0,0,.30) 68%,transparent 90%)}\n.app{position:relative;z-index:1;max-width:640px;margin:0 auto;padding:max(14px,env(safe-area-inset-top)) 16px 60px;display:flex;flex-direction:column;gap:14px}\nheader{padding:22px 4px 2px}\nh1{text-shadow:0 2px 14px rgba(0,0,0,.7);font-family:var(--font-d);font-style:italic;font-weight:500;font-size:clamp(46px,13vw,64px);line-height:.95;margin:0;\n  background:linear-gradient(180deg,#f9ebe3 10%,#c99a98 95%);-webkit-background-clip:text;background-clip:text;color:transparent;text-shadow:none}\n.sub{color:#e6cdd0;font-size:13px;margin-top:8px;letter-spacing:.04em}\nh2{font-family:var(--font-d);font-weight:500;font-size:26px;line-height:1.1;margin:0 0 14px;color:#fbeee8;text-wrap:balance}\nh2 small{font-family:var(--font-b);font-size:12px;color:var(--muted);font-weight:400}\nh3{font-family:var(--font-d);font-weight:500;font-size:20px;margin:16px 0 6px;color:var(--rose)}\nnav{position:sticky;top:0;z-index:5;background:rgba(20,3,10,.78);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);padding:10px 16px;margin:0 -16px;display:flex;gap:8px;overflow-x:auto;border-bottom:1px solid var(--glassline)}\nnav a{flex:0 0 auto;padding:9px 16px;border-radius:999px;text-decoration:none;color:var(--muted);font-size:13px;border:1px solid var(--glassline)}\nnav a:hover{border-color:var(--rose);color:var(--ink)}\nnav a[aria-current=\"page\"]{background:linear-gradient(145deg,#c4506f,#8d1f42);color:#fff3ec;border-color:#f2bcc6}\na:focus-visible,button:focus-visible,input:focus-visible,textarea:focus-visible{outline:2px solid var(--gold);outline-offset:2px}\n.card{background:var(--glass);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);border:1px solid var(--glassline);border-radius:28px;padding:20px}\n.demo{font-size:12px;color:var(--muted);padding:0 6px}\n.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(124px,1fr));gap:10px}\n.tile{background:var(--field);border:1px solid var(--glassline);border-radius:18px;padding:12px 14px;display:flex;flex-direction:column;gap:2px}\n.tile .k{font-size:12px;color:var(--muted)}\n.tile .v{font-family:var(--font-d);font-weight:500;font-size:28px;line-height:1.1;font-variant-numeric:tabular-nums}\n.tile .u{font-size:11px;color:var(--muted)}\n.prog{height:6px;border-radius:99px;background:rgba(255,255,255,.1);overflow:hidden;margin-top:8px}\n.prog i{display:block;height:100%;background:linear-gradient(90deg,#9e2549,#e08aa0);border-radius:99px}\n.prog i.met{background:linear-gradient(90deg,var(--golddim),var(--gold))}\n.macros{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:14px;font-size:12px;color:var(--muted)}\n.macros b{color:var(--ink);font-weight:500}\nfieldset{border:0;margin:0 0 20px;padding:0;min-width:0}\nlegend{font-family:var(--font-d);font-size:21px;padding:0;margin-bottom:10px;color:#fbeee8}\n.hint{font-size:12px;color:var(--muted);margin-top:6px}\n.row{display:flex;flex-wrap:wrap;gap:8px}\n.chip{border:1px solid var(--glassline);background:var(--field);border-radius:999px;padding:8px 14px;font-size:13px;cursor:pointer;min-height:38px;color:var(--ink)}\n.chip:hover{border-color:var(--rose)}\n.chip[aria-pressed=\"true\"]{background:linear-gradient(145deg,#c4506f,#8d1f42);border-color:#f2bcc6;color:#fff3ec}\n.scale{display:flex;gap:8px}\n.scale .chip{width:48px;height:48px;padding:0;border-radius:50%;font-family:var(--font-d);font-size:22px}\n.scale .chip[data-val=\"1\"][aria-pressed=\"true\"]{background:var(--m1)}\n.scale .chip[data-val=\"2\"][aria-pressed=\"true\"]{background:var(--m2)}\n.scale .chip[data-val=\"3\"][aria-pressed=\"true\"]{background:var(--m3)}\n.scale .chip[data-val=\"4\"][aria-pressed=\"true\"]{background:var(--m4);color:#2a0d19}\n.scale .chip[data-val=\"5\"][aria-pressed=\"true\"]{background:var(--m5);color:#2a0d19}\n.fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px}\nlabel.f{display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--muted)}\ninput[type=number],input[type=time],textarea{background:var(--field);border:1px solid var(--glassline);border-radius:14px;padding:11px 12px;width:100%;min-width:0}\ntextarea{resize:vertical;min-height:70px}\n::placeholder{color:#a88a92}\n.btn{border:1px solid #f2bcc6;background:linear-gradient(145deg,#c4506f,#8d1f42);color:#fff3ec;border-radius:999px;padding:13px 26px;font-weight:500;cursor:pointer}\n.btn.ghost{background:transparent;border-color:var(--glassline);padding:8px 16px;font-size:18px;line-height:1}\n.actions{display:flex;gap:12px;flex-wrap:wrap;align-items:center}\n.wl{display:flex;flex-direction:column;gap:6px;margin-top:10px}\n.wl div{display:flex;justify-content:space-between;align-items:center;gap:8px;background:var(--field);border-radius:14px;padding:9px 12px;font-size:13px}\n.wl .chip{min-height:30px;padding:4px 12px}\n.sel{display:flex;gap:8px;overflow-x:auto;padding-bottom:4px;margin-bottom:12px}\n.sel .chip{flex:0 0 auto}\n.cal-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px}\n.cal-head h2{margin:0;text-transform:capitalize}\n.cal{display:grid;grid-template-columns:repeat(7,1fr);gap:6px 3px}\n.cal .dw{font-size:11px;color:var(--muted);text-align:center}\n.cd{background:none;border:0;border-radius:12px;padding:3px 0;display:flex;flex-direction:column;align-items:center;gap:3px;min-height:54px}\nbutton.cd{cursor:pointer}\n.cd .n{font-size:11px;color:var(--muted)}\n.cd[aria-pressed=\"true\"]{background:rgba(255,255,255,.09);outline:1px solid var(--rose)}\n.cd.today .n{color:var(--gold);font-weight:600}\n.mk{width:30px;height:30px;border-radius:50%;border:1.3px solid rgba(240,200,206,.35);display:grid;place-items:center;font-size:13px;font-weight:500;color:#fff3ec}\n.mk.on{background:linear-gradient(145deg,#d9788f,#9e2549);border-color:#f2bcc6}\n.mk.half{background:linear-gradient(90deg,#c4506f 50%,transparent 50%);border-color:#f2bcc6}\n.mk.qi{background:var(--m5);border-color:transparent;color:#2a0d19}.mk.qa{background:var(--m3);border-color:transparent}.mk.qb{background:var(--m1);border-color:transparent;color:#d9c0d4}\n.mk.na{border-style:dashed;border-color:rgba(240,200,206,.2);color:var(--muted)}\n.mk.m1{background:var(--m1);border-color:transparent}.mk.m2{background:var(--m2);border-color:transparent}.mk.m3{background:var(--m3);border-color:transparent}\n.mk.m4{background:var(--m4);border-color:transparent;color:#2a0d19}.mk.m5{background:var(--m5);border-color:transparent;color:#2a0d19}\n.rg{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:conic-gradient(var(--c,#c9748a) calc(var(--p)*1%),rgba(255,255,255,.14) 0)}\n.rg span{width:22px;height:22px;border-radius:50%;background:#2a0914;display:grid;place-items:center;font-size:11px}\n.rg.full{--c:var(--gold)}\n.legend{display:flex;gap:14px;flex-wrap:wrap;font-size:12px;color:var(--muted);margin-top:14px;align-items:center}\n.legend span{display:inline-flex;align-items:center;gap:6px}\n.legend i{width:14px;height:14px;border-radius:50%;display:inline-block;border:1.3px solid rgba(240,200,206,.4)}\n.summary{margin-top:14px;font-size:14px}\ndl{display:grid;grid-template-columns:auto 1fr;gap:8px 14px;margin:0;font-size:14px}\ndt{color:var(--muted)}dd{margin:0}\nsvg.ch{width:100%;height:auto;display:block}\nsvg.ch text{fill:var(--muted);font-size:10px;font-family:var(--font-b)}\nsvg.ch .grid{stroke:rgba(255,255,255,.1);stroke-width:1}\nsvg.ch .goal{stroke:var(--gold);stroke-width:1.5;stroke-dasharray:4 3}\nsvg.ch .goaltxt{fill:var(--gold)}\n.cap{font-size:12px;color:var(--muted);margin-top:8px}\n.tablewrap{overflow-x:auto}\ntable{border-collapse:collapse;width:100%;font-size:14px;font-variant-numeric:tabular-nums}\nth,td{padding:9px 3px;text-align:center;font-size:13px;border-bottom:1px solid rgba(226,160,172,.16)}\nth:first-child,td:first-child{text-align:left;position:sticky;left:0;background:#240a14;padding-right:6px;white-space:nowrap}\nth{font-size:12px;color:var(--muted);font-weight:400}\ntd.ok{color:var(--gold);font-weight:700}\ntd.hf{color:var(--rose);font-weight:700}\ntd.no,td.na{color:#7a5160}\ntd.cnt{font-weight:600;white-space:nowrap}\n.hbar{display:grid;grid-template-columns:116px 1fr 84px;gap:8px;align-items:center;font-size:13px;margin-bottom:9px}\n.hbar .t{height:10px;border-radius:99px;background:rgba(255,255,255,.1);position:relative}\n.hbar .t i{display:block;height:100%;background:linear-gradient(90deg,#9e2549,#e08aa0);border-radius:99px}\n.hbar .t u{position:absolute;top:-4px;bottom:-4px;width:2px;background:var(--gold);border-radius:2px}\n.hbar span:last-child{text-align:right;color:var(--muted);font-variant-numeric:tabular-nums}\n.slots{display:flex;gap:10px;margin:2px 0 14px}\n.slot{width:46px;height:46px;border-radius:50%;border:1.5px dashed rgba(240,200,206,.45);display:grid;place-items:center;font-family:var(--font-d);font-size:22px}\n.slot.on{border:0;background:linear-gradient(145deg,#d9788f,#9e2549);color:#fff3ec}\n.verdict{font-family:var(--font-d);font-size:23px;line-height:1.2;margin-bottom:8px}\n.cmp{margin-bottom:22px}.cmp:last-child{margin-bottom:0}\n.cmp .q{font-family:var(--font-d);font-size:21px;margin-bottom:8px}\n.cmp .line{display:grid;grid-template-columns:116px 1fr;gap:10px;align-items:center;font-size:13px;margin-bottom:6px}\n.cmp .t{height:24px;border-radius:12px;background:rgba(255,255,255,.1);overflow:hidden;position:relative}\n.cmp .t i{display:block;height:100%;background:linear-gradient(90deg,#9e2549,#e08aa0)}\n.cmp .t i.hi{background:linear-gradient(90deg,var(--golddim),var(--gold))}\n.cmp .t b{position:absolute;left:10px;top:50%;transform:translateY(-50%);font-size:12px;font-weight:500;color:#fff;text-shadow:0 1px 3px #000}\n.cmp .ans{font-size:14px;margin-top:6px}\nul.pts{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px;font-size:14px}\nul.pts li{padding-left:22px;position:relative}\nul.pts li::before{content:\"✦\";position:absolute;left:0;color:var(--rose);font-size:12px;top:2px}\n.rep .tiles{margin-bottom:4px}\n.toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#7d1535;border:1px solid #f2bcc6;color:#fff3ec;padding:10px 18px;border-radius:999px;font-size:14px;opacity:0;pointer-events:none;transition:opacity .2s;z-index:20}\n.toast.on{opacity:1}\n@media (prefers-reduced-motion: reduce){.toast{transition:none}}\n@media (max-width:420px){.hbar{grid-template-columns:90px 1fr 70px}.cmp .line{grid-template-columns:98px 1fr}}\n</style>\n<div class=\"bg\" aria-hidden=\"true\">\n  <div class=\"satin\"></div>\n</div>\n\n<div class=\"app\">\n  <header>\n    <h1>Зимний трекер</h1>\n    <div class=\"sub\" id=\"today-label\"></div>\n  </header>\n  <div class=\"demo\" id=\"demoNote\">Черновик с примерными данными за 28.10–01.12. Настоящие появятся после подключения бота и репозитория.</div>\n  <nav id=\"tabs\" aria-label=\"Разделы\">\n    <a href=\"#today\" data-tab=\"today\">Сегодня</a>\n    <a href=\"#calendar\" data-tab=\"calendar\">Календарь</a>\n    <a href=\"#charts\" data-tab=\"charts\">Графики</a>\n    <a href=\"#habits\" data-tab=\"habits\">Привычки</a>\n    <a href=\"#workouts\" data-tab=\"workouts\">Тренировки</a>\n    <a href=\"#weight\" data-tab=\"weight\">Похудение</a>\n    <a href=\"#reports\" data-tab=\"reports\">Отчёты</a>\n  </nav>\n  <main id=\"view\"></main>\n</div>\n<div class=\"toast\" id=\"toast\" role=\"status\"></div>\n\n";
const document = {getElementById: id => root.getElementById(id), querySelector: q => root.querySelector(q),
querySelectorAll: q => root.querySelectorAll(q), addEventListener: (...args) => root.addEventListener(...args),
createElement: tag => root.ownerDocument.createElement(tag), createTextNode: text => root.ownerDocument.createTextNode(text)};

'use strict';
var TODAY=date, REAL=data.days;
var GOAL={kcal:1800,kcalTol:150,p:130,f:55,c:195,steps:8000,sleep:7,strength:3};
/* only the habits we agreed on */
var HROWS=[['vit','Витамины','Витамины','of'],['study','Учёба','Учёба','of'],['sleep','Сон 7 ч+','Сон','of'],['food','Питание записано','Питание','of'],['train','Тренировка','Тренировка','count'],['steps','Шаги 8000+','Шаги','count']];
var FEELINGS=['спокойно','радостно','вдохновение','нормально','тревожно','много переживала','раздражение','грусть','одиночество','апатия','устала'];
var DRIVERS=['учёба','люди','сон','погода','гормоны','ничего особенного'];
var STRENGTH={'ноги+ягодицы':['ноги','ягодицы'],'спина+грудь':['спина','грудь'],'фулбади':['ноги','ягодицы','спина','руки']};
var OTHER=['танцы','пилатес','акробатика'];
var CODE={'ноги+ягодицы':'Н','спина+грудь':'С','фулбади':'Ф','танцы':'Т','пилатес':'П','акробатика':'А'};
var GROUPS=['ноги','ягодицы','спина','грудь','руки','плечи','пресс'],OTHER_MUSC={'пилатес':['пресс']};
function musclesOf(w){var m=(STRENGTH[w.type]||OTHER_MUSC[w.type]||[]).slice();(w.muscles||[]).forEach(function(x){if(m.indexOf(x)<0)m.push(x)});return m}
var WFEEL=['легко','нормально','тяжело'];
var STUDY=[['attended','Была'],['missed','Нет'],['skip','Не надо']];
var STUDY_LABEL={done:'была',attended:'была',missed:'нет',skip:'не надо'};
var MONTHS=['январь','февраль','март','апрель','май','июнь','июль','август','сентябрь','октябрь','ноябрь','декабрь'];
var MONTHS_G=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
var DOW=['пн','вт','ср','чт','пт','сб','вс'];
var DOWFULL=['воскресенье','понедельник','вторник','среда','четверг','пятница','суббота'];

function pad(n){return n<10?'0'+n:''+n}
function ymd(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
function parse(s){var p=s.split('-');return new Date(+p[0],+p[1]-1,+p[2])}
function addDays(s,n){var d=parse(s);d.setDate(d.getDate()+n);return ymd(d)}
function short(s){var p=s.split('-');return p[2]+'.'+p[1]}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function avg(a){var v=a.filter(function(x){return x!=null});return v.length?v.reduce(function(s,x){return s+x},0)/v.length:null}
function f1(x){return x==null?'—':(Math.round(x*10)/10).toString().replace('.',',')}
function f0(x){return x==null?'—':Math.round(x).toLocaleString('ru-RU')}
function hm(h){if(h==null)return '—';var m=Math.round(h*60);return Math.floor(m/60)+' ч '+pad(m%60)+' мин'}
function tmin(t){var p=t.split(':');return (+p[0])*60+(+p[1])}
function hhmm(m){m=((Math.round(m)%1440)+1440)%1440;return pad(Math.floor(m/60))+':'+pad(m%60)}
function sleepHours(bed,wake){if(!bed||!wake)return null;return ((tmin(wake)-tmin(bed)+1440)%1440)/60}
function dow(s){return (parse(s).getDay()+6)%7}
function weekStart(s){return addDays(s,-dow(s))}
function plural(n,a,b,c){var m=n%100,k=n%10;return (m>10&&m<15)?c:k===1?a:(k>1&&k<5)?b:c}

/* ---------- demo data ---------- */
var DATA=data;
if(document.getElementById('demoNote'))document.getElementById('demoNote').hidden=true;
async function persist(){
  var ok=await save(DATA);
  toast(ok?'Сохранено':'Изменения в черновике');
}
function ensureToday(){if(!DATA.days[TODAY])DATA.days[TODAY]={workouts:[],feelings:[],drivers:[]};var g=DATA.days[TODAY];g.workouts=g.workouts||[];return g}
function G(d){return DATA.days[d]}
function dayList(n,end){var a=[];for(var i=n-1;i>=0;i--)a.push(addDays(end||TODAY,-i));return a}
function sessions(g){return (g&&g.workouts)||[]}
function strengthOf(g){return sessions(g).filter(function(w){return STRENGTH[w.type]})}

/* ---------- state ---------- */
var tab='today', calM={y:+TODAY.slice(0,4),m:+TODAY.slice(5,7)-1}, selDay=addDays(TODAY,-1), habKey='study', draftEmpty=true;

/* habit state: null (no data) | on | half | empty | na */
function hstate(g,key){
  if(!g)return null;
  if(key==='vit')return g.vitamins?'on':(g.mood!=null||g.sleepH!=null||g.study?'empty':null);
  if(key==='study'){var s=g.study;if(!s)return null;return (s==='done'||s==='attended')?'on':s==='skip'?'na':'empty'}
  if(key==='sleep'){if(g.sleepH==null)return null;return g.sleepH>=GOAL.sleep?'on':'empty'}
  if(key==='food'){return g.kcal!=null?'on':null}
  if(key==='train'){return sessions(g).length?'on':'empty'}
  if(key==='steps'){if(g.steps==null)return null;return g.steps>=GOAL.steps?'on':'empty'}
  return null;
}
function done(st){return st==='on'||st==='half'}
function eligible(st){return st==='on'||st==='half'||st==='empty'}

/* ---------- UI helpers ---------- */
function chips(group,items,sel,single){
  return items.map(function(x){var on=single?sel===x:(sel||[]).indexOf(x)>=0;
    return '<button type="button" class="chip" data-group="'+group+'" data-val="'+esc(x)+'" aria-pressed="'+on+'">'+esc(x)+'</button>'}).join('');
}
function scale(group,sel){
  return '<div class="scale" role="group" aria-label="'+group+'">'+[1,2,3,4,5].map(function(n){
    return '<button type="button" class="chip" data-group="'+group+'" data-val="'+n+'" aria-pressed="'+(sel===n)+'">'+n+'</button>'}).join('')+'</div>';
}
function progress(v,goal){var p=v==null?0:Math.min(100,v/goal*100);return '<div class="prog"><i class="'+(v!=null&&v>=goal?'met':'')+'" style="width:'+p+'%"></i></div>'}

/* ---------- generic month grid ---------- */
function calHead(y,m){return '<div class="cal-head"><button class="btn ghost" data-act="prev" aria-label="Предыдущий месяц">‹</button><h2>'+MONTHS[m]+' '+y+'</h2><button class="btn ghost" data-act="next" aria-label="Следующий месяц">›</button></div>'}
function monthGrid(y,m,cell,selectable){
  var lead=(new Date(y,m,1).getDay()+6)%7,dim=new Date(y,m+1,0).getDate(),h='<div class="cal">';
  DOW.forEach(function(d){h+='<div class="dw">'+d+'</div>'});
  for(var i=0;i<lead;i++)h+='<div></div>';
  for(var d=1;d<=dim;d++){
    var s=y+'-'+pad(m+1)+'-'+pad(d),g=G(s),cls='cd'+(s===TODAY?' today':''),inner='<span class="n">'+d+'</span>'+cell(s,g);
    h+=selectable?'<button type="button" class="'+cls+'" data-act="pick" data-d="'+s+'" aria-pressed="'+(s===selDay)+'" aria-label="'+d+' '+MONTHS_G[m]+'">'+inner+'</button>':'<div class="'+cls+'">'+inner+'</div>';
  }
  return h+'</div>';
}
function cellMood(s,g){return g&&g.mood?'<span class="mk m'+g.mood+'">'+g.mood+'</span>':'<span class="mk" style="visibility:hidden"></span>'}
function cellHabit(key){return function(s,g){
  var st=hstate(g,key);
  if(st==null||s>TODAY)return '<span class="mk" style="visibility:hidden"></span>';
  if(st==='na')return '<span class="mk na">–</span>';
  if(st==='on'){var t=key==='train'&&sessions(g)[0]?(CODE[sessions(g)[0].type]||'✓'):'✓';return '<span class="mk on">'+t+'</span>'}
  if(st==='half')return '<span class="mk half">✓</span>';
  return '<span class="mk"></span>';
}}
function cellAll(s,g){
  if(!g||s>TODAY)return '<span class="mk" style="visibility:hidden"></span>';
  var c=0,n=0;HROWS.forEach(function(r){if(r[3]!=='of')return;var st=hstate(g,r[0]);if(!eligible(st))return;n++;if(done(st))c++});
  if(!n)return '<span class="mk" style="visibility:hidden"></span>';
  var p=Math.round(c/n*100);
  return '<span class="rg'+(p===100?' full':'')+'" style="--p:'+p+'" title="'+c+' из '+n+'"><span>'+c+'</span></span>';
}
function cellTrain(s,g){
  var w=sessions(g);if(!g||s>TODAY)return '<span class="mk" style="visibility:hidden"></span>';
  if(!w.length)return '<span class="mk"></span>';
  return '<span class="mk on">'+(CODE[w[0].type]||'✓')+(w.length>1?'<sup style="font-size:8px">+</sup>':'')+'</span>';
}

/* ---------- strength analysis ---------- */
function weekSessions(ws){var n=0;for(var i=0;i<7;i++)n+=strengthOf(G(addDays(ws,i))).length;return n}
function coverage(days,end){var c={};GROUPS.forEach(function(x){c[x]=0});dayList(days,end).forEach(function(d){sessions(G(d)).forEach(function(w){musclesOf(w).forEach(function(x){c[x]++})})});return c}
function strengthInsight(){
  var ws=weekStart(TODAY),n=weekSessions(ws),left=6-dow(TODAY);
  var hist=[1,2,3,4].map(function(k){return weekSessions(addDays(ws,-7*k))});
  var a=avg(hist),need=GOAL.strength-n,cov=coverage(14),thisWeek;
  if(n>=GOAL.strength)thisWeek='Норма недели выполнена: '+n+' из '+GOAL.strength+'. Дальше по желанию, без счёта.';
  else if(need<=left+1)thisWeek='На этой неделе '+n+' из '+GOAL.strength+'. Осталось '+need+', дней до воскресенья '+(left+1)+' (с сегодняшним): успеваешь.';
  else thisWeek='На этой неделе '+n+' из '+GOAL.strength+'. До воскресенья норму уже не добрать, и это нормально: начни следующую неделю с тренировки.';
  var verdict=a<2?'Пока мало':a<2.7?'Немного не дотягиваешь до нормы':a<=3.5?'Достаточно, ты держишь норму':'Больше нормы, следи за восстановлением';
  var low=GROUPS.filter(function(x){return cov[x]<4});
  var covTxt=low.length?'За 2 недели реже всего: '+low.map(function(x){return x+' ('+cov[x]+')'}).join(', ')+'.':'За 2 недели все группы мышц получили нагрузку около 2 раз в неделю.';
  return {n:n,hist:hist,avg:a,thisWeek:thisWeek,verdict:verdict,cov:cov,covTxt:covTxt};
}

/* ---------- TODAY ---------- */
function weekStats(){
  var gs=dayList(7).map(G).filter(Boolean);
  var need=gs.filter(function(g){return g.study&&g.study!=='skip'}),ok=need.filter(function(g){return g.study==='done'||g.study==='attended'});
  return {mood:avg(gs.map(function(g){return g.mood})),sleep:avg(gs.map(function(g){return g.sleepH})),steps:avg(gs.map(function(g){return g.steps})),
    vit:gs.filter(function(g){return g.vitamins}).length,need:need.length,ok:ok.length,
    str:weekSessions(weekStart(TODAY))};
}
function viewToday(){
  var t=G(TODAY)||{},w=weekStats(),h='';
  h+='<section class="card"><h2>Последние 7 дней</h2><div class="tiles">'+
    '<div class="tile"><span class="k">Настроение</span><span class="v">'+f1(w.mood)+'</span><span class="u">из 5, в среднем</span></div>'+
    '<div class="tile"><span class="k">Сон</span><span class="v">'+f1(w.sleep)+'</span><span class="u">часов за ночь</span></div>'+
    '<div class="tile"><span class="k">Шаги</span><span class="v">'+f0(w.steps)+'</span><span class="u">в день</span></div>'+
    '<div class="tile"><span class="k">Учёба</span><span class="v">'+(w.need?w.ok+' из '+w.need:'—')+'</span><span class="u">в нужные дни</span></div>'+
    '<div class="tile"><span class="k">Витамины</span><span class="v">'+w.vit+' из 7</span><span class="u">дней</span></div>'+
    '<div class="tile"><span class="k">Силовые</span><span class="v">'+w.str+' из '+GOAL.strength+'</span><span class="u">на этой неделе</span></div>'+
    '</div></section>';
  var ok=t.kcal!=null&&Math.abs(t.kcal-GOAL.kcal)<=GOAL.kcalTol;
  h+='<section class="card"><h2>Сегодня</h2><div class="tiles">'+
    '<div class="tile"><span class="k">Шаги</span><span class="v">'+f0(t.steps)+'</span><span class="u">цель '+f0(GOAL.steps)+'</span>'+progress(t.steps,GOAL.steps)+'</div>'+
    '<div class="tile"><span class="k">Калории</span><span class="v">'+f0(t.kcal)+'</span><span class="u">'+(t.kcal==null?'цель '+f0(GOAL.kcal)+' ±'+GOAL.kcalTol:ok?'в цели ✓':'цель '+f0(GOAL.kcal)+' ±'+GOAL.kcalTol)+'</span>'+progress(t.kcal,GOAL.kcal)+'</div>'+
    '<div class="tile"><span class="k">Сон</span><span class="v">'+(t.sleepH==null?'—':f1(t.sleepH))+'</span><span class="u">часов, цель '+GOAL.sleep+'</span>'+progress(t.sleepH,GOAL.sleep)+'</div>'+
    '</div><div class="macros">'+
    [['Белки',t.p,GOAL.p],['Жиры',t.f,GOAL.f],['Углеводы',t.c,GOAL.c]].map(function(m){return '<div><span><b>'+m[0]+'</b> '+f0(m[1])+' / '+m[2]+' г</span>'+progress(m[1],m[2])+'</div>'}).join('')+'</div></section>';
  var stN={done:'была',attended:'была',missed:'нет',skip:'не надо'};
  var ws=sessions(t).map(function(x){return esc(x.type)+', '+x.min+' мин, '+esc(x.feel)}).join('<br>');
  var rows=[['Настроение',t.mood!=null?t.mood+' из 5':null],['Энергия',t.energy!=null?t.energy+' из 5':null],
    ['Что чувствовала',(t.feelings||[]).length?esc(t.feelings.join(', ')):null],['Что повлияло',(t.drivers||[]).length?esc(t.drivers.join(', ')):null],
    ['Сон',t.bed?esc(t.bed)+' – '+esc(t.wake):null],['Расход часов',t.burn!=null?f0(t.burn)+' ккал':null],['Вес',t.weight!=null?f1(t.weight)+' кг':null],
    ['Витамины',t.vitamins==null?null:(t.vitamins?'да':'нет')],['Учёба',t.study?stN[t.study]:null],['Тренировки',ws||null],['Заметка',t.note?esc(t.note):null]]
    .filter(function(r){return r[1]!=null});
  h+=editorCard(t);
  h+='<section class="card"><h2>Записано за сегодня</h2>'+(rows.length?rows.map(function(r){return '<div class="line"><span>'+r[0]+'</span><span>'+r[1]+'</span></div>'}).join(''):'<div class="cap">Пока ничего. Пришли данные боту в Telegram.</div>')+
    '</section>';
  return h;
}
function renderWlist(){
  var el=document.getElementById('wlist');if(!el)return;
  el.innerHTML=sessions(G(TODAY)).map(function(x,i){return '<div><span>Сегодня: '+esc(x.type)+', '+x.min+' мин, '+esc(x.feel)+'</span><button type="button" class="chip" data-act="delw" data-i="'+i+'">убрать</button></div>'}).join('');
}
function pressed(group){var b=document.querySelector('[data-group="'+group+'"][aria-pressed="true"]');return b?b.getAttribute('data-val'):null}
function pressedAll(group){return Array.prototype.map.call(document.querySelectorAll('[data-group="'+group+'"][aria-pressed="true"]'),function(b){return b.getAttribute('data-val')})}
function num(id){var v=document.getElementById(id).value;return v===''?null:+v}
function saveToday(){
  var g=ensureToday(),bed=document.getElementById('f-bed').value,wake=document.getElementById('f-wake').value,m=pressed('mood'),e=pressed('energy');
  g.mood=m?+m:null;g.energy=e?+e:null;g.feelings=pressedAll('feelings');g.drivers=pressedAll('drivers');g.note=document.getElementById('f-note').value;
  g.bed=bed;g.wake=wake;g.sleepH=sleepHours(bed,wake);g.rested=pressed('rested');
  g.steps=num('f-steps');g.kcal=num('f-kcal');g.p=num('f-p');g.f=num('f-f');g.c=num('f-c');
  if(g.study!==pressed('study'))delete g.study_src;g.study=pressed('study')||undefined;
  persist();render();
}

/* ---------- CALENDAR (mood) ---------- */
function cellDay(s,g){
  if(!g||s>TODAY)return '<span class="mk" style="visibility:hidden"></span>';
  var c=0,n=0;HROWS.forEach(function(r){if(r[3]!=='of')return;var st=hstate(g,r[0]);if(!eligible(st))return;n++;if(done(st))c++});
  if(!n)return '<span class="mk" style="visibility:hidden"></span>';
  var q=c===n?'qi':c/n>=0.5?'qa':'qb';
  return '<span class="mk '+q+'" title="'+c+' из '+n+'" style="font-size:11px">'+c+'/'+n+'</span>';
}
function viewCalendar(){
  var y=calM.y,m=calM.m;
  var h='<section class="card">'+calHead(y,m)+monthGrid(y,m,cellDay,true)+
    '<div class="legend"><span><i style="background:var(--m5)"></i>идеальный день</span><span><i style="background:var(--m3)"></i>средний</span><span><i style="background:var(--m1)"></i>плохой</span></div>'+
    '<div class="cap">Считаются привычки: витамины, учёба (в нужные дни), сон 7 ч+, питание. Идеальный день: сделано всё. Средний: не меньше половины. Плохой: меньше половины.</div></section>';
  h+='<section class="card"><h2>Настроение</h2>'+monthGrid(y,m,cellMood,false)+
    '<div class="legend">'+[1,2,3,4,5].map(function(n){return '<span><i style="background:var(--m'+n+')"></i>'+n+(n===1?' тяжело':n===5?' отлично':'')+'</span>'}).join('')+'</div></section>';
  return h+detail(selDay);
}
function detail(s){
  var g=G(s),t=parse(s),head=t.getDate()+' '+MONTHS_G[t.getMonth()]+', '+DOWFULL[t.getDay()];
  if(!g)return '<section class="card"><h2>'+head+'</h2><div class="cap">Нет записей за этот день.</div></section>';
  var w=sessions(g).map(function(x){return esc(x.type)+' '+x.min+' мин ('+esc(x.feel)+')'}).join(', ')||'нет';
  return '<section class="card"><h2>'+head+'</h2><dl>'+
    '<dt>Настроение</dt><dd>'+(g.mood||'—')+' из 5, энергия '+(g.energy||'—')+'</dd>'+
    '<dt>Чувствовала</dt><dd>'+esc((g.feelings||[]).join(', ')||'—')+'</dd>'+
    '<dt>Повлияло</dt><dd>'+esc((g.drivers||[]).join(', ')||'—')+'</dd>'+
    (g.note?'<dt>Заметка</dt><dd>'+esc(g.note)+'</dd>':'')+
    '<dt>Сон</dt><dd>'+hm(g.sleepH)+(g.bed?' ('+esc(g.bed)+' — '+esc(g.wake)+')':'')+'</dd>'+
    '<dt>Шаги</dt><dd>'+f0(g.steps)+'</dd>'+
    '<dt>Питание</dt><dd>'+f0(g.kcal)+' ккал, Б '+f0(g.p)+' / Ж '+f0(g.f)+' / У '+f0(g.c)+'</dd>'+
    '<dt>Витамины</dt><dd>'+(g.vitamins?'да':'нет')+'</dd>'+
    '<dt>Учёба</dt><dd>'+(STUDY_LABEL[g.study]||'—')+'</dd>'+
    '<dt>Тренировки</dt><dd>'+w+'</dd></dl></section>';
}

/* ---------- CHARTS ---------- */
function chart(o){
  var W=640,H=190,L=38,R=10,T=14,B=24,iw=W-L-R,ih=H-T-B,n=o.dates.length;
  var y=function(v){return T+ih-(v-o.min)/(o.max-o.min)*ih};
  var s='<svg class="ch" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(o.label)+'">';
  (o.ticks||[o.min,(o.min+o.max)/2,o.max]).forEach(function(tk){s+='<line class="grid" x1="'+L+'" x2="'+(W-R)+'" y1="'+y(tk)+'" y2="'+y(tk)+'"/><text x="'+(L-6)+'" y="'+(y(tk)+3)+'" text-anchor="end">'+(Math.round(tk*10)/10)+'</text>'});
  if(o.type==='bar'){
    var step=iw/n,bw=step*0.62;
    o.series[0].vals.forEach(function(v,i){
      if(v==null)return;
      var met=o.met?o.met(v):(o.goal!=null&&v>=o.goal);
      s+='<rect x="'+(L+step*i+(step-bw)/2)+'" y="'+y(v)+'" width="'+bw+'" height="'+(y(o.min)-y(v))+'" rx="3" fill="'+(met?'var(--gold)':'var(--rose2)')+'"><title>'+short(o.dates[i])+': '+f0(v)+'</title></rect>';
    });
  } else {
    o.series.forEach(function(se){
      var d='',pen=false,last=null;
      se.vals.forEach(function(v,i){if(v==null){pen=false;return}var x=L+iw/(n-1)*i;d+=(pen?'L':'M')+x.toFixed(1)+' '+y(v).toFixed(1)+' ';pen=true;last=[x,y(v)]});
      s+='<path d="'+d+'" fill="none" stroke="'+se.color+'" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>';
      se.vals.forEach(function(v,i){if(v!=null)s+='<circle cx="'+(L+iw/(n-1)*i).toFixed(1)+'" cy="'+y(v).toFixed(1)+'" r="2.4" fill="'+se.color+'"><title>'+short(o.dates[i])+': '+f1(v)+'</title></circle>'});
      if(last)s+='<circle cx="'+last[0].toFixed(1)+'" cy="'+last[1].toFixed(1)+'" r="4.5" fill="'+se.color+'" stroke="#2a0612" stroke-width="2"/>';
    });
  }
  if(o.band){s+='<rect x="'+L+'" y="'+y(o.band[1])+'" width="'+iw+'" height="'+(y(o.band[0])-y(o.band[1]))+'" fill="var(--gold)" opacity=".13"/><text class="goaltxt" x="'+(W-R)+'" y="'+(y(o.band[1])-4)+'" text-anchor="end">цель '+f0(o.mid)+' ±'+GOAL.kcalTol+'</text>'}
  else if(o.goal!=null){s+='<line class="goal" x1="'+L+'" x2="'+(W-R)+'" y1="'+y(o.goal)+'" y2="'+y(o.goal)+'"/><text class="goaltxt" x="'+(W-R)+'" y="'+(y(o.goal)-4)+'" text-anchor="end">цель '+f0(o.goal)+'</text>'}
  [0,Math.floor((n-1)/2),n-1].forEach(function(i){var x=o.type==='bar'?L+iw/n*(i+.5):L+iw/(n-1)*i;
    s+='<text x="'+x+'" y="'+(H-6)+'" text-anchor="'+(i===0?'start':i===n-1?'end':'middle')+'">'+short(o.dates[i])+'</text>'});
  return s+'</svg>';
}
function compare(q,yesName,noName,pred,include){
  var yes=[],no=[];
  Object.keys(DATA.days).forEach(function(d){var g=DATA.days[d];if(g.mood==null||!include(g))return;(pred(g)?yes:no).push(g.mood)});
  var ay=avg(yes),an=avg(no),big=ay!=null&&an!=null&&Math.abs(ay-an)>=0.3;
  var row=function(name,a,n,hi){return '<div class="line"><span>'+name+'<br><span class="cap">'+n+' '+plural(n,'день','дня','дней')+'</span></span><span class="t">'+(a==null?'':'<i class="'+(hi?'hi':'')+'" style="width:'+(a/5*100)+'%"></i><b>'+f1(a)+' из 5</b>')+'</span></div>'};
  var ans=(yes.length<5||no.length<5)?'Пока мало дней для сравнения.':!big?'Почти без разницы.':'В дни «'+(ay>an?yesName:noName)+'» настроение в среднем выше на '+f1(Math.abs(ay-an))+'.';
  return '<div class="cmp"><div class="q">'+q+'</div>'+row(yesName,ay,yes.length,big&&ay>an)+row(noName,an,no.length,big&&an>ay)+'<div class="ans">'+ans+'</div></div>';
}
function viewCharts(){
  var ds=dayList(21,addDays(TODAY,-1));
  var get=function(k){return ds.map(function(d){var g=G(d);return g&&g[k]!=null?g[k]:null})};
  var h='';
  h+='<section class="card"><h2>Настроение и энергия</h2>'+chart({type:'line',dates:ds,min:1,max:5,ticks:[1,2,3,4,5],label:'Настроение и энергия за 21 день',series:[{vals:get('mood'),color:'var(--gold)'},{vals:get('energy'),color:'var(--rose)'}]})+
    '<div class="legend"><span><i style="background:var(--gold)"></i>настроение</span><span><i style="background:var(--rose)"></i>энергия</span></div></section>';
  h+='<section class="card"><h2>Сон, часов</h2>'+chart({type:'bar',dates:ds,min:0,max:10,ticks:[0,5,10],goal:GOAL.sleep,label:'Сон за 21 день',series:[{vals:get('sleepH').map(function(v){return v==null?null:Math.round(v*10)/10})}]})+'<div class="cap">Золотым отмечены ночи, когда цель выполнена.</div></section>';
  h+='<section class="card"><h2>Шаги</h2>'+chart({type:'bar',dates:ds,min:0,max:14000,ticks:[0,7000,14000],goal:GOAL.steps,label:'Шаги за 21 день',series:[{vals:get('steps')}]})+'<div class="cap">Цель 8000 нужна в дни, когда куда-то выходишь.</div></section>';
  h+='<section class="card"><h2>Что влияет на настроение</h2><div class="cap" style="margin:-6px 0 16px">Средняя оценка настроения в дни с этим и без. Это наблюдение за твоими днями, а не доказательство причины.</div>'+
    compare('Сколько ты спала','спала 7 ч и больше','спала меньше 7 ч',function(g){return g.sleepH>=GOAL.sleep},function(g){return g.sleepH!=null})+
    compare('Была ли тренировка','была тренировка','не было',function(g){return sessions(g).length>0},function(){return true})+
    compare('Сколько ты прошла','8000 шагов и больше','меньше 8000',function(g){return g.steps>=GOAL.steps},function(g){return g.steps!=null})+'</section>';
  return h;
}

/* ---------- HABITS ---------- */
function tally(key,ds){var c=0,n=0;ds.forEach(function(d){var st=hstate(G(d),key);if(!eligible(st))return;n++;if(done(st))c++});return {c:c,n:n}}
function monthSummary(key,y,m){
  var dim=new Date(y,m+1,0).getDate(),ds=[];
  for(var d=1;d<=dim;d++){var s=y+'-'+pad(m+1)+'-'+pad(d);if(s<=TODAY&&G(s))ds.push(s)}
  if(!ds.length)return 'В этом месяце пока нет отметок.';
  var t=tally(key,ds);
  if(key==='study'){var c={done:0,attended:0,missed:0,skip:0};ds.forEach(function(s){var v=G(s).study;if(c[v]!==undefined)c[v]++});
    return 'Была '+(c.done+c.attended)+', нет '+c.missed+', не надо '+c.skip+'. Засчитано '+(c.done+c.attended)+' из '+t.n+' нужных дней.'}
  if(key==='train'){var st=0;ds.forEach(function(s){st+=strengthOf(G(s)).length});return 'Дней с тренировкой: '+t.c+', из них силовых тренировок: '+st+'. Норма: 3 силовых в неделю, остальное без счёта.'}
  if(key==='steps')return 'Дней с 8000+ шагов: '+t.c+' из '+t.n+'. Цель нужна только в дни, когда выходишь из дома.';
  return 'Выполнено '+t.c+' из '+t.n+' '+plural(t.n,'дня','дней','дней')+'.';
}
function viewHabits(){
  var y=calM.y,m=calM.m,ds=dayList(7),h='';
  h+='<section class="card"><h2>Неделя</h2><div class="tablewrap"><table><thead><tr><th></th>'+ds.map(function(d){return '<th>'+DOW[dow(d)]+'<br>'+short(d)+'</th>'}).join('')+'<th>Итого</th></tr></thead><tbody>';
  HROWS.forEach(function(r){
    var t=tally(r[0],ds);
    h+='<tr><td>'+r[1]+'</td>'+ds.map(function(d){var st=hstate(G(d),r[0]);if(st==null)return '<td></td>';
      return st==='na'?'<td class="na">–</td>':st==='half'?'<td class="hf">◐</td>':st==='on'?'<td class="ok">✓</td>':'<td class="no">·</td>'}).join('')+
      '<td class="cnt">'+(r[3]==='of'?t.c+' из '+t.n:t.c+' дн.')+'</td></tr>';
  });
  h+='</tbody></table></div><div class="cap">Прочерк у учёбы: в этот день она не нужна, такой день не считается. Тренировки и шаги считаются числом дней, без нормы.</div></section>';
  h+='<section class="card"><h2>Все привычки за месяц</h2>'+calHead(y,m)+monthGrid(y,m,cellAll,false)+
    '<div class="legend"><span>Число в кольце: сколько привычек выполнено в этот день. Золотое кольцо: все.</span></div>'+
    '<div class="cap">Считаются витамины, учёба (в нужные дни), сон и питание. Тренировки и шаги смотри в своих календарях.</div></section>';
  h+='<section class="card"><h2>Привычка по дням</h2><div class="sel" role="group" aria-label="Привычка">'+HROWS.map(function(r){return '<button type="button" class="chip" data-act="key" data-key="'+r[0]+'" aria-pressed="'+(r[0]===habKey)+'">'+r[2]+'</button>'}).join('')+'</div>'+
    calHead(y,m)+monthGrid(y,m,habKey==='train'?cellTrain:cellHabit(habKey),false)+
    '<div class="legend"><span><i style="background:#c4506f"></i>'+(habKey==='study'?'была':'выполнено')+'</span>'+
    (habKey==='study'?'<span><i style="border-style:dashed"></i>не надо</span><span><i></i>нет</span>':'<span><i></i>нет</span>')+
    (habKey==='train'?'<span>Н ноги+ягодицы · С спина+грудь · Ф фулбади · Т танцы · П пилатес · А акробатика</span>':'')+'</div>'+
    '<div class="summary">'+monthSummary(habKey,y,m)+'</div></section>';
  var d21=dayList(21,addDays(TODAY,-1));
  h+='<section class="card"><h2>За три недели</h2>'+HROWS.map(function(r){var t=tally(r[0],d21),base=r[3]==='of'?t.n:21,p=base?Math.round(t.c/base*100):0;
    return '<div class="hbar"><span>'+r[2]+'</span><span class="t"><i style="width:'+p+'%"></i></span><span>'+t.c+' из '+base+'</span></div>'}).join('')+'</section>';
  return h;
}

/* ---------- WORKOUTS ---------- */
function viewWorkouts(){
  var ins=strengthInsight(),y=calM.y,m=calM.m,ws=weekStart(TODAY);
  var slots='';for(var i=0;i<GOAL.strength;i++)slots+='<span class="slot'+(i<ins.n?' on':'')+'">'+(i<ins.n?'✓':i+1)+'</span>';
  var covBars=GROUPS.map(function(x){var c=ins.cov[x];return '<div class="hbar"><span>'+x+'</span><span class="t"><i style="width:'+Math.min(100,c/6*100)+'%"></i><u style="left:'+(4/6*100)+'%"></u></span><span>'+c+' '+plural(c,'раз','раза','раз')+'</span></div>'}).join('');
  var hist=[3,2,1,0].map(function(k){var s=addDays(ws,-7*k),c=weekSessions(s);return '<div class="hbar"><span>'+short(s)+(k===0?' (эта)':'')+'</span><span class="t"><i style="width:'+Math.min(100,c/5*100)+'%"></i><u style="left:'+(GOAL.strength/5*100)+'%"></u></span><span>'+c+' из '+GOAL.strength+'</span></div>'}).join('');
  var all=[];Object.keys(DATA.days).sort().forEach(function(d){sessions(DATA.days[d]).forEach(function(w){all.push({d:d,type:w.type,min:w.min,feel:w.feel})})});
  var by={};Object.keys(STRENGTH).concat(OTHER).forEach(function(k){by[k]={n:0,min:0}});
  dayList(30).forEach(function(d){sessions(G(d)).forEach(function(w){var b=by[w.type];if(b){b.n++;b.min+=(+w.min||0)}})});
  var mx=Math.max.apply(null,Object.keys(by).map(function(k){return by[k].min}).concat([1]));
  var stM=0,dM=0,dim=new Date(y,m+1,0).getDate();
  for(var d=1;d<=dim;d++){var s=y+'-'+pad(m+1)+'-'+pad(d);if(s<=TODAY&&G(s)){stM+=strengthOf(G(s)).length;if(sessions(G(s)).length)dM++}}
  var h='<section class="card"><h2>Силовые на этой неделе</h2><div class="slots">'+slots+'</div><div class="verdict">'+ins.verdict+'</div><div>'+ins.thisWeek+'</div>'+
    '<div class="cap">В среднем '+f1(ins.avg)+' в неделю за последние 4 недели при норме '+GOAL.strength+'. Остальные тренировки без счёта.</div></section>';
  h+='<section class="card"><h2>Календарь тренировок</h2>'+calHead(y,m)+monthGrid(y,m,cellTrain,false)+
    '<div class="legend"><span>Н ноги+ягодицы · С спина+грудь · Ф фулбади · Т танцы · П пилатес · А акробатика</span></div>'+
    '<div class="summary">В месяце: тренировочных дней '+dM+', силовых '+stM+'.</div></section>';
  h+='<section class="card"><h2>Группы мышц за 14 дней</h2>'+covBars+'<div class="cap">Золотая черта: ориентир около 2 раз в неделю, то есть 4 за две недели. '+ins.covTxt+'</div></section>';
  h+='<section class="card"><h2>Последние 4 недели</h2>'+hist+'<div class="cap">Золотая черта: норма 3 силовых.</div></section>';
  h+='<section class="card"><h2>По видам за 30 дней</h2>'+Object.keys(by).map(function(k){return '<div class="hbar"><span>'+esc(k)+'</span><span class="t"><i style="width:'+(by[k].min/mx*100)+'%"></i></span><span>'+by[k].min+' мин, '+by[k].n+'×</span></div>'}).join('')+'</section>';
  h+='<section class="card"><h2>Последние</h2><div class="wl" style="margin-top:0">'+(all.length?all.slice(-10).reverse().map(function(w){return '<div><span>'+short(w.d)+' · '+esc(w.type)+'</span><span>'+w.min+' мин, '+esc(w.feel)+'</span></div>'}).join(''):'<div>Пока нет тренировок.</div>')+'</div></section>';
  return h;
}

/* ---------- REPORTS ---------- */
function agg(ds){
  var gs=ds.map(G).filter(Boolean),A={n:gs.length,gs:gs,ds:ds};
  var col=function(f){return gs.map(f)};
  A.mood=avg(col(function(g){return g.mood}));A.energy=avg(col(function(g){return g.energy}));
  A.sleep=avg(col(function(g){return g.sleepH}));
  A.sleepN=gs.filter(function(g){return g.sleepH!=null}).length;A.nights7=gs.filter(function(g){return g.sleepH!=null&&g.sleepH>=GOAL.sleep}).length;
  A.bed=avg(gs.filter(function(g){return g.bed}).map(function(g){var m=tmin(g.bed);return m<720?m+1440:m}));
  A.steps=avg(col(function(g){return g.steps}));A.stepsN=gs.filter(function(g){return g.steps!=null}).length;A.steps8=gs.filter(function(g){return g.steps!=null&&g.steps>=GOAL.steps}).length;
  A.lowK=gs.filter(function(g){return g.kcal!=null&&g.kcal<1450}).length;A.kcal=avg(col(function(g){return g.kcal}));A.kcalN=gs.filter(function(g){return g.kcal!=null}).length;A.kcalOk=gs.filter(function(g){return g.kcal!=null&&Math.abs(g.kcal-GOAL.kcal)<=GOAL.kcalTol}).length;
  A.prot=avg(col(function(g){return g.p}));A.fat=avg(col(function(g){return g.f}));A.carb=avg(col(function(g){return g.c}));
  A.vit=gs.filter(function(g){return g.vitamins}).length;
  A.sd=0;A.sa=gs.filter(function(g){return g.study==='attended'||g.study==='done'}).length;A.sm=gs.filter(function(g){return g.study==='missed'}).length;A.sNeed=A.sd+A.sa+A.sm;
  A.str=0;A.oth=0;A.cov={};GROUPS.forEach(function(x){A.cov[x]=0});
  gs.forEach(function(g){strengthOf(g).forEach(function(){A.str++});sessions(g).forEach(function(w){musclesOf(w).forEach(function(x){A.cov[x]++});if(!STRENGTH[w.type])A.oth++})});
  var run=0;A.lowRun=0;ds.forEach(function(d){var g=G(d);if(g&&g.mood!=null&&g.mood<=2){run++;if(run>A.lowRun)A.lowRun=run}else run=0});
  var fr={};gs.forEach(function(g){(g.feelings||[]).forEach(function(x){fr[x]=(fr[x]||0)+1})});
  A.feel=Object.keys(fr).sort(function(a,b){return fr[b]-fr[a]}).slice(0,3).map(function(k){return {k:k,n:fr[k]}});
  return A;
}
function cmpMood(gs,pred,incl,minN){
  var y=[],n=[];gs.forEach(function(g){if(g.mood==null||!incl(g))return;(pred(g)?y:n).push(g.mood)});
  if(y.length<minN||n.length<minN)return null;return {ay:avg(y),an:avg(n),d:avg(y)-avg(n)};
}
function observations(A,minN){
  var o=[],c;
  c=cmpMood(A.gs,function(g){return g.sleepH>=GOAL.sleep},function(g){return g.sleepH!=null},minN);
  if(c&&Math.abs(c.d)>=.5)o.push('В дни со сном от 7 часов настроение в среднем '+f1(c.ay)+', а при более коротком сне '+f1(c.an)+'.');
  c=cmpMood(A.gs,function(g){return sessions(g).length>0},function(){return true},minN);
  if(c&&Math.abs(c.d)>=.5)o.push('В дни с тренировкой настроение '+f1(c.ay)+', в дни без неё '+f1(c.an)+'.');
  c=cmpMood(A.gs,function(g){return g.steps>=GOAL.steps},function(g){return g.steps!=null},minN);
  if(c&&Math.abs(c.d)>=.5)o.push('В дни с 8000+ шагов настроение '+f1(c.ay)+', при меньшем числе шагов '+f1(c.an)+'.');
  if(A.feel.length)o.push('Чаще всего ты отмечала: '+A.feel.map(function(f){return f.k+' ('+f.n+')'}).join(', ')+'.');
  return o;
}
function advice(A,ctx){
  var a=[];
  if(A.lowK>=1||(A.kcalN>=2&&A.kcal<1550))a.unshift('Так нельзя, ты ела слишком мало: '+(A.lowK?A.lowK+' '+plural(A.lowK,'день','дня','дней')+' ниже 1450 ккал, это меньше твоего базового обмена, ':'')+'в среднем '+f0(A.kcal)+'. Лишний дефицит не ускоряет похудение, а забирает мышцы, силы и настроение и заканчивается срывом. Ешь в свои 1800 ± 150, дефицит и так получается за счёт движения.');
  if(ctx.week&&A.str<GOAL.strength){
    var zero=GROUPS.filter(function(x){return A.cov[x]===0}),map={'ноги':'ноги+ягодицы','ягодицы':'ноги+ягодицы','спина':'спина+грудь','грудь':'спина+грудь','руки':'фулбади','плечи':'фулбади','пресс':'пилатес'},sug=[];
    zero.forEach(function(x){if(sug.indexOf(map[x])<0)sug.push(map[x])});
    if(!sug.length)sug=['ноги+ягодицы','спина+грудь','фулбади'];
    a.push('Силовых '+A.str+' из '+GOAL.strength+'. Запланируй на следующую неделю: '+sug.slice(0,GOAL.strength-A.str||1).join(', ')+'.');
  }
  if(!ctx.week&&ctx.weeksN&&ctx.weeksOk<ctx.weeksN)a.push('Норму в 3 силовых ты выполнила в '+ctx.weeksOk+' из '+ctx.weeksN+' недель. Выбери заранее три фиксированных дня для зала и считай их встречами, которые не переносятся.');
  if(A.sleepN>=3&&A.sleep<GOAL.sleep&&A.bed!=null)a.push('Спишь в среднем '+f1(A.sleep)+' ч, ложишься около '+hhmm(A.bed)+'. Попробуй ложиться на 30 минут раньше, около '+hhmm(A.bed-30)+'.');
  if(A.prot!=null&&A.prot<GOAL.p*0.9)a.push('Белка в среднем '+f0(A.prot)+' г при цели '+GOAL.p+'. Добавь белковый завтрак или перекус.');
  if(A.kcalN>=3&&A.kcalOk/A.kcalN<0.5){
    if(A.kcal>GOAL.kcal+GOAL.kcalTol)a.push('Калории чаще выше цели: в среднем '+f0(A.kcal)+'. Начни с самого калорийного приёма пищи и поменяй в нём одну вещь.');
    else if(A.kcal<GOAL.kcal-GOAL.kcalTol)a.push('Калории чаще ниже цели: в среднем '+f0(A.kcal)+'. Слишком мало еды тоже снижает энергию и настроение, добавь плотный перекус.');
    else a.push('Среднее по калориям в цели ('+f0(A.kcal)+'), но день ото дня сильно скачет. Попробуй выровнять завтрак и обед.');
  }
  if(A.lowRun>=3)a.push('Было '+A.lowRun+' дня подряд с настроением 1–2. Если такие стретчи повторяются или тянутся, поговори с близким человеком или специалистом, а не держи это в одиночку.');
  if(!a.length)a.push('Всё держится в норме, ничего менять не нужно. Просто продолжай.');
  return a.slice(0,3);
}
function tilesFor(A,P,tgt){
  var d=function(cur,prev,u){return prev==null?'':'было '+f1(prev)+u};
  return '<div class="tiles">'+
    '<div class="tile"><span class="k">Настроение</span><span class="v">'+f1(A.mood)+'</span><span class="u">'+(P?d(A.mood,P.mood,''):'из 5')+'</span></div>'+
    '<div class="tile"><span class="k">Сон</span><span class="v">'+f1(A.sleep)+'</span><span class="u">ч, '+A.nights7+' из '+A.sleepN+' ночей от 7</span></div>'+
    '<div class="tile"><span class="k">Шаги в среднем</span><span class="v">'+f0(A.steps)+'</span><span class="u">в день, '+A.steps8+' дн. с 8000+</span></div>'+
    '<div class="tile"><span class="k">Калорийность</span><span class="v">'+f0(A.kcal)+'</span><span class="u">ккал в день, Б '+f0(A.prot)+' / Ж '+f0(A.fat)+' / У '+f0(A.carb)+'</span></div>'+
    '<div class="tile"><span class="k">Учёба</span><span class="v">'+(A.sNeed?(A.sd+A.sa)+' из '+A.sNeed:'—')+'</span><span class="u">'+A.sa+' была, '+A.sm+' нет</span></div>'+
    '<div class="tile"><span class="k">Силовые</span><span class="v">'+A.str+(tgt?' из '+tgt:'')+'</span><span class="u">'+A.oth+' других тренировок</span></div></div>';
}
function list(items){return '<ul class="pts">'+items.map(function(x){return '<li>'+esc(x)+'</li>'}).join('')+'</ul>'}
function weekReport(ws,partial){
  var ds=[];for(var i=0;i<7;i++){var s=addDays(ws,i);if(s<=TODAY)ds.push(s)}
  var A=agg(ds),P=agg([0,1,2,3,4,5,6].map(function(i){return addDays(ws,i-7)}));
  var obs=observations(A,2),adv=advice(A,{week:!partial||ds.length===7});
  return '<section class="card rep"><h2>Неделя '+short(ws)+'–'+short(addDays(ws,6))+(partial?' <small>идёт, итоги по '+ds.length+' '+plural(ds.length,'дню','дням','дням')+'</small>':'')+'</h2>'+
    tilesFor(A,P,GOAL.strength)+
    '<h3>Что заметила</h3>'+(obs.length?list(obs):'<div class="cap">Данных пока мало для выводов.</div>')+
    '<h3>Что попробовать на следующей неделе</h3>'+list(adv)+'</section>';
}
function monthReport(y,m){
  var dim=new Date(y,m+1,0).getDate(),ds=[];
  for(var d=1;d<=dim;d++){var s=y+'-'+pad(m+1)+'-'+pad(d);if(s<=TODAY)ds.push(s)}
  var A=agg(ds),pm=m===0?11:m-1,py=m===0?y-1:y,pd=[];
  for(var j=1;j<=new Date(py,pm+1,0).getDate();j++)pd.push(py+'-'+pad(pm+1)+'-'+pad(j));
  var P=agg(pd);
  var wsList=[],first=ds[0],w0=weekStart(first);
  for(var w=w0;w<=ds[ds.length-1];w=addDays(w,7))wsList.push(w);
  var weeksN=0,weeksOk=0,rows='';
  wsList.forEach(function(ws){
    var inM=[];for(var i=0;i<7;i++){var s=addDays(ws,i);if(s>=ds[0]&&s<=ds[ds.length-1])inM.push(s)}
    var a=agg(inM),full=inM.length===7;
    if(full){weeksN++;if(a.str>=GOAL.strength)weeksOk++}
    rows+='<tr><td>'+short(inM[0])+'–'+short(inM[inM.length-1])+(full?'':' *')+'</td><td>'+a.str+'</td><td>'+f1(a.mood)+'</td><td>'+f1(a.sleep)+'</td><td>'+f0(a.steps)+'</td></tr>';
  });
  var obs=observations(A,5),adv=advice(A,{week:false,weeksN:weeksN,weeksOk:weeksOk});
  var full=ds.length===dim;
  return '<section class="card rep"><h2>'+MONTHS[m].charAt(0).toUpperCase()+MONTHS[m].slice(1)+' '+y+(full?'':' <small>идёт</small>')+'</h2>'+
    tilesFor(A,P,null)+
    '<h3>Недели</h3><div class="tablewrap"><table><thead><tr><th>Неделя</th><th>Силовых</th><th>Настр.</th><th>Сон, ч</th><th>Шаги</th></tr></thead><tbody>'+rows+'</tbody></table></div>'+
    '<div class="cap">Силовая норма выполнена в '+weeksOk+' из '+weeksN+' полных недель. * неполная неделя.</div>'+
    '<h3>Что заметила</h3>'+(obs.length?list(obs):'<div class="cap">Данных пока мало для выводов.</div>')+
    '<h3>Что попробовать в следующем месяце</h3>'+list(adv)+'</section>';
}
function viewReports(){
  var td=parse(TODAY),lm=td.getMonth()===0?11:td.getMonth()-1,ly=td.getMonth()===0?td.getFullYear()-1:td.getFullYear();
  return '<section class="card"><h2>Отчёты</h2><div>Каждое воскресенье вечером я буду присылать итоги недели, а в последний день месяца отчёт за месяц с советами. Здесь они считаются по твоим данным в любой момент, и такие же приходят тебе в Telegram.</div></section>'+
    weekReport(weekStart(TODAY),true)+weekReport(addDays(weekStart(TODAY),-7),false)+monthReport(ly,lm);
}

/* ---------- WEIGHT ---------- */
var BODY={h:173,age:20};
function bmr(w){return 1444+10*(w-74.6)} /* базовый обмен по InBody, поправка 10 ккал на кг */
function weightDays(){return Object.keys(DATA.days).filter(function(d){return DATA.days[d].weight!=null&&d<=TODAY}).sort()}
function wAvg(end,n){var a=[];for(var i=0;i<n;i++){var g=G(addDays(end,-i));if(g&&g.weight!=null)a.push(g.weight)}return avg(a)}
function weightAnalysis(){
  var wd=weightDays(),r={wd:wd,n:wd.length};
  if(!wd.length)return r;
  r.last=G(wd[wd.length-1]).weight;r.lastD=wd[wd.length-1];r.first=G(wd[0]).weight;
  r.a1=wAvg(TODAY,7);r.a0=wAvg(addDays(TODAY,-7),7);
  if(r.a1!=null&&r.a0!=null){r.rate=r.a1-r.a0;r.rateKind='неделя к неделе'}
  else if(wd.length>=2&&daysBetween(wd[0],wd[wd.length-1])>=5){r.rate=(r.last-r.first)/daysBetween(wd[0],wd[wd.length-1])*7;r.rateKind='предварительно'}
  var ds=dayList(7,TODAY).filter(function(d){var g=G(d);return g&&g.kcal!=null&&g.burn!=null});
  r.bn=ds.length;
  if(ds.length>=3){
    var bw=r.a1!=null?r.a1:r.last,b=bmr(bw);
    r.bmr=b;r.inT=avg(ds.map(function(d){return G(d).kcal}));r.burnT=avg(ds.map(function(d){return G(d).burn}));
    r.out=b+r.burnT;r.def=r.out-r.inT;r.expKg=-r.def*7/7700;
  }
  return r;
}
function nextGoalDate(){var p=parse(TODAY),t=new Date(p.getFullYear(),p.getMonth()+1,1);if((t-p)/864e5<7)t=new Date(p.getFullYear(),p.getMonth()+2,1);return ymd(t)}
function daysBetween(a,b){return Math.round((parse(b)-parse(a))/864e5)}
function weightVerdict(r){
  if(r.rate==null&&r.def==null)return ['Пока мало данных','Нужно хотя бы два взвешивания с промежутком от 5 дней и записи еды и расхода за несколько дней. Взвешивайся в одно время, лучше утром.'];
  var t=[],head;
  if(r.rate!=null){
    var q=r.rate,pre=r.rateKind==='предварительно'?' (оценка по ранним данным)':'';
    if(q<=-1.0)head='Худеешь слишком быстро';
    else if(q<=-0.2)head='Двигаешься правильно';
    else if(q<0.2)head='Вес стоит на месте';
    else head='Вес растёт';
    t.push('Изменение веса: '+(q>0?'+':'−')+f1(Math.abs(q))+' кг в неделю'+pre+'.');
  } else head='Вес пока не оценить';
  if(r.def!=null){
    t.push('Из еды и расхода получается '+(r.def>=0?'дефицит':'профицит')+' около '+f0(Math.abs(r.def))+' ккал в день, это примерно '+f1(Math.abs(r.expKg))+' кг в неделю.');
    if(r.def<150&&(r.rate==null||r.rate>-0.2))t.push('Дефицит маленький. Чтобы вес пошёл вниз, нужно либо больше шагов и тренировок, либо чуть меньше еды, но не ниже 1650.');
    else if(r.def>800)t.push('Дефицит большой. Так можно потерять мышцы и сорваться, лучше поднять еду ближе к 1800.');
    else if(r.def>=300)t.push('Такой дефицит спокойный и устойчивый.');
    if(r.rate!=null&&r.def>=300&&r.rate>-0.1)t.push('Вес не снижается, хотя по расчёту должен. Частые причины: недоучтённая еда (соусы, масло, перекусы), вода и цикл. Смотри на среднюю за неделю, а не на отдельные дни.');
  }
  return [head,t.join(' ')];
}
function foodCard(){
  var ds=dayList(21,TODAY),get=function(k){return ds.map(function(d){var g=G(d);return g&&g[k]!=null?g[k]:null})};
  var w7=dayList(7,TODAY).map(G).filter(function(g){return g&&g.kcal!=null});
  var h='<section class="card"><h2>Калорийность</h2>'+chart({type:'bar',dates:ds,min:0,max:2400,ticks:[0,1200,2400],band:[GOAL.kcal-GOAL.kcalTol,GOAL.kcal+GOAL.kcalTol],mid:GOAL.kcal,
    met:function(v){return Math.abs(v-GOAL.kcal)<=GOAL.kcalTol},label:'Калории за 21 день',series:[{vals:get('kcal')}]})+
    '<div class="cap">Золотым отмечены дни в пределах 1800 ± 150 ккал. В привычках питание считается просто по факту записи.</div></section>';
  var ink=w7.length?avg(w7.map(function(g){return g.kcal})):null,hit=w7.filter(function(g){return Math.abs(g.kcal-GOAL.kcal)<=GOAL.kcalTol}).length;
  var mac=[['Белки','p',GOAL.p],['Жиры','f',GOAL.f],['Углеводы','c',GOAL.c]].map(function(m){
    var v=avg(w7.filter(function(g){return g[m[1]]!=null}).map(function(g){return g[m[1]]}));
    return '<div><span><b>'+m[0]+'</b> '+f0(v)+' / '+m[2]+' г</span>'+progress(v,m[2])+'</div>'}).join('');
  h+='<section class="card"><h2>КБЖУ за 7 дней</h2><div class="tiles">'+
    '<div class="tile"><span class="k">Калории в среднем</span><span class="v">'+f0(ink)+'</span><span class="u">цель '+f0(GOAL.kcal)+' ± '+GOAL.kcalTol+'</span></div>'+
    '<div class="tile"><span class="k">Дней в цели</span><span class="v">'+hit+' из '+w7.length+'</span><span class="u">по калориям</span></div></div>'+
    '<div class="macros">'+mac+'</div><div class="cap">Среднее за дни с записью. Цель: Б '+GOAL.p+' / Ж '+GOAL.f+' / У '+GOAL.c+' г.</div></section>';
  return h;
}

function viewWeight(){
  var r=weightAnalysis();
  if(!r.n)return '<section class="card"><h2>Похудение</h2><div class="cap">Вес пока не записан. Напиши боту «вес 72.0», когда взвесишься. Рост 173 см, последний замер InBody: 74,6 кг.</div></section>'+foodCard();
  var vd=weightVerdict(r),ds=dayList(42,TODAY),raw=ds.map(function(d){var g=G(d);return g&&g.weight!=null?g.weight:null}),
      sm=ds.map(function(d){return wAvg(d,7)});
  var all=raw.concat(sm).filter(function(x){return x!=null}),mn=Math.floor(Math.min.apply(null,all)-0.5),mx=Math.ceil(Math.max.apply(null,all)+0.5);
  var h='<section class="card"><h2>Похудение</h2><h3>'+esc(vd[0])+'</h3><div>'+esc(vd[1])+'</div></section>';
  h+='<section class="card"><h2>Цифры</h2><div class="tiles">'+
    '<div class="tile"><span class="k">Сейчас</span><span class="v">'+f1(r.last)+'</span><span class="u">кг, '+short(r.lastD)+'</span></div>'+
    '<div class="tile"><span class="k">Средняя за 7 дней</span><span class="v">'+f1(r.a1)+'</span><span class="u">кг</span></div>'+
    '<div class="tile"><span class="k">С начала</span><span class="v">'+(r.first-r.last>0?'−':'+')+f1(Math.abs(r.first-r.last))+'</span><span class="u">кг</span></div>'+
    (r.def!=null?'<div class="tile"><span class="k">Дефицит в день</span><span class="v">'+f0(r.def)+'</span><span class="u">ккал, за 7 дней</span></div>':'')+'</div></section>';
  h+='<section class="card"><h2>Вес за 6 недель</h2>'+chart({dates:ds,min:mn,max:mx,ticks:[mn,(mn+mx)/2,mx],label:'Вес',series:[{vals:raw,color:'var(--rose2)'},{vals:sm,color:'var(--gold)'}]})+
    '<div class="cap">Точки: взвешивания. Золотая линия: средняя за 7 дней, по ней и нужно смотреть.</div></section>';
  if(r.def!=null){
    h+='<section class="card"><h2>Баланс калорий за 7 дней</h2><div class="tiles">'+
      '<div class="tile"><span class="k">Обмен в покое</span><span class="v">'+f0(r.bmr)+'</span><span class="u">ккал, по формуле</span></div>'+
      '<div class="tile"><span class="k">Часы (активность)</span><span class="v">'+f0(r.burnT)+'</span><span class="u">ккал в день</span></div>'+
      '<div class="tile"><span class="k">Всего тратишь</span><span class="v">'+f0(r.out)+'</span><span class="u">ккал в день</span></div>'+
      '<div class="tile"><span class="k">Съедаешь</span><span class="v">'+f0(r.inT)+'</span><span class="u">ккал в день</span></div></div>'+
      '<div class="cap">Часы считают только активные калории, поэтому обмен в покое добавлен по формуле (по замеру InBody 1444 ккал при 74,6 кг, поправка на текущий вес). Это оценка с погрешностью около 10%, а главное доказательство всегда вес. Дней с едой и расходом: '+r.bn+' из 7.</div></section>';
  }
  if(r.def==null){
    var tg0=nextGoalDate();
    h+='<section class="card"><h2>Прогноз до 1 '+MONTHS_G[+tg0.slice(5,7)-1]+'</h2><div>Пока не хватает данных. Нужно минимум 3 дня за последнюю неделю, где записаны и еда (FatSecret), и расход (часы). Сейчас таких дней: '+r.bn+'. Как только появятся, здесь будет прогноз, сколько ты потеряешь к этой дате.</div></section>';
  }
  if(r.def!=null){
    var tg=nextGoalDate(),left=daysBetween(TODAY,tg),tgs='1 '+MONTHS_G[+tg.slice(5,7)-1],bw=r.a1!=null?r.a1:r.last,kg=r.def*left/7700,tr=r.rate!=null?r.rate*left/7:null;
    h+='<section class="card"><h2>Прогноз до '+tgs+'</h2><div class="tiles">'+
      '<div class="tile"><span class="k">По дефициту калорий</span><span class="v">'+(kg>=0?'−':'+')+f1(Math.abs(kg))+'</span><span class="u">кг, будет около '+f1(bw-kg)+'</span></div>'+
      (tr!=null?'<div class="tile"><span class="k">По темпу веса</span><span class="v">'+(tr<=0?'−':'+')+f1(Math.abs(tr))+'</span><span class="u">кг, будет около '+f1(r.a1+tr)+'</span></div>':'')+
      '</div><div class="cap">Осталось '+left+' '+plural(left,'день','дня','дней')+'. Расчёт: дефицит за последние 7 дней ('+f0(r.def)+' ккал в день) × дни ÷ 7700 ккал на кг. Это оценка при условии, что ты продолжишь в том же режиме.</div></section>';
  }
  h+=foodCard();
  return h;
}


function edit(field,val){
  var g=ensureToday();
  if(field==='feelings'||field==='drivers'){
    var a=g[field]||[],i=a.indexOf(val);if(i>=0)a.splice(i,1);else a.push(val);g[field]=a;
  }else{
    var v=(field==='mood'||field==='energy')?+val:(field==='vitamins'?val==='1':val);
    if(g[field]===v)delete g[field];else g[field]=v;
    if(field==='study')delete g.study_src;
  }
  persist();render();
}
function editorCard(t){
  var b=function(f,v,label,on){return '<button type="button" class="chip" data-ed="'+f+':'+esc(v)+'" aria-pressed="'+on+'">'+esc(label)+'</button>'};
  var sc=function(f,cur){return '<div class="scale">'+[1,2,3,4,5].map(function(n){return b(f,n,n,cur===n)}).join('')+'</div>'};
  var h='<section class="card"><h2>Отметить сегодня</h2>'+
    (REAL?'':'<div class="cap">Сейчас показаны демо-данные, отметки не сохранятся.</div>')+
    '<fieldset><legend>Учёба</legend><div class="row">'+STUDY.map(function(s){return b('study',s[0],s[1],t.study===s[0])}).join('')+'</div></fieldset>'+
    '<fieldset><legend>Витамины</legend><div class="row">'+b('vitamins','1','Выпила',t.vitamins===true)+b('vitamins','0','Не пила',t.vitamins===false)+'</div></fieldset>'+
    '<fieldset><legend>Настроение</legend>'+sc('mood',t.mood)+'</fieldset>'+
    '<fieldset><legend>Энергия</legend>'+sc('energy',t.energy)+'</fieldset>'+
    '<fieldset><legend>Что чувствовала</legend><div class="row">'+FEELINGS.map(function(x){return b('feelings',x,x,(t.feelings||[]).indexOf(x)>=0)}).join('')+'</div></fieldset>'+
    '<fieldset><legend>Что повлияло</legend><div class="row">'+DRIVERS.map(function(x){return b('drivers',x,x,(t.drivers||[]).indexOf(x)>=0)}).join('')+'</div></fieldset>'+
    '<div class="cap">Повторное нажатие снимает выбор.</div></section>';
  return h;
}

/* ---------- shell ---------- */
function toast(t){var el=document.getElementById('toast');el.textContent=t;el.classList.add('on');setTimeout(function(){el.classList.remove('on')},1800)}
var VIEWS={today:viewToday,calendar:viewCalendar,charts:viewCharts,habits:viewHabits,workouts:viewWorkouts,weight:viewWeight,reports:viewReports};
function render(){
  document.getElementById('view').innerHTML=(VIEWS[tab]||viewToday)();
  Array.prototype.forEach.call(document.querySelectorAll('#tabs a'),function(a){if(a.getAttribute('data-tab')===tab)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
}

function route(){render()}
document.addEventListener('click',function(event){
  var link=event.target.closest('#tabs a[data-tab]');
  if(link){event.preventDefault();tab=link.dataset.tab;render();}
});
document.addEventListener('click',function(ev){
  var b=ev.target.closest('button');if(!b)return;
  var ed=b.getAttribute('data-ed');
  if(ed){var ix=ed.indexOf(':');edit(ed.slice(0,ix),ed.slice(ix+1));return}
  var g=b.getAttribute('data-group');
  if(g){
    var single=['mood','energy','rested','wtype','wfeel','study'].indexOf(g)>=0,was=b.getAttribute('aria-pressed')==='true';
    if(single)Array.prototype.forEach.call(document.querySelectorAll('[data-group="'+g+'"]'),function(x){x.setAttribute('aria-pressed','false')});
    b.setAttribute('aria-pressed',was?'false':'true');return;
  }
  var a=b.getAttribute('data-act');
  if(a==='addw'){
    var ty=pressed('wtype'),mi=num('f-wmin'),fe=pressed('wfeel');
    if(!ty||!mi){toast('Выбери тренировку и введи минуты');return}
    ensureToday().workouts.push({type:ty,min:mi,feel:fe||'нормально'});persist();renderWlist();
  } else if(a==='delw'){ensureToday().workouts.splice(+b.getAttribute('data-i'),1);persist();renderWlist()}

  else if(a==='prev'){calM.m--;if(calM.m<0){calM.m=11;calM.y--}render()}
  else if(a==='next'){calM.m++;if(calM.m>11){calM.m=0;calM.y++}render()}
  else if(a==='pick'){selDay=b.getAttribute('data-d');render()}
  else if(a==='key'){habKey=b.getAttribute('data-key');render()}
});
document.addEventListener('submit',function(ev){ev.preventDefault();saveToday()});
var td=parse(TODAY);
document.getElementById('today-label').textContent=DOWFULL[td.getDay()]+', '+td.getDate()+' '+MONTHS_G[td.getMonth()]+' '+td.getFullYear();
route();

}
export function mountStudy(root, data, date, commit) {
root.innerHTML = "<style>\n:host{--bg:#f6f5f1;--card:#fff;--ink:#1f2328;--mut:#6b7280;--line:#e5e2d9;--acc:#4f46e5;--acc2:#eef0ff;--ok:#15803d;--warn:#b45309;--bad:#b91c1c}\n@media(prefers-color-scheme:dark){:host{--bg:#16171a;--card:#202226;--ink:#ececec;--mut:#9aa0a8;--line:#33363c;--acc:#818cf8;--acc2:#262a4a;--ok:#4ade80;--warn:#fbbf24;--bad:#f87171}}\n*{box-sizing:border-box}:host{margin:0;background:var(--bg);color:var(--ink);font:15px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}\n.wrap{max-width:860px;margin:0 auto;padding:16px}\nh1{font-size:22px;margin:4px 0 12px}h2{font-size:16px;margin:0 0 10px}\nnav{display:flex;gap:6px;overflow-x:auto;padding-bottom:6px;margin-bottom:12px}\nnav button{white-space:nowrap;border:1px solid var(--line);background:var(--card);color:var(--ink);padding:8px 12px;border-radius:999px;cursor:pointer;font:inherit}\nnav button.on{background:var(--acc);border-color:var(--acc);color:#fff}\n.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px;margin-bottom:12px}\n.row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}\ninput,select,textarea{font:inherit;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:8px;min-width:0}\ntextarea{width:100%;min-height:150px;font-family:ui-monospace,monospace;font-size:13px}\nbutton.b{background:var(--acc);color:#fff;border:0;border-radius:8px;padding:8px 14px;cursor:pointer;font:inherit}\nbutton.g{background:transparent;color:var(--mut);border:1px solid var(--line);border-radius:8px;padding:4px 9px;cursor:pointer;font:inherit}\n.item{display:flex;gap:10px;align-items:center;padding:9px 0;border-top:1px solid var(--line)}\n.item:first-of-type{border-top:0}\n.item .t{flex:1;min-width:0}.item .s{color:var(--mut);font-size:13px}\n.tag{font-size:12px;padding:2px 8px;border-radius:999px;background:var(--acc2);color:var(--acc);white-space:nowrap}\n.tag.bad{background:#fee2e2;color:var(--bad)}.tag.warn{background:#fef3c7;color:var(--warn)}.tag.ok{background:#dcfce7;color:var(--ok)}\n.done .t{text-decoration:line-through;opacity:.5}\n.bar{height:8px;border-radius:99px;background:var(--line);overflow:hidden;margin-top:4px}.bar i{display:block;height:100%;background:var(--ok)}\n.empty{color:var(--mut);padding:8px 0}\n.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}\n.stat{background:var(--acc2);border-radius:12px;padding:12px}.stat b{font-size:24px;display:block}\n.mut{color:var(--mut);font-size:13px}\n\n.calhead{padding:12px}.caltop{display:flex;align-items:center;gap:10px;margin-bottom:10px}\n.caltitle{font-size:20px;font-weight:700;text-transform:capitalize;min-width:150px;text-align:center}\n.round{width:36px;height:36px;border-radius:50%;border:1px solid var(--line);background:var(--bg);color:var(--ink);font-size:20px;cursor:pointer;line-height:1}\n.chips{display:flex;gap:6px;overflow-x:auto;padding-bottom:4px}\n.chip{white-space:nowrap;border:1px solid var(--line);background:var(--bg);color:var(--ink);border-radius:999px;padding:5px 11px;font:inherit;font-size:13px;cursor:pointer}\n.chip.on{background:var(--acc);border-color:var(--acc);color:#fff}\n.legend{display:flex;gap:14px;margin-top:8px;font-size:13px;color:var(--mut)}.legend i{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:5px}\n.calwrap{padding:10px}.calgrid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px}\n.dow{text-align:center;font-size:12px;color:var(--mut);padding:2px 0 4px;text-transform:uppercase;letter-spacing:.04em}\n.cell{min-height:96px;border:1px solid var(--line);border-radius:10px;padding:4px;cursor:pointer;background:var(--card);overflow:hidden;transition:border-color .15s}\n.cell:hover{border-color:var(--acc)}.cell.empty{border:0;background:transparent;cursor:default}.cell.we{background:var(--bg)}\n.cell.sel{border-color:var(--acc);box-shadow:0 0 0 2px var(--acc2)}\n.dn{font-size:12px;color:var(--mut);width:22px;height:22px;line-height:22px;text-align:center;border-radius:50%;margin-bottom:2px}\n.cell.today .dn{background:var(--acc);color:#fff;font-weight:700}\n.les{font-size:11px;line-height:1.25;padding:2px 4px;border-radius:5px;margin-top:2px;border-left:3px solid;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.les b{font-weight:600;opacity:.75}\n.l-went{background:rgba(34,197,94,.16);border-color:#22c55e}.l-missed{background:rgba(239,68,68,.16);border-color:#ef4444}.ro .seg,.ro .formcard,.ro details.add,.ro details.card,.ro .qa,.ro .item .g,.ro .lcard .g,.ro .item input,.ro .item select{display:none!important}.exb{font-size:9px;font-weight:700;background:#f59e0b;color:#fff;border-radius:4px;padding:0 4px;display:inline-block;margin:0 0 2px;letter-spacing:.03em}.exbox{background:rgba(245,158,11,.2);border:1px solid #f59e0b;border-radius:10px;padding:9px 12px;margin-bottom:10px;font-weight:600}.l-sick{background:rgba(59,130,246,.16);border-color:#3b82f6}.seg .s-sick.on{background:#3b82f6;color:#fff}.l-none{background:rgba(156,163,175,.16);border-color:#9ca3af}\n.lcard{display:flex;gap:12px;align-items:center;padding:10px;border-radius:12px;border-left:4px solid;margin-bottom:8px;flex-wrap:wrap}\n.lcard .t{flex:1;min-width:140px}.ltime{display:flex;flex-direction:column;font-size:13px;color:var(--mut);min-width:44px}.ltime b{color:var(--ink);font-size:15px}\n.seg{display:flex;border:1px solid var(--line);border-radius:10px;overflow:hidden}.seg button{border:0;background:var(--card);color:var(--ink);padding:7px 12px;font:inherit;cursor:pointer}\n.seg .s-went.on{background:#22c55e;color:#fff}.seg .s-missed.on{background:#ef4444;color:#fff}\ndetails.add summary{cursor:pointer;color:var(--acc);margin-top:6px}\n.statgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:10px}\n.scard{background:var(--bg);border:1px solid var(--line);border-radius:12px;padding:12px}.sn{font-size:13px;color:var(--mut);min-height:34px}\n.sp{font-size:28px;font-weight:700;margin:2px 0}.sc{display:flex;gap:12px;font-size:13px;margin-top:6px}\n@media(max-width:560px){.cell{min-height:70px;padding:2px}.les{font-size:10px;padding:1px 2px}.les b{display:none}.caltitle{font-size:17px;min-width:110px}}\n</style>\n<div class=\"wrap\">\n<h1>🎓 Учёба</h1>\n<nav id=\"nav\"></nav>\n<div id=\"app\"></div>\n</div>\n";
const document = {getElementById: id => root.getElementById(id), querySelector: q => root.querySelector(q),
querySelectorAll: q => root.querySelectorAll(q), addEventListener: (...args) => root.addEventListener(...args),
createElement: tag => root.ownerDocument.createElement(tag), createTextNode: text => root.ownerDocument.createTextNode(text)};

var S=data;
if(!S.lessons)S.lessons=[];
var tab='today';
var calM=new Date();calM.setDate(1);var calSel=null,calSubj='';
var TABS=[['today','Сегодня'],['cal','Календарь'],['events','Экзамены и КР'],['abs','Пропуски'],['subj','Предметы']];
var TYPES={exam:'Экзамен',credit:'Зачёт',test:'Контрольная'};
var RO=false;
function $(t,a,kids){var e=document.createElement(t);if(a)for(var k in a){if(k==='text')e.textContent=a[k];else if(k.slice(0,2)==='on')e[k]=a[k];else e.setAttribute(k,a[k])}(kids||[]).forEach(function(c){if(c)e.appendChild(c)});return e}
function uid(){return Math.random().toString(36).slice(2,9)}
function iso(d){var m=d.getMonth()+1,x=d.getDate();return d.getFullYear()+'-'+(m<10?'0':'')+m+'-'+(x<10?'0':'')+x}
function today(){return date}
function daysTo(s){var a=new Date(today()+'T00:00'),b=new Date(s+'T00:00');return Math.round((b-a)/864e5)}
function fmt(s){if(!s)return'';var d=new Date(s+'T00:00');return d.toLocaleDateString('ru-RU',{weekday:'short',day:'numeric',month:'short'})}
function subjName(id){var s=S.subjects.find(function(x){return x.id===id});return s?s.name:'—'}
function rel(s){var n=daysTo(s);if(n<0)return['просрочено '+(-n)+' дн.','bad'];if(n===0)return['сегодня','bad'];if(n===1)return['завтра','warn'];if(n<=7)return['через '+n+' дн.','warn'];return['через '+n+' дн.','']}
function save(){commit(S)}
function subjSelect(val){var s=$('select');if(!S.subjects.length)s.appendChild($('option',{value:'',text:'(сначала добавь предмет)'}));S.subjects.forEach(function(x){var o=$('option',{value:x.id,text:x.name});if(x.id===val)o.selected=true;s.appendChild(o)});return s}
function renderNav(){var n=document.getElementById('nav');n.textContent='';TABS.forEach(function(t){n.appendChild($('button',{text:t[1],class:t[0]===tab?'on':'',onclick:function(){tab=t[0];render()}}))})}
function stat(n,l){return $('div',{class:'stat'},[$('b',{text:String(n)}),$('span',{text:l,class:'mut'})])}
function absCount(id){return S.abs.filter(function(a){return a.subj===id}).length+S.lessons.filter(function(l){return l.subj===id&&l.status==='missed'}).length}
function parseIcs(txt){txt=txt.replace(/\r?\n[ \t]/g,'');var out=[],cur=null;txt.split(/\r?\n/).forEach(function(l){if(l==='BEGIN:VEVENT')cur={};else if(l==='END:VEVENT'){if(cur&&cur.s&&cur.d)out.push(cur);cur=null}else if(cur){var i=l.indexOf(':');if(i<0)return;var k=l.slice(0,i).split(';')[0],v=l.slice(i+1);
if(k==='SUMMARY')cur.s=v.replace(/\\,/g,',').replace(/\\n/g,' ').trim();else if(k==='LOCATION')cur.p=v.replace(/\\,/g,',');else if(k==='DTSTART'||k==='DTEND'){var m=v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2}))?/);if(m){var d=m[1]+'-'+m[2]+'-'+m[3],t=m[4]?m[4]+':'+m[5]:'';if(k==='DTSTART'){cur.d=d;cur.st=t}else cur.en=t}}}});return out}
function importIcs(txt){var ev=parseIcs(txt),n=0;ev.forEach(function(e){var s=S.subjects.find(function(x){return x.name===e.s});if(!s){s={id:uid(),name:e.s,limit:0};S.subjects.push(s)}
if(!S.lessons.some(function(l){return l.subj===s.id&&l.date===e.d&&l.start===e.st})){S.lessons.push({id:uid(),subj:s.id,date:e.d,start:e.st,end:e.en||'',place:e.p||'',status:''});n++}});save();return n}
var STC={went:['#22c55e','Была'],missed:['#ef4444','Не была'],sick:['#3b82f6','Больничный'],'':['#9ca3af','Не отмечено']};
var SH={'Системы управления базами данных':'СУБД','Финансовая математика и ее приложения':'Финмат','Теория вероятностей и математическая статистика':'ТВиМС','Машинное обучение':'Маш. обуч.','Программная инженерия':'Прог. инж.','Современные технологии объектно-ориентированного программирования':'ООП','Сетевые системы и приложения':'Сети','Основы информационной безопасности':'ОИБ','Разработка моделей бизнес-процессов':'Бизнес-проц.','Проектный практикум':'Проектный','Практикум по программированию':'Практикум','Иностранный язык':'Ин. язык'};
function short(n){if(SH[n])return SH[n];var w=n.split(/\s+/).filter(function(x){return x.length>3});if(n.length<=13)return n;if(w.length>=2)return w.map(function(x){return x[0].toUpperCase()}).join('');return n.slice(0,11)+'…'}
function dayTint(ls){var st=[];ls.forEach(function(l){if(l.status&&st.indexOf(l.status)<0)st.push(l.status)});if(!st.length)return '';
function rg(k){var c=STC[k][0];return 'rgba('+parseInt(c.slice(1,3),16)+','+parseInt(c.slice(3,5),16)+','+parseInt(c.slice(5,7),16)+',.22)'}
if(st.length===1)return 'background:'+rg(st[0])+';border-color:'+STC[st[0]][0];
return 'background:linear-gradient(135deg,'+st.map(function(k,i){return rg(k)+' '+Math.round(i/st.length*100)+'%,'+rg(k)+' '+Math.round((i+1)/st.length*100)+'%'}).join(',')+')'}
function isLec(l){return /^Лекция/.test(l.place||'')}
function isZach(l){return /^Семинар\+зачёт/.test(l.place||'')}
function pctInfo(s){var ls=S.lessons.filter(function(l){return l.subj===s.id&&!isLec(l)&&!isZach(l)&&l.status!=='sick'}).sort(function(a,b){return (a.date+a.start)<(b.date+b.start)?-1:1});
var req=Math.ceil(ls.length*(s.pct||0)/100),w=ls.filter(function(l){return l.status==='went'}).length;return{pool:ls,req:req,went:w,need:Math.max(0,req-w)}}
function recMap(){var M={},t=today(),forced={},flex=[];
S.subjects.forEach(function(s){var p=s.plan||'unset';
var ls=S.lessons.filter(function(l){return l.subj===s.id}).sort(function(a,b){return (a.date+a.start)<(b.date+b.start)?-1:1});
var zd=null;ls.forEach(function(l){if(isZach(l)&&!zd)zd=l.date});
ls.forEach(function(l){if(l.date>=t&&l.status!=='sick'&&isZach(l)){M[l.id]='зачёт';forced[l.date]=1}});
if(p==='all'){ls.forEach(function(l){if(l.date>=t&&l.status!=='sick'&&!isLec(l)&&!isZach(l)){M[l.id]='нужно ходить';forced[l.date]=1}})}
else if(p==='pct'){var pi=pctInfo(s);var cand=pi.pool.filter(function(l){return l.date>=t&&!l.status});if(pi.need>0&&cand.length)flex.push({cand:cand,need:Math.min(pi.need,cand.length),tag:'цель '+s.pct+'%',req:pi.req,went:pi.went})}
else if(p==='n'){var wn=ls.filter(function(l){return l.status==='went'&&!isLec(l)&&!isZach(l)}).length;var left=Math.max(0,(s.n||0)-wn);
var c2=ls.filter(function(l){return !isLec(l)&&!isZach(l)&&l.date>=t&&!l.status&&(!zd||l.date<zd)});if(left>0&&c2.length)flex.push({cand:c2,need:Math.min(left,c2.length),tag:'нужно сходить',req:s.n,went:wn})}});
var D=[],seen={};flex.forEach(function(f){f.cand.forEach(function(l){if(!forced[l.date]&&!seen[l.date]){seen[l.date]=1;D.push(l.date)}})});D.sort();
var ok=function(set){return flex.every(function(f){return f.cand.filter(function(l){return forced[l.date]||set[l.date]}).length>=f.need})};
var best=null;
if(ok({}))best=[];else{var budget=400000;
var comb=function(k,start,cur){if(best)return;if(k===0){budget--;var set={};cur.forEach(function(d){set[d]=1});if(ok(set))best=cur.slice();return}
for(var i=start;i<=D.length-k&&!best&&budget>0;i++){cur.push(D[i]);comb(k-1,i+1,cur);cur.pop()}};
for(var k=1;k<=D.length&&!best&&budget>0;k++)comb(k,0,[]);
if(!best)best=D.slice()}
var ch={};best.forEach(function(d){ch[d]=1});
flex.forEach(function(f){var c=f.cand.filter(function(l){return forced[l.date]||ch[l.date]});
c.sort(function(a,b){return (ch[b.date]?1:0)-(ch[a.date]?1:0)});
c.slice(0,f.need).sort(function(a,b){return (a.date+a.start)<(b.date+b.start)?-1:1}).forEach(function(l,i){M[l.id]=f.tag+' ('+(f.went+i+1)+' из '+f.req+')'})});
return M}
function lessonsOf(ds,subj){return S.lessons.filter(function(l){return l.date===ds&&(!subj||l.subj===subj)}).sort(function(a,b){return a.start<b.start?-1:1})}
function viewCal(){
var r=$('div');var RM=recMap();var y=calM.getFullYear(),m=calM.getMonth();
var head=$('div',{class:'card calhead'});
var top=$('div',{class:'caltop'},[
$('button',{class:'round',text:'‹',onclick:function(){calM=new Date(y,m-1,1);calSel=null;render()}}),
$('div',{class:'caltitle',text:calM.toLocaleDateString('ru-RU',{month:'long',year:'numeric'})}),
$('button',{class:'round',text:'›',onclick:function(){calM=new Date(y,m+1,1);calSel=null;render()}}),
$('button',{class:'g',text:'Сегодня',style:'margin-left:auto',onclick:function(){calM=new Date();calM.setDate(1);calSel=today();render()}})]);
head.appendChild(top);
var chips=$('div',{class:'chips'});
chips.appendChild($('button',{class:'chip'+(calSubj?'':' on'),text:'Все',onclick:function(){calSubj='';render()}}));
S.subjects.forEach(function(s){chips.appendChild($('button',{class:'chip'+(calSubj===s.id?' on':''),text:short(s.name),title:s.name,onclick:function(){calSubj=s.id;render()}}))});
head.appendChild(chips);
var leg=$('div',{class:'legend'});leg.appendChild($('span',{},[$('i',{style:'background:#a855f7'}),document.createTextNode('★ нужно идти')]));leg.appendChild($('span',{},[$('i',{style:'background:#f59e0b'}),document.createTextNode('Зачёт / экзамен')]));['went','missed','sick',''].forEach(function(k){leg.appendChild($('span',{},[$('i',{style:'background:'+STC[k][0]}),document.createTextNode(STC[k][1])]))});
head.appendChild(leg);r.appendChild(head);
var g=$('div',{class:'calgrid'});
['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].forEach(function(d){g.appendChild($('div',{class:'dow',text:d}))});
var off=(new Date(y,m,1).getDay()+6)%7,dim=new Date(y,m+1,0).getDate(),t=today();
for(var i=0;i<off;i++)g.appendChild($('div',{class:'cell empty'}));
for(let d=1;d<=dim;d++){var ds=iso(new Date(y,m,d));var wd=(off+d-1)%7;var ls=lessonsOf(ds,calSubj);
var ex=S.events.filter(function(e){return !e.done&&e.date===ds&&(!calSubj||e.subj===calSubj)});var sty=dayTint(ls);var rc=ls.some(function(l){return RM[l.id]});if(rc){if(!sty)sty='background:rgba(168,85,247,.2)';sty+=';border:2px solid #a855f7'}
if(ex.length){if(!sty||rc)sty='background:rgba(245,158,11,.25)';sty+=';border:2px solid #f59e0b'}
var cell=$('div',{style:sty,class:'cell'+(ex.length?' exam':'')+(ds===t?' today':'')+(ds===calSel?' sel':'')+(wd>=5?' we':''),onclick:function(){calSel=ds;render();var p=document.getElementById('daypanel');if(p&&p.scrollIntoView)p.scrollIntoView({block:'nearest',behavior:'smooth'})}},[$('div',{class:'dn',text:String(d)}),ex.length?$('div',{class:'exb',text:ex.map(function(e){return e.type==='exam'?'ЭКЗАМЕН':e.type==='test'?'КР':'ЗАЧЁТ'}).join(' + '),title:ex.map(function(e){return TYPES[e.type]+': '+subjName(e.subj)}).join(', ')}):null]);
ls.forEach(function(l){cell.appendChild($('div',{class:'les l-'+(l.status||'none'),style:/зачёт/.test(l.place||'')?'border-color:#f59e0b;font-weight:700':'',title:subjName(l.subj)+' '+l.start},[$('b',{text:l.start}),document.createTextNode(' '+(RM[l.id]?'★ ':'')+short(subjName(l.subj)))]))});
g.appendChild(cell)}
r.appendChild($('div',{class:'card calwrap'},[g]));
if(calSel){var dc=$('div',{class:'card',id:'daypanel'},[$('h2',{text:new Date(calSel+'T00:00').toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'})})]);
var ds2=lessonsOf(calSel,calSubj);
S.events.filter(function(e){return !e.done&&e.date===calSel&&(!calSubj||e.subj===calSubj)}).forEach(function(e){dc.appendChild($('div',{class:'exbox',text:'🎯 '+TYPES[e.type]+' — '+subjName(e.subj)+(e.time?' в '+e.time:'')+(e.note?' · '+e.note:'')}))});
if(ds2.length){var qa=$('div',{class:'row qa',style:'margin-bottom:10px'},[$('span',{class:'mut',text:'Весь день:'})]);[['went','Была'],['missed','Не была'],['','Сброс']].forEach(function(x){qa.appendChild($('button',{class:'chip',style:x[0]?'border-color:'+STC[x[0]][0]:'',text:x[1],onclick:function(){ds2.forEach(function(l){l.status=x[0]});save();render()}}))});dc.appendChild(qa)}
if(!ds2.length)dc.appendChild($('div',{class:'empty',text:'В этот день пар нет.'}));
ds2.forEach(function(l){var seg=$('div',{class:'seg'});[['went','Была'],['missed','Не была']].forEach(function(x){seg.appendChild($('button',{class:'s-'+x[0]+(l.status===x[0]?' on':''),text:x[1],onclick:function(){l.status=(l.status===x[0]?'':x[0]);save();render()}}))});
dc.appendChild($('div',{class:'lcard l-'+(l.status||'none')},[$('div',{class:'ltime'},[$('b',{text:l.start}),$('span',{text:l.end})]),$('div',{class:'t'},[$('div',{text:subjName(l.subj),style:'font-weight:600'}),$('div',{class:'s',text:(l.place||'')+(RM[l.id]?'  ·  ★ '+RM[l.id]:'')})]),seg,$('button',{class:'g',text:'✕',title:'Удалить пару',onclick:function(){S.lessons=S.lessons.filter(function(x){return x!==l});save();render()}})]))});
var sj=subjSelect(),st=$('input',{type:'time'}),pl=$('input',{placeholder:'Аудитория'});
dc.appendChild($('details',{class:'add'},[$('summary',{text:'+ Добавить пару вручную'}),$('div',{class:'row',style:'margin-top:8px'},[sj,st,pl,$('button',{class:'b',text:'Добавить',onclick:function(){if(!sj.value)return;S.lessons.push({id:uid(),subj:sj.value,date:calSel,start:st.value,end:'',place:pl.value,status:''});save();render()}})])]));
r.appendChild(dc)}
var subs=calSubj?S.subjects.filter(function(s){return s.id===calSubj}):S.subjects;
var sg=$('div',{class:'statgrid'});
subs.forEach(function(s){var a=S.lessons.filter(function(l){return l.subj===s.id});var w=a.filter(function(l){return l.status==='went'}).length,mi=a.filter(function(l){return l.status==='missed'}).length,sk=a.filter(function(l){return l.status==='sick'}).length,un=a.length-w-mi-sk;var p=(w+mi)?Math.round(w/(w+mi)*100):null;
sg.appendChild($('div',{class:'scard'},[$('div',{class:'sn',text:s.name}),$('div',{class:'sp',text:p===null?'—':p+'%'}),$('div',{class:'bar'},[$('i',{style:'width:'+(p||0)+'%'})]),$('div',{class:'sc'},[$('span',{style:'color:#22c55e',text:'● '+w}),$('span',{style:'color:#ef4444',text:'● '+mi}),$('span',{style:'color:#3b82f6',text:'● '+sk}),$('span',{class:'mut',text:'○ '+un})])]))});
r.appendChild($('div',{class:'card'},[$('h2',{text:calSubj?'Посещаемость: '+subjName(calSubj):'Посещаемость по предметам'}),$('div',{class:'mut',text:'зелёный — была, красный — не была, синий — больничный, серый — не отмечено; больничные не считаются в процент',style:'margin-bottom:10px'}),sg]));
r.appendChild($('details',{class:'card'},[$('summary',{text:'Загрузить расписание (.ics)',style:'cursor:pointer;font-weight:600'}),$('div',{class:'mut',text:'Экспорт расписания из портала: пары и предметы создадутся сами, повторные пары не дублируются.',style:'margin:8px 0'}),$('input',{type:'file',accept:'.ics',onchange:function(){var f=this.files[0];if(!f)return;var rd=new FileReader();rd.onload=function(){importIcs(String(rd.result));calSel=null;render()};rd.readAsText(f)}})]));
return r}

function viewToday(){
var r=$('div');var t=today();
var upc=S.events.filter(function(e){return !e.done&&daysTo(e.date)>=0&&daysTo(e.date)<=14});
var mi=S.lessons.filter(function(l){return l.status==='missed'}).length,w=S.lessons.filter(function(l){return l.status==='went'}).length;
r.appendChild($('div',{class:'grid card'},[stat(upc.length,'событий за 2 недели'),stat(mi,'пар пропущено'),stat((w+mi)?Math.round(w/(w+mi)*100)+'%':'—','посещаемость')]));
var RM=recMap();var tl=lessonsOf(t);var c0=$('div',{class:'card'},[$('h2',{text:'Пары сегодня'})]);
if(!tl.length)c0.appendChild($('div',{class:'empty',text:'Сегодня пар нет.'}));
tl.forEach(function(l){var seg=$('div',{class:'seg'});[['went','Была'],['missed','Не была']].forEach(function(x){seg.appendChild($('button',{class:'s-'+x[0]+(l.status===x[0]?' on':''),text:x[1],onclick:function(){l.status=(l.status===x[0]?'':x[0]);save();render()}}))});
c0.appendChild($('div',{class:'lcard l-'+(l.status||'none')},[$('div',{class:'ltime'},[$('b',{text:l.start}),$('span',{text:l.end})]),$('div',{class:'t'},[$('div',{text:subjName(l.subj),style:'font-weight:600'}),$('div',{class:'s',text:l.place||''}),$('div',{class:'s',style:'color:'+(RM[l.id]?'var(--ok)':'var(--mut)'),text:l.status==='sick'?'больничный':RM[l.id]?'★ идти: '+RM[l.id]:(isLec(l)?'лекция — можно пропустить':'можно пропустить')})]),seg]))});
r.appendChild(c0);
var c1=$('div',{class:'card'},[$('h2',{text:'Когда идти в ближайшие 10 дней'})]);var any=false;
for(var k=0;k<=10;k++){var dd=new Date(t+'T00:00');dd.setDate(dd.getDate()+k);var ds=iso(dd);var rl=lessonsOf(ds).filter(function(l){return RM[l.id]});
if(rl.length){any=true;c1.appendChild($('div',{class:'item'},[$('div',{class:'t'},[$('div',{text:fmt(ds),style:'font-weight:600'}),$('div',{class:'s',text:rl.map(function(l){return l.start+' '+subjName(l.subj)+' ('+RM[l.id]+')'}).join('  ·  ')})])]))}}
if(!any)c1.appendChild($('div',{class:'empty',text:'В ближайшие 10 дней идти никуда не нужно.'}));
r.appendChild(c1);
var c2=$('div',{class:'card'},[$('h2',{text:'Ближайшие зачёты и контрольные'})]);
var list=upc.slice().sort(function(a,b){return a.date<b.date?-1:1});
if(!list.length)c2.appendChild($('div',{class:'empty',text:'В ближайшие 2 недели ничего нет 🎉'}));
list.forEach(function(e){var q=rel(e.date);c2.appendChild($('div',{class:'item'},[$('div',{class:'t'},[$('div',{text:TYPES[e.type]+' — '+subjName(e.subj)}),$('div',{class:'s',text:fmt(e.date)+(e.time?', '+e.time:'')+(e.note?' · '+e.note:'')})]),$('span',{class:'tag '+q[1],text:q[0]})]))});
r.appendChild(c2);return r}

function viewEvents(){
var r=$('div');var c=$('div',{class:'card formcard'},[$('h2',{text:'Добавить экзамен / зачёт / контрольную'})]);
var type=$('select');Object.keys(TYPES).forEach(function(k){type.appendChild($('option',{value:k,text:TYPES[k]}))});
var sj=subjSelect(),d=$('input',{type:'date'}),tm=$('input',{type:'time'}),nt=$('input',{placeholder:'Заметка (аудитория, темы)',style:'flex:1;min-width:160px'});
c.appendChild($('div',{class:'row'},[type,sj,d,tm,nt,$('button',{class:'b',text:'Добавить',onclick:function(){if(!d.value||!sj.value)return;S.events.push({id:uid(),type:type.value,subj:sj.value,date:d.value,time:tm.value,note:nt.value,done:false});save();render()}})]));r.appendChild(c);
var c2=$('div',{class:'card'},[$('h2',{text:'Все события'})]);
S.events.slice().sort(function(a,b){return a.date<b.date?-1:1}).forEach(function(e){var q=rel(e.date);
c2.appendChild($('div',{class:'item'+(e.done?' done':'')},[$('input',{type:'checkbox',onchange:function(){e.done=this.checked;save();render()},checked:e.done?'checked':null}),
$('div',{class:'t'},[$('div',{text:TYPES[e.type]+' — '+subjName(e.subj)}),$('div',{class:'s',text:fmt(e.date)+(e.time?', '+e.time:'')+(e.note?' · '+e.note:'')})]),
e.done?null:$('span',{class:'tag '+q[1],text:q[0]}),$('button',{class:'g',text:'✕',onclick:function(){S.events=S.events.filter(function(x){return x!==e});save();render()}})]))});
if(!S.events.length)c2.appendChild($('div',{class:'empty',text:'Пока пусто.'}));
r.appendChild(c2);return r}

function viewAbs(){
var r=$('div');var c=$('div',{class:'card formcard'},[$('h2',{text:'Записать пропуск'})]);
var sj=subjSelect(),d=$('input',{type:'date',value:today()}),rs=$('select');['без причины','болезнь (справка)','уважительная'].forEach(function(x){rs.appendChild($('option',{text:x}))});
c.appendChild($('div',{class:'row'},[sj,d,rs,$('button',{class:'b',text:'Добавить',onclick:function(){if(!sj.value||!d.value)return;S.abs.push({id:uid(),subj:sj.value,date:d.value,reason:rs.value});save();render()}})]));r.appendChild(c);
var c1=$('div',{class:'card'},[$('h2',{text:'По предметам'})]);
S.subjects.forEach(function(s){var n=absCount(s.id),lim=s.limit||0,pct=lim?Math.min(100,n/lim*100):0;var cls=lim&&n>=lim?'bad':(lim&&n>=lim-1?'warn':'ok');
var b=$('div',{class:'bar'},[$('i',{style:'width:'+pct+'%;background:var(--'+(cls==='ok'?'ok':cls==='warn'?'warn':'bad')+')'})]);
c1.appendChild($('div',{style:'padding:6px 0'},[$('div',{class:'row'},[$('b',{text:s.name}),$('span',{class:'tag '+cls,text:n+(lim?' / '+lim:' пропусков')})]),lim?b:null]))});
if(!S.subjects.length)c1.appendChild($('div',{class:'empty',text:'Добавь предметы во вкладке «Предметы».'}));
r.appendChild(c1);
var c2=$('div',{class:'card'},[$('h2',{text:'Журнал'})]);
S.abs.slice().sort(function(a,b){return a.date<b.date?1:-1}).forEach(function(a){c2.appendChild($('div',{class:'item'},[$('div',{class:'t'},[$('div',{text:subjName(a.subj)}),$('div',{class:'s',text:fmt(a.date)+' · '+a.reason})]),$('button',{class:'g',text:'✕',onclick:function(){S.abs=S.abs.filter(function(x){return x!==a});save();render()}})]))});
if(!S.abs.length)c2.appendChild($('div',{class:'empty',text:'Пропусков нет.'}));
r.appendChild(c2);return r}

function viewSubj(){
var r=$('div');var c=$('div',{class:'card'},[$('h2',{text:'План посещения'}),$('div',{class:'mut',text:'Лекции не планируются. Для практик выбери, сколько ходить — на сайте появятся ★ у нужных пар.'})]);
S.subjects.forEach(function(s){var sel=$('select',{onchange:function(){s.plan=this.value;if(s.plan==='n'&&!s.n)s.n=2;if(s.plan==='pct'&&!s.pct)s.pct=60;save();render()}});
[['unset','не задан'],['all','ходить на все практики'],['n','ходить N раз до зачёта'],['pct','ходить на N% практик'],['none','не планирую']].forEach(function(o){var op=$('option',{value:o[0],text:o[1]});if((s.plan||'unset')===o[0])op.selected=true;sel.appendChild(op)});
var row=$('div',{class:'row'},[sel]);
if(s.plan==='pct'){row.appendChild($('input',{type:'number',min:'1',max:'100',value:String(s.pct||60),style:'width:70px',onchange:function(){s.pct=parseInt(this.value)||1;save();render()}}))}
if(s.plan==='n'){row.appendChild($('input',{type:'number',min:'1',value:String(s.n||2),style:'width:70px',onchange:function(){s.n=parseInt(this.value)||1;save();render()}}))}
c.appendChild($('div',{class:'item',style:'flex-wrap:wrap'},[$('div',{class:'t'},[$('div',{text:s.name,style:'font-weight:600'}),$('div',{class:'s',text:'в заметках: '+(s.aliases||[]).join(', ')}),$('div',{class:'s',text:s.plan==='pct'?(function(){var q=pctInfo(s);return 'цель '+s.pct+'%: нужно '+q.req+' из '+q.pool.length+' практик, сходила '+q.went})():'лимит пропусков: '+(s.limit||'нет')})]),row,$('button',{class:'g',text:'✕',title:'Удалить предмет',onclick:function(){S.subjects=S.subjects.filter(function(x){return x!==s});S.events=S.events.filter(function(x){return x.subj!==s.id});S.lessons=S.lessons.filter(function(x){return x.subj!==s.id});S.abs=S.abs.filter(function(x){return x.subj!==s.id});save();render()}})]))});
if(!S.subjects.length)c.appendChild($('div',{class:'empty',text:'Предметов нет — загрузи расписание в календаре.'}));
r.appendChild(c);
var c2=$('div',{class:'card formcard'},[$('h2',{text:'Добавить предмет'})]);
var nm=$('input',{placeholder:'Название',style:'flex:1;min-width:160px'});
c2.appendChild($('div',{class:'row'},[nm,$('button',{class:'b',text:'Добавить',onclick:function(){if(!nm.value.trim())return;S.subjects.push({id:uid(),name:nm.value.trim(),limit:0});save();render()}})]));r.appendChild(c2);return r}

function digest(){
var L=['📚 Учёба — '+fmt(today())];
var tl=lessonsOf(today());L.push('','🎒 Пары сегодня:');if(!tl.length)L.push('— нет');tl.forEach(function(l){L.push('• '+l.start+' '+subjName(l.subj)+(l.place?' ('+l.place+')':''))});
var ev=S.events.filter(function(e){return !e.done&&daysTo(e.date)>=0&&daysTo(e.date)<=7}).sort(function(a,b){return a.date<b.date?-1:1});
L.push('','⏰ Ближайшие 7 дней:');if(!ev.length)L.push('— ничего');ev.forEach(function(e){L.push('• '+TYPES[e.type]+' · '+subjName(e.subj)+' · '+fmt(e.date)+(e.time?' '+e.time:''))});
var w=S.subjects.filter(function(s){return s.limit&&absCount(s.id)>=s.limit-1});
if(w.length){L.push('','⚠️ Пропуски:');w.forEach(function(s){L.push('• '+s.name+': '+absCount(s.id)+' из '+s.limit)})}
return L.join('\n')}

function viewTg(){
var r=$('div');var ta=$('textarea',{readonly:'readonly'});ta.value=digest();
var msg=$('span',{class:'mut'});
r.appendChild($('div',{class:'card'},[$('h2',{text:'Сводка для Telegram'}),$('div',{class:'mut',text:'Так будет выглядеть утренняя сводка. Она собирается из твоих данных на этой странице.',style:'margin-bottom:8px'}),ta,
$('div',{class:'row',style:'margin-top:8px'},[$('button',{class:'b',text:'Скопировать',onclick:function(){try{navigator.clipboard.writeText(ta.value).then(function(){msg.textContent='Скопировано'},function(){ta.select();msg.textContent='Выдели и скопируй вручную'})}catch(e){ta.select();msg.textContent='Выдели и скопируй вручную'}}}),msg])]));
r.appendChild($('div',{class:'card'},[$('h2',{text:'Автоматическая отправка'}),$('div',{class:'mut',text:'Сама страница в Telegram писать не может (браузер блокирует внешние запросы). Автопуш делается отдельным шагом: бот в Telegram + ежедневная задача, которая читает эту страницу и шлёт сводку. Скажи Claude в чате «настроить Telegram» — он проведёт по шагам.'})]));
return r}

function render(){renderNav();var a=document.getElementById('app');a.className=RO?'ro':'';a.textContent='';var v={today:viewToday,cal:viewCal,events:viewEvents,abs:viewAbs,subj:viewSubj,tg:viewTg}[tab]||viewToday;a.appendChild(v())}
render();


}
