// The MCP App view (MCP Apps extension, io.modelcontextprotocol/ui): one small HTML page that Claude, ChatGPT and
// other MCP Apps hosts render in a sandboxed frame under a get_player, get_team, list_players, list_teams or
// compare_players answer. It reads the tool result the host passes in and draws a salary card, payroll gauge,
// ranked list or comparison, with links back to the site. Self-contained: no scripts or fonts from elsewhere, only
// the site's player photos and team logos (allowed through the resource's CSP). Talks to the host with JSON-RPC over
// postMessage (ui/initialize, then ui/notifications/tool-result); a roster or list row opens that player's card in
// place when the host can proxy tool calls, otherwise the player's page.
export const VIEW_URI = 'ui://nbasalaries/salary-card.html';
export const VIEW_MIME = 'text/html;profile=mcp-app';

const CSS = `
:root{color-scheme:light dark;--bg:var(--color-background-primary,#fff);--bg2:var(--color-background-secondary,#f4f2ee);--tx:var(--color-text-primary,#16171a);--tx2:var(--color-text-secondary,#5d6168);--ln:var(--color-border-secondary,#e3e0da);--ac:#ff6a1f;--r:var(--border-radius-lg,14px);font-family:var(--font-sans,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif)}
[data-theme=dark]{--bg:var(--color-background-primary,#121316);--bg2:var(--color-background-secondary,#1b1d21);--tx:var(--color-text-primary,#f2f0ec);--tx2:var(--color-text-secondary,#a3a7ae);--ln:var(--color-border-secondary,#2b2e34)}
*{box-sizing:border-box}html,body{margin:0;background:transparent}body{color:var(--tx);font-size:14px;line-height:1.4}
.c{padding:16px;background:var(--bg);border-radius:var(--r)}
a{color:inherit}button{font:inherit;color:inherit}
.hd{display:flex;gap:14px;align-items:center}
.ph{width:76px;height:76px;border-radius:50%;object-fit:cover;object-position:top;background:var(--bg2);border:3px solid var(--tc,var(--ac));flex:none}
.lg{width:52px;height:52px;flex:none}
h1{font-size:20px;line-height:1.15;margin:0 0 4px;font-weight:800;letter-spacing:-.01em}
.sub{display:flex;gap:6px;align-items:center;color:var(--tx2);font-size:13px;flex-wrap:wrap}.sub img{width:18px;height:18px}
.big{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;margin:16px 0 6px}
.big b{font-size:34px;line-height:1;font-weight:900;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.big span{color:var(--tx2);font-size:13px}
.bar{height:8px;border-radius:99px;background:var(--bg2);overflow:hidden}.bar i{display:block;height:100%;border-radius:inherit;background:var(--tc,var(--ac))}
.kv{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin-top:14px}
.kv div{background:var(--bg2);border-radius:10px;padding:9px 11px}.kv dt{font-size:11px;color:var(--tx2);text-transform:uppercase;letter-spacing:.04em}.kv dd{margin:2px 0 0;font-weight:700}
.gauge{position:relative;margin:22px 0 30px}.gauge .bar{height:12px}
.mk{position:absolute;top:-4px;bottom:-4px;width:2px;background:var(--tx2)}
.mk span{position:absolute;top:20px;left:50%;transform:translateX(-50%);font-size:10px;color:var(--tx2);white-space:nowrap}
.mk:nth-of-type(odd) span{top:-16px}
.rows{list-style:none;margin:10px 0 0;padding:0}
.row{display:grid;grid-template-columns:26px 30px minmax(0,1fr) 30% 120px;gap:8px;align-items:center;padding:6px 4px;border-top:1px solid var(--ln);cursor:pointer;border-radius:8px}
.row:hover{background:var(--bg2)}.row .n{color:var(--tx2);font-size:12px;text-align:right;font-variant-numeric:tabular-nums}
.row img{width:30px;height:30px;border-radius:50%;object-fit:cover;object-position:top;background:var(--bg2)}
.row .nm{min-width:0}.row .nm b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:650}.row .nm small{color:var(--tx2);font-size:12px}
.row .v{font-weight:750;font-variant-numeric:tabular-nums;text-align:right;white-space:nowrap}.row .v small{display:block;font-weight:500;color:var(--tx2);font-size:11px}
.row .bar{height:6px}
@media (max-width:440px){.row{grid-template-columns:26px 30px minmax(0,1fr) 104px}.row .bar{display:none}}
[data-theme=dark] .bar i{background:color-mix(in srgb,var(--tc,var(--ac)) 70%,#fff)}[data-theme=dark] .ph{border-color:color-mix(in srgb,var(--tc,var(--ac)) 70%,#fff)}
.tabs{display:flex;gap:6px;flex-wrap:wrap;margin:14px 0 4px}
.tabs button{border:1px solid var(--ln);background:none;border-radius:99px;padding:5px 11px;font-size:12px;cursor:pointer}
.tabs button[aria-pressed=true]{background:var(--tx);color:var(--bg);border-color:var(--tx)}
.meta{color:var(--tx2);font-size:13px;margin:2px 0 0}
.ft{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:16px;padding-top:12px;border-top:1px solid var(--ln);font-size:12px;color:var(--tx2);flex-wrap:wrap}
.btn{display:inline-flex;align-items:center;gap:6px;background:var(--ac);color:#fff;text-decoration:none;font-weight:700;border-radius:99px;padding:7px 14px;font-size:13px;border:0;cursor:pointer}
.back{background:none;border:0;color:var(--tx2);cursor:pointer;padding:0;margin:0 0 10px;font-size:13px}
.up{color:#d9480f}.dn{color:#2b8a3e}
.empty{color:var(--tx2);padding:20px 0;text-align:center}
`;

