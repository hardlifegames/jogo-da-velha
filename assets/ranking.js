'use strict';

// Histórico local: só partidas concluídas, com pelo menos um nome informado.
// Não é enviado a nenhum servidor.
const HISTORY_KEY='hardlife-tic-tac-toe-history-v1';
const RANK_FILTERS=['all','local','solo'];
const RANK_LEVELS=['easy','medium','hard'];
const RANK_LEVEL_NAMES={easy:'Fácil',medium:'Média',hard:'Difícil'};
function cleanName(value) {
  if(typeof value!=='string') return '';
  const cleaned=value.normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f]/g,' ').replace(/\s+/gu,' ').trim();
  return Array.from(cleaned).slice(0,30).join('').trim();
}
const nameKey=name=>cleanName(name).toLocaleLowerCase('pt-BR');
function normalizeMatch(value) {
  if(!value||typeof value!=='object'||typeof value.id!=='string'||!value.id||value.id.length>100||
     !Number.isFinite(value.at)||value.at<0||value.at>8.64e15||
     !['local','solo'].includes(value.mode)||!['X','O','draw'].includes(value.winner)) return null;
  const x=cleanName(value.x),o=value.mode==='local'?cleanName(value.o):'';
  if(!x&&!o) return null;
  if(x&&o&&nameKey(x)===nameKey(o)) return null;
  if(value.mode==='solo'&&(!x||!RANK_LEVELS.includes(value.level)))return null;
  return {id:value.id,at:value.at,mode:value.mode,level:value.mode==='solo'?value.level:null,x,o,winner:value.winner};
}
function mergeMatches(...lists) {
  const byId=new Map();
  for(const list of lists) {
    for(const value of list||[]) {
      const m=normalizeMatch(value);
      if(m&&!byId.has(m.id))byId.set(m.id,m);
    }
  }
  return [...byId.values()].sort((a,b)=>a.at-b.at);
}
function loadMatches(storage) {
  try{
    const raw=storage.getItem(HISTORY_KEY);
    if(!raw)return {matches:[],ok:true};
    const parsed=JSON.parse(raw);
    if(parsed?.version!==1||!Array.isArray(parsed.matches))return {matches:[],ok:false};
    return {matches:mergeMatches(parsed.matches),ok:true};
  }catch{return {matches:[],ok:false};}
}
function createHistory(storage) {
  const initial=loadMatches(storage);
  let all=initial.matches;
  let healthy=initial.ok;
  return {
    list(){
      const current=loadMatches(storage);
      if(current.ok){all=mergeMatches(current.matches,all);const persisted=new Set(current.matches.map(m=>m.id));healthy=all.every(m=>persisted.has(m.id));}
      else healthy=false;
      return all.slice();
    },
    append(value) {
      const match=normalizeMatch(value);
      if(!match)return {recorded:false,persisted:false};
      const current=loadMatches(storage);
      all=mergeMatches(current.matches,all,[match]);
      if(!current.ok){healthy=false;return {recorded:true,persisted:false};}
      try {
        storage.setItem(HISTORY_KEY,JSON.stringify({version:1,matches:all}));
        healthy=true;return {recorded:true,persisted:true};
      } catch {healthy=false;return {recorded:true,persisted:false};}
    },
    get healthy(){return healthy;}
  };
}
const emptyStats=()=>({played:0,wins:0,draws:0,losses:0,points:0,currentType:null,currentCount:0,bestWins:0,bestLosses:0,bestDraws:0,last:[]});
function applyResult(stats,result) {
  stats.played++;
  if(result==='W'){stats.wins++;stats.points+=3;}
  else if(result==='D'){stats.draws++;stats.points++;}
  else stats.losses++;
  if(stats.currentType===result)stats.currentCount++;
  else {stats.currentType=result;stats.currentCount=1;}
  const key={W:'bestWins',L:'bestLosses',D:'bestDraws'}[result];
  stats[key]=Math.max(stats[key],stats.currentCount);
  stats.last.push(result);
  if(stats.last.length>5)stats.last.shift();
  return stats;
}
const resultFor=(match,mark)=>match.winner==='draw'?'D':match.winner===mark?'W':'L';
const modeMatch=(m,filter)=>filter==='all'||m.mode===filter;
function buildRanking(matches,filter='all') {
  const players=new Map();
  for(const match of mergeMatches(matches).filter(m=>modeMatch(m,filter))) {
    for(const mark of ['X','O']) {
      if(match.mode==='solo'&&mark==='O')continue;
      const name=mark==='X'?match.x:match.o;
      if(!name)continue;
      const key=nameKey(name);
      let p=players.get(key);
      if(!p){p={key,name,stats:emptyStats(),groups:new Map()};players.set(key,p);}
      p.name=name;
      const result=resultFor(match,mark);
      applyResult(p.stats,result);
      const other=mark==='X'?match.o:match.x;
      const groupKey=match.mode==='solo'?'solo:'+match.level:other?'local:name:'+nameKey(other):'local:guest';
      let group=p.groups.get(groupKey);
      if(!group){
        group={kind:match.mode,label:match.mode==='solo'?'Computador · '+RANK_LEVEL_NAMES[match.level]:(other||'Convidado sem nome'),stats:emptyStats()};
        p.groups.set(groupKey,group);
      }
      if(match.mode==='local'&&other)group.label=other;
      applyResult(group.stats,result);
    }
  }
  return [...players.values()].sort((a,b)=>b.stats.points-a.stats.points||b.stats.wins-a.stats.wins||a.stats.losses-b.stats.losses||a.name.localeCompare(b.name,'pt-BR'));
}
function streakLabel(stats) {
  if(!stats.currentCount)return '—';
  const n=stats.currentCount, label={W:n===1?'vitória':'vitórias',L:n===1?'derrota':'derrotas',D:n===1?'empate':'empates'}[stats.currentType];
  return n+' '+label;
}
function winRate(stats){return stats.played?Math.round(stats.wins/stats.played*100):0;}
function playerNames(matches) {
  const names=new Map();
  for(const m of mergeMatches(matches)){if(m.x)names.set(nameKey(m.x),m.x);if(m.o)names.set(nameKey(m.o),m.o);}
  return [...names.values()].sort((a,b)=>a.localeCompare(b,'pt-BR'));
}

