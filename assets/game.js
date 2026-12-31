'use strict';

// Regras puras: também usadas pelos testes automatizados.
const LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
const LEVELS = ['easy','medium','hard'];
const LEVEL_NAMES = {easy:'fácil',medium:'média',hard:'difícil'};
const available = board => board.flatMap((mark,i) => mark === '' ? [i] : []);
function outcome(board) {
  for (const line of LINES) {
    const [a,b,c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) return {winner:board[a],line};
  }
  return available(board).length ? null : {winner:'draw',line:[]};
}
function minimax(board,turn,depth=0) {
  const result=outcome(board);
  if(result) return result.winner==='O'?10-depth:result.winner==='X'?depth-10:0;
  let best=turn==='O'?-Infinity:Infinity;
  for(const i of available(board)) {
    board[i]=turn;
    const score=minimax(board,turn==='O'?'X':'O',depth+1);
    board[i]='';
    best=turn==='O'?Math.max(best,score):Math.min(best,score);
  }
  return best;
}
function chooseMove(board,level,random=Math.random) {
  const moves=available(board);
  if(!moves.length || outcome(board)) return null;
  const pick=choices=>choices[Math.min(choices.length-1,Math.floor(random()*choices.length))];
  const trial=(i,mark)=>{board[i]=mark;const win=outcome(board)?.winner===mark;board[i]='';return win;};
  if(level==='easy') return pick(moves);
  if(level==='medium') {
    for(const mark of ['O','X']) {
      const i=moves.find(i=>trial(i,mark));
      if(i!==undefined) return i;
    }
    return pick(moves);
  }
  let best=-Infinity, choices=[];
  for(const i of moves) {
    board[i]='O';const score=minimax(board,'X');board[i]='';
    if(score>best){best=score;choices=[i];}
    else if(score===best) choices.push(i);
  }
  return pick(choices);
}
function validScore(value) {
  return value && ['X','O','draw'].every(k=>Number.isSafeInteger(value[k])&&value[k]>=0);
}
function readObject(storage,key) {
  try {
    const value=JSON.parse(storage.getItem(key)||'{}');
    return value && typeof value==='object'&&!Array.isArray(value)?value:{};
  } catch { return {}; }
}
function writeObject(storage,key,value) {
  try { storage.setItem(key,JSON.stringify(value)); } catch {}
}