// Plain ES2017, no build step; runs inside the host's sandboxed frame.
const JS = `
(function(){
var ORIGIN=__ORIGIN__,SITE='https://nbasalaries.com',root=document.getElementById('app'),host={},nextId=1,waiting={},stack=[],last=null;
function send(m){parent.postMessage(m,'*')}
function request(method,params){var id=nextId++;send({jsonrpc:'2.0',id:id,method:method,params:params||{}});return new Promise(function(ok,no){waiting[id]=[ok,no];setTimeout(function(){if(waiting[id]){delete waiting[id];no(new Error('timeout'))}},20000)})}
function notify(method,params){send({jsonrpc:'2.0',method:method,params:params||{}})}
addEventListener('message',function(e){var m=e.data;if(!m||m.jsonrpc!=='2.0'||e.source!==parent)return;
  if(m.id!=null&&!m.method){var w=waiting[m.id];if(w){delete waiting[m.id];m.error?w[1](m.error):w[0](m.result)}return}
  if(m.id!=null){send({jsonrpc:'2.0',id:m.id,result:{}});return}
  if(m.method==='ui/notifications/tool-result'){stack=[];show(m.params)}
  else if(m.method==='ui/notifications/host-context-changed')theme(m.params)});
function theme(c){if(!c)return;if(c.theme)document.documentElement.dataset.theme=c.theme;var v=c.styles&&c.styles.variables;if(v)for(var k in v)if(v[k])document.documentElement.style.setProperty(k,v[k])}
request('ui/initialize',{appInfo:{name:'nbasalaries-salary-card',version:'1.0.0'},appCapabilities:{availableDisplayModes:['inline']},protocolVersion:'2026-01-26'}).then(function(r){host=r.hostCapabilities||{};theme(r.hostContext);notify('ui/notifications/initialized')}).catch(function(){});
if(window.ResizeObserver)new ResizeObserver(function(){notify('ui/notifications/size-changed',{height:Math.ceil(document.documentElement.getBoundingClientRect().height)})}).observe(document.documentElement);

function h(tag,attrs){var el=document.createElement(tag);for(var k in attrs||{}){var v=attrs[k];if(v==null||v===false)continue;if(k==='text')el.textContent=v;else if(k==='style')el.style.cssText=v;else if(k.slice(0,2)==='on')el.addEventListener(k.slice(2),v);else el.setAttribute(k,v)}for(var i=2;i<arguments.length;i++){var c=arguments[i];if(c==null||c===false)continue;if(Array.isArray(c))c.forEach(function(x){x&&el.appendChild(x)});else el.appendChild(typeof c==='string'?document.createTextNode(c):c)}return el}
function money(v){if(v==null)return '';var a=Math.abs(v),s=a>=1e9?(a/1e9).toFixed(2)+'B':a>=1e6?(a/1e6).toFixed(a>=1e8?0:1)+'M':a>=1e3?Math.round(a/1e3)+'K':String(a);return (v<0?'\\u2212':'')+'$'+s}
function full(v){return v==null?'':'$'+Math.round(v).toLocaleString('en-US')}
function signed(v){return v==null?'':(v>0?'+':v<0?'\\u2212':'')+money(Math.abs(v))}
function img(p){return p?ORIGIN+p:''}
function local(u){try{var x=new URL(u);return x.origin===SITE?ORIGIN+x.pathname:u}catch(e){return u}}
function open(u){var href=u;if(host.openLinks)request('ui/open-link',{url:href}).then(function(r){if(r&&r.isError)window.open(href,'_blank')}).catch(function(){window.open(href,'_blank')});else window.open(href,'_blank')}
function link(text,url,cls){return h('a',{href:url,class:cls,target:'_blank',rel:'noopener',onclick:function(e){e.preventDefault();open(url)}},text)}
function look(u){return (last&&last.looks&&last.looks[u])||{}}
function photo(u,size,cls){var l=look(u);var src=l.photo?img(l.photo+(size==='t'?'-t.avif':'-360.avif')):img('/img/player.svg');return h('img',{class:cls,src:src,alt:'',width:size==='t'?30:76,height:size==='t'?30:76,onerror:function(){this.onerror=null;this.src=img('/img/player.svg')}})}
function logo(u,cls,s){var l=look(u);return l.logo?h('img',{class:cls,src:img(l.logo),alt:'',width:s||18,height:s||18}):null}
function tc(u){var l=look(u);return l.color?'--tc:'+l.color:null}
function foot(url,label){return h('div',{class:'ft'},h('span',null,'NBA Salaries \\u00b7 '+(last&&last.season||'')+' season'),url?link(label||'Open on NBA Salaries',url,'btn'):null)}
function bar(pct,style){return h('div',{class:'bar',style:style},h('i',{style:'width:'+Math.max(1.5,Math.min(100,pct||0)).toFixed(1)+'%'}))}
function kv(pairs){return h('dl',{class:'kv'},pairs.filter(function(p){return p[1]!=null&&p[1]!==''}).map(function(p){return h('div',null,h('dt',{text:p[0]}),h('dd',{text:String(p[1]),title:p[2]||null}))}))}
function playerRow(p,i,max,val,sub,noTeam){return h('li',{class:'row',style:tc(p.url),tabindex:'0',role:'link',onclick:function(){drill(p)},onkeydown:function(e){if(e.key==='Enter')drill(p)}},
  h('span',{class:'n',text:String(p.rank||i+1)}),photo(p.url,'t'),h('span',{class:'nm'},h('b',{text:p.name}),h('small',{text:[noTeam?null:p.team,p.position,noTeam&&p.age?'Age '+p.age:null].filter(Boolean).join(' \\u00b7 ')})),bar(max?100*(val(p)||0)/max:0),h('span',{class:'v'},money(val(p)),sub?h('small',{text:sub(p)}):null))}
function drill(p){if(host.serverTools){var cur=root.firstChild;request('tools/call',{name:'get_player',arguments:{name:p.name}}).then(function(r){if(r&&!r.isError&&r.structuredContent){stack.push(cur);render(r)}else open(p.url)}).catch(function(){open(p.url)})}else open(p.url)}
function back(){var prev=stack.pop();if(prev){root.replaceChildren(prev)}}

function playerCard(p,d){
  var thr=d.thresholds||{};var share=p.cap_share_pct!=null?p.cap_share_pct:(thr.salary_cap&&p.salary?100*p.salary/thr.salary_cap:null);
  return h('div',{class:'c',style:tc(p.url)},stack.length?h('button',{class:'back',onclick:back},'Back'):null,
    h('div',{class:'hd'},photo(p.url,'360','ph'),h('div',null,h('h1',{text:p.name}),h('div',{class:'sub'},logo(p.url),h('span',{text:[p.team,p.position,p.age?'Age '+p.age:null].filter(Boolean).join(' \\u00b7 ')})))),
    h('div',{class:'big'},h('b',{text:money(p.salary),title:full(p.salary)}),h('span',{text:(d.season||'')+' salary \\u00b7 #'+p.rank+' of '+(thr.players||'')+(share!=null?' \\u00b7 '+share.toFixed(1)+'% of the cap':'')})),
    share!=null?bar(share):null,
    kv([['Contract',p.contract_type],['Contract value',money(p.contract_value),full(p.contract_value)],['Guaranteed',money(p.guaranteed),full(p.guaranteed)],['Signed through',p.contract_through],['Option',p.option],['Free agency',p.free_agency],['Last season',money(p.salary_prev),full(p.salary_prev)],['Career earnings',money(p.career_earnings),full(p.career_earnings)],['Net worth (est.)',money(p.net_worth_estimate)]]),
    foot(local(p.url),'Full contract history'))}

function teamCard(t,roster,d){
  var thr=d.thresholds||{},tax=t.tax_salary!=null?t.tax_salary:t.payroll,top=Math.max(tax,thr.second_apron||0)*1.06,max=roster.reduce(function(m,p){return Math.max(m,p.salary||0)},0);
  var marks=[['Cap',thr.salary_cap],['Tax',thr.luxury_tax_line],['1st apron',thr.first_apron],['2nd apron',thr.second_apron]].filter(function(m){return m[1]});
  var over=t.vs_luxury_tax_line;
  return h('div',{class:'c',style:tc(t.url)},
    h('div',{class:'hd'},logo(t.url,'lg',52),h('div',null,h('h1',{text:t.name}),h('div',{class:'sub',text:[t.conference+' Conference',t.division+' Division','#'+t.rank+' payroll'].join(' \\u00b7 ')}))),
    h('div',{class:'big'},h('b',{text:money(t.payroll),title:full(t.payroll)}),h('span',{text:(d.season||'')+' cap payroll'})),
    h('p',{class:'meta'},signed(t.vs_salary_cap)+' against the cap \\u00b7 ',h('span',{class:over>0?'up':'dn',text:signed(over)+' against the tax line'}),t.luxury_tax_estimate?' \\u00b7 est. tax bill '+money(t.luxury_tax_estimate):''),
    h('div',{class:'gauge'},bar(100*tax/top),marks.map(function(m){return h('div',{class:'mk',style:'left:'+(100*m[1]/top).toFixed(2)+'%',title:m[0]+' '+full(m[1])},h('span',{text:m[0]}))})),
    h('ul',{class:'rows'},roster.map(function(p,i){return playerRow(p,i,max,function(x){return x.salary},function(x){return x.contract_through?'thru '+x.contract_through:''},true)})),
    foot(local(t.url),'Full payroll and future salaries'))}

function listPlayers(d){
  var rows=d.players||[],mode='salary';var box=h('ul',{class:'rows'});
  var modes=[['salary','Salary',function(p){return p.salary}],['age','Age',function(p){return p.age}]];
  function draw(){var m=modes.filter(function(x){return x[0]===mode})[0],sorted=rows.slice();if(mode==='age')sorted.sort(function(a,b){return (b.age||0)-(a.age||0)});var max=sorted.reduce(function(a,p){return Math.max(a,m[2](p)||0)},0);
    box.replaceChildren.apply(box,sorted.map(function(p,i){var r=playerRow(p,i,max,mode==='age'?function(x){return x.salary}:m[2],function(x){return mode==='age'?'Age '+x.age:(x.contract_through?'thru '+x.contract_through:'')});if(mode==='age')r.querySelector('.bar i').style.width=(100*(p.age||0)/max).toFixed(1)+'%';return r}));
    tabs.querySelectorAll('button').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.m===mode))})}
  var tabs=h('div',{class:'tabs'},modes.map(function(m){return h('button',{'data-m':m[0],onclick:function(){mode=m[0];draw()}},m[1])}));
  var el=h('div',{class:'c'},h('h1',{text:(d.total||rows.length)+' players'}),h('p',{class:'meta',text:'Combined '+money(d.combined_salary)+' \\u00b7 average '+money(d.average_salary)+(d.total>rows.length?' \\u00b7 showing '+(d.offset+1)+' to '+(d.offset+rows.length):'')}),tabs,box,foot(local(SITE+'/'),'All salaries'));
  draw();return el}

function listTeams(d){
  var rows=d.teams||[],thr=d.thresholds||{},max=Math.max(rows.reduce(function(m,t){return Math.max(m,t.payroll)},0),thr.luxury_tax_line||0);
  return h('div',{class:'c'},h('h1',{text:(d.total||rows.length)+' team payrolls'}),h('p',{class:'meta',text:'Salary cap '+money(thr.salary_cap)+' \\u00b7 tax line '+money(thr.luxury_tax_line)}),
    h('ul',{class:'rows'},rows.map(function(t,i){return h('li',{class:'row',style:tc(t.url),tabindex:'0',role:'link',onclick:function(){open(local(t.url))}},h('span',{class:'n',text:String(t.rank)}),logo(t.url,null,30)||h('span'),h('span',{class:'nm'},h('b',{text:t.name}),h('small',{text:t.division})),bar(100*t.payroll/max),h('span',{class:'v'},money(t.payroll),t.luxury_tax_estimate?h('small',{text:'tax '+money(t.luxury_tax_estimate)}):null))})),
    foot(local(SITE+'/teams/'),'All team payrolls'))}

function compare(d){
  var ps=d.players||[],mode=0,box=h('ul',{class:'rows'});
  var modes=[['Salary',function(p){return p.salary}],['Contract value',function(p){return p.contract_value}],['Guaranteed',function(p){return p.guaranteed}],['Career earnings',function(p){return p.career_earnings}]];
  function draw(){var f=modes[mode][1],max=ps.reduce(function(m,p){return Math.max(m,f(p)||0)},0),first=f(ps[0])||0;
    box.replaceChildren.apply(box,ps.map(function(p,i){return playerRow(p,i,max,f,function(x){return i===0?(x.contract_through?'thru '+x.contract_through:''):signed((f(x)||0)-first)+' vs '+ps[0].name.split(' ').pop()})}));
    tabs.querySelectorAll('button').forEach(function(b,i){b.setAttribute('aria-pressed',String(i===mode))})}
  var tabs=h('div',{class:'tabs'},modes.map(function(m,i){return h('button',{onclick:function(){mode=i;draw()}},m[0])}));
  var el=h('div',{class:'c'},h('h1',{text:ps.map(function(p){return p.name.split(' ').pop()}).join(' vs ')}),h('p',{class:'meta',text:(d.season||'')+' salaries and contracts'}),tabs,box,foot(local(SITE+'/compare/'),'Compare on NBA Salaries'));
  draw();return el}

function render(r){
  var d=r.structuredContent||{};try{if(!r.structuredContent&&r.content&&r.content[0])d=JSON.parse(r.content[0].text)}catch(e){}
  var meta=(r._meta&&r._meta['com.nbasalaries/view'])||{};last={looks:meta.looks||{},season:meta.season,thresholds:meta.thresholds};d.season=meta.season;d.thresholds=meta.thresholds;
  var el;if(r.isError)el=h('div',{class:'c empty',text:(r.content&&r.content[0]&&r.content[0].text)||'No result.'});
  else if(d.player)el=playerCard(d.player,d);else if(d.team)el=teamCard(d.team,d.roster||[],d);
  else if(d.players&&d.players.length&&'salary_vs_first' in d.players[0])el=compare(d);else if(d.players)el=listPlayers(d);else if(d.teams)el=listTeams(d);
  else el=h('div',{class:'c empty',text:'No salary data in this result.'});
  root.replaceChildren(el)}
function show(r){if(r)render(r)}
})();
`;

export function viewHtml(origin: string): string {
  const js = JS.replace('__ORIGIN__', JSON.stringify(origin));
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>NBA Salaries</title><style>${CSS}</style></head><body><div id="app"><div class="c empty">Loading salary card</div></div><script>${js}</script></body></html>`;
}