function renderRankings(doc,root,matches,filter) {
  root.replaceChildren();
  const el=(tag,cls,text)=>{const e=doc.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
  const put=(container,...children)=>{for(const c of children)container.append(c);return container;};
  const ranked=buildRanking(matches,filter);
  const filtered=mergeMatches(matches).filter(m=>modeMatch(m,filter));
  const metric=(label,value,cls='')=>put(el('div','rank-metric '+cls),el('strong','',String(value)),el('span','',label));
  const sequence=stats=>{
    const row=el('div','sequence-row');
    for(const type of stats.last) {
      const symbol={W:'V',D:'E',L:'D'}[type];
      const label={W:'Vitória',D:'Empate',L:'Derrota'}[type];
      const item=el('span','sequence-dot result-'+type.toLowerCase(),symbol);
      item.title=label;row.append(item);
    }
    row.setAttribute('aria-label','Últimos resultados, do mais antigo ao mais recente: '+stats.last.map(t=>({W:'vitória',D:'empate',L:'derrota'}[t])).join(', '));
    return row;
  };
  if(!ranked.length){
    const empty=el('div','ranking-empty');
    put(empty,el('div','empty-symbol','X O'),el('h2','','Ainda não há resultados'),el('p','','Informe um nome e conclua uma partida para começar o seu histórico.'));
    root.append(empty);return 0;
  }
  const summary=el('div','ranking-overview');
  put(summary,metric('Jogadores',ranked.length),metric('Partidas',filtered.length),metric('Líder',ranked[0].name,'leader-metric'));
  root.append(summary);
  const list=el('div','ranking-list');
  ranked.forEach((p,i)=>{
    const s=p.stats, card=el('article','rank-card'+(i===0?' rank-leader':''));
    const header=el('div','rank-card-header');
    const index=el('div','rank-position',String(i+1));
    const identity=put(el('div','rank-person'),el('h3','rank-name',p.name),el('p','rank-meta',s.played+' '+(s.played===1?'partida':'partidas')+' · '+winRate(s)+'% de vitórias'));
    const points=put(el('div','rank-points'),el('strong','',String(s.points)),el('span','','pts'));
    put(header,index,identity,points);
    const counts=put(el('div','rank-counts'),metric('Vitórias',s.wins,'win-metric'),metric('Empates',s.draws),metric('Derrotas',s.losses,'loss-metric'));
    const streaks=el('div','rank-streaks');
    const current=put(el('div','rank-streak-current'),el('span','','Sequência atual'),el('strong',s.currentType?'streak-'+s.currentType.toLowerCase():'',streakLabel(s)));
    const historical=put(el('div','rank-streak-records'),el('span','','Recordes seguidos'),el('strong','',s.bestWins+' V · '+s.bestDraws+' E · '+s.bestLosses+' D'));
    put(streaks,current,historical,sequence(s));
    const details=el('details','rank-details');
    const label=filter==='solo'?'Desempenho por dificuldade':filter==='local'?'Histórico de confrontos':'Confrontos e dificuldades';
    const heading=el('summary','',label);details.append(heading);
    for(const g of p.groups.values()) {
      const group=el('div','group-card');
      put(group,el('h4','',g.label),el('p','group-record',g.stats.wins+' V · '+g.stats.draws+' E · '+g.stats.losses+' D · '+g.stats.played+' '+(g.stats.played===1?'partida':'partidas')),
        el('p','group-streak','Atual: '+streakLabel(g.stats)+' · Recordes: '+g.stats.bestWins+' V / '+g.stats.bestDraws+' E / '+g.stats.bestLosses+' D'),sequence(g.stats));
      details.append(group);
    }
    put(card,header,counts,streaks,details);list.append(card);
  });
  root.append(list);
  const recent=el('section','recent-matches');
  recent.append(el('h2','','Últimas partidas'));
  filtered.slice(-10).reverse().forEach(m=>{
    const left=m.x||'Convidado sem nome',right=m.mode==='solo'?'Computador · '+RANK_LEVEL_NAMES[m.level]:(m.o||'Convidado sem nome');
    const winner=m.winner==='draw'?'Empate':(m.winner==='X'?left:m.mode==='solo'?'Computador':right)+' venceu';
    const row=el('div','recent-row');
    const matchLabel=put(el('div','recent-match-text'),el('strong','',left+' × '+right),el('span','',new Date(m.at).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'})));
    put(row,matchLabel,el('span','recent-result',winner));recent.append(row);
  });
  root.append(recent);
  return ranked.length;
}

const rankingApi={HISTORY_KEY,cleanName,nameKey,normalizeMatch,mergeMatches,createHistory,buildRanking,streakLabel,winRate,playerNames,renderRankings,RANK_FILTERS};
if(typeof module!=='undefined'&&module.exports)module.exports=rankingApi;
if(typeof window!=='undefined')window.HardlifeRanking=rankingApi;