// Interface. Nenhuma biblioteca externa ou serviço remoto é usado.
function initGame(doc, win) {
  const $=id=>doc.getElementById(id);
  const cells=[...doc.querySelectorAll('.cell')];
  const levelButtons=[...doc.querySelectorAll('[data-level]')];
  const scoreKey='hardlife-tic-tac-toe-v1';
  const settingsKey='hardlife-tic-tac-toe-settings-v2';
  // Alguns navegadores restringem o próprio acesso a localStorage.
  let storage;
  try {storage=win.localStorage;}catch{}
  const scores=readObject(storage,scoreKey);
  const settings=readObject(storage,settingsKey);
  let level=LEVELS.includes(settings.level)?settings.level:'medium';
  let soundEnabled=settings.sound===true, audioContext=null;
  let mode='solo',screen='home',board=Array(9).fill(''),turn='X',result=null,lastMove=null;
  let aiTimer=null,celebrationTimer=null,roundToken=0;

  const scoreId=()=>mode==='solo'?'solo-'+level:'local';
  function getScore() {
    const key=scoreId();
    if(!validScore(scores[key])) scores[key]={X:0,O:0,draw:0};
    return scores[key];
  }
  function saveSettings() {
    writeObject(storage,settingsKey,{level,sound:soundEnabled});
  }
  function paintSettings() {
    for(const button of levelButtons) button.setAttribute('aria-pressed',String(button.dataset.level===level));
    $('sound').setAttribute('aria-pressed',String(soundEnabled));
    $('sound').title=soundEnabled?'Desativar sons':'Ativar sons';
    $('sound').setAttribute('aria-label',soundEnabled?'Som ativado. Desativar sons':'Som desativado. Ativar sons');
  }

  // Efeitos percussivos breves, sintetizados no dispositivo, sem música.
  function sound(kind) {
    if(!soundEnabled) return;
    try {
      const Audio=win.AudioContext||win.webkitAudioContext;
      if(!Audio) return;
      if(!audioContext) audioContext=new Audio();
      if(audioContext.state==='suspended') audioContext.resume().catch(()=>{});
      const now=audioContext.currentTime;
      const duration=kind==='win'?.22:kind==='draw'?.12:.065;
      // Ruído filtrado com envelope curto: clique/tap, sem melodia.
      const count=Math.ceil(audioContext.sampleRate*duration);
      const buffer=audioContext.createBuffer(1,count,audioContext.sampleRate);
      const output=buffer.getChannelData(0);
      for(let i=0;i<count;i++) output[i]=(Math.random()*2-1)*Math.exp(-i/count*8);
      const source=audioContext.createBufferSource(),filter=audioContext.createBiquadFilter(),gain=audioContext.createGain();
      source.buffer=buffer;filter.type='lowpass';filter.frequency.value=kind==='win'?1600:kind==='O'?1050:kind==='draw'?600:2400;
      gain.gain.setValueAtTime(0.18,now);gain.gain.exponentialRampToValueAtTime(0.001,now+duration);
      source.connect(filter);filter.connect(gain);gain.connect(audioContext.destination);
      source.start(now);source.stop(now+duration);
    }catch{}
  }

  function renderScore(animated=false) {
    const s=getScore();
    $('score-x').textContent=s.X;
    $('score-o').textContent=s.O;
    $('score-draw').textContent=s.draw;
    $('label-x').textContent=mode==='solo'?'Você':'Jogador X';
    $('label-o').textContent=mode==='solo'?'Computador':'Jogador O';
    for(const k of ['X','O','draw']) {
      const el=$('card-'+k.toLowerCase());
      el.classList.toggle('active',!result&&k===turn);
      el.classList.toggle('scored',Boolean(animated&&result&&k===result.winner));
    }
  }
  function statusContent() {
    if(result) {
      if(result.winner==='draw') return {mark:'draw',title:'Deu velha!',detail:'Ninguém venceu desta vez.'};
      const mark=result.winner;
      if(mode==='solo') return {mark,title:mark==='X'?'Você venceu!':'O computador venceu!',detail:mark==='X'?'Excelente jogada.':'Tente uma nova partida.'};
      return {mark,title:'Jogador '+mark+' venceu!',detail:'Três em linha. Bom jogo!'};
    }
    if(mode==='solo'&&turn==='O') return {mark:turn,title:'Computador pensando',detail:'Preparando a próxima jogada…'};
    return {mark:turn,title:mode==='solo'?'Sua vez':'Vez do jogador '+turn,detail:'Escolha uma casa vazia.'};
  }
  function render(animated=false) {
    const cpuTurn=mode==='solo'&&turn==='O'&&!result, locked=Boolean(result)||cpuTurn;
    cells.forEach((cell,i)=>{
      const mark=board[i];
      cell.dataset.mark=mark;
      cell.disabled=Boolean(mark)||locked;
      cell.setAttribute('aria-label','Linha '+(Math.floor(i/3)+1)+', coluna '+(i%3+1)+': '+(mark||'vazia'));
      cell.classList.toggle('winning',Boolean(result?.line.includes(i)));
      cell.classList.toggle('finished',Boolean(result));
      cell.classList.toggle('just-played',Boolean(animated&&i===lastMove));
      cell.firstElementChild.className='piece'+(mark?' piece-'+mark.toLowerCase():'');
    });
    const copy=statusContent();
    $('turn-status').dataset.mark=copy.mark;
    $('turn-piece').className='piece'+(copy.mark==='draw'?'':' piece-'+copy.mark.toLowerCase());
    $('status').textContent=copy.title;
    $('status-detail').textContent=copy.detail;
    $('thinking').hidden=!cpuTurn;
    $('game').classList.toggle('is-finished',Boolean(result));
    $('new-label').textContent=result?'Jogar novamente':'Reiniciar partida';
    renderScore(animated&&Boolean(result));
  }

  function stopRoundTimers() {
    roundToken++;
    if(aiTimer!==null) win.clearTimeout(aiTimer);
    if(celebrationTimer!==null) win.clearTimeout(celebrationTimer);
    aiTimer=null;celebrationTimer=null;
    $('celebration').replaceChildren();
  }
  function newGame() {
    stopRoundTimers();
    board=Array(9).fill('');turn='X';result=null;lastMove=null;
    render();
  }
  function showGame(nextMode) {
    mode=nextMode;screen='game';
    $('home').hidden=true;$('game').hidden=false;
    $('game-heading').textContent=mode==='solo'?'Partida solo':'Dois jogadores';
    $('game-subtitle').textContent=mode==='solo'?'Dificuldade '+LEVEL_NAMES[level]:'Multiplayer local';
    newGame();
    $('game-heading').focus({preventScroll:true});
    win.scrollTo({top:0,behavior:'instant'});
  }
  function showHome() {
    stopRoundTimers();screen='home';
    $('game').hidden=true;$('home').hidden=false;
    win.scrollTo({top:0,behavior:'instant'});
    $('start-solo').focus({preventScroll:true});
  }
  function celebrate() {
    if(win.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    if(mode==='solo'&&result?.winner==='O') return;
    const host=$('celebration');host.replaceChildren();
    const color=result?.winner==='X'?'#ff927e':'#79e6df';
    const colors=[color,'#d9f976','#f4f6ff'];
    for(let i=0;i<18;i++) {
      const p=doc.createElement('span');p.className='confetti';
      const angle=2*Math.PI*i/18;
      const dx=Math.cos(angle)*(85+Math.random()*105),dy=Math.sin(angle)*(85+Math.random()*105);
      for(const [key,value] of Object.entries({
        '--start-x':50+Math.random()*8-4+'%','--start-y':50+Math.random()*8-4+'%',
        '--size':4+Math.random()*5+'px','--dx':dx+'px','--dy':dy+'px',
        '--delay':Math.random()*.12+'s','--color':colors[i%colors.length]
      }))p.style.setProperty(key,value);
      host.append(p);
    }
    celebrationTimer=win.setTimeout(()=>{celebrationTimer=null;host.replaceChildren();},1100);
  }
  function play(i) {
    if(screen!=='game'||result||!Number.isInteger(i)||i<0||i>8||board[i]!=='') return false;
    const mark=turn;
    board[i]=mark;lastMove=i;result=outcome(board);
    if(result) {
      getScore()[result.winner]++;
      writeObject(storage,scoreKey,scores);
    } else {
      turn=mark==='X'?'O':'X';
    }
    sound(result?(result.winner==='draw'?'draw':'win'):mark);
    render(true);
    if(result&&result.winner!=='draw') celebrate();
    if(!result&&mode==='solo'&&turn==='O') {
      const token=roundToken;
      aiTimer=win.setTimeout(()=>{
        aiTimer=null;
        if(screen!=='game'||mode!=='solo'||result||turn!=='O'||token!==roundToken) return;
        const move=chooseMove(board,level);
        if(move!==null) play(move);
      },430);
    }
    return true;
  }

  cells.forEach((cell,i)=>{
    cell.addEventListener('click',()=>{if(mode==='solo'&&turn!=='X')return;play(i);});
    cell.addEventListener('keydown',event=>{
      const offsets={ArrowLeft:-1,ArrowRight:1,ArrowUp:-3,ArrowDown:3};
      if(!(event.key in offsets))return;
      event.preventDefault();
      const step=offsets[event.key];
      let next=i+step;
      while(next>=0&&next<9) {
        if((step===1||step===-1)&&Math.floor(next/3)!==Math.floor(i/3))break;
        if(!cells[next].disabled){cells[next].focus();break;}
        next+=step;
      }
    });
  });
  levelButtons.forEach(button=>button.addEventListener('click',()=>{
    if(!LEVELS.includes(button.dataset.level))return;
    level=button.dataset.level;paintSettings();saveSettings();sound('X');
  }));
  $('sound').addEventListener('click',()=>{soundEnabled=!soundEnabled;paintSettings();saveSettings();if(soundEnabled)sound('X');});
  $('start-solo').addEventListener('click',()=>{sound('X');showGame('solo');});
  $('start-local').addEventListener('click',()=>{sound('X');showGame('local');});
  $('back').addEventListener('click',()=>showHome());
  $('brand').addEventListener('click',event=>{event.preventDefault();if(screen==='game')showHome();});
  $('new').addEventListener('click',()=>{sound('X');newGame();});
  $('reset').addEventListener('click',()=>{
    scores[scoreId()]={X:0,O:0,draw:0};
    writeObject(storage,scoreKey,scores);
    newGame();
  });
  paintSettings();
  render();
}
if(typeof module!=='undefined'&&module.exports) module.exports={outcome,chooseMove,minimax,validScore,initGame};
if(typeof document!=='undefined') initGame(document,window);
