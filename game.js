(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const engine = window.FizzEngine;
  const game = document.querySelector('.game');
  const board = $('board'), play = $('play'), dialog = $('modal');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const names = ['체리 마티니','블루 하와이','오렌지 선라이즈','라임 모히토','포도 피즈','코코넛 콜라다'];
  const colors = ['#ff739c','#53f2ff','#ffc942','#aeff61','#d99aff','#ffda86'];
  // Small vector placeholders remain available while the shared atlas loads.
  const images = names.map((_, i) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(drinkSVG(i)));
  const art = type => {
    const img = document.createElement('span');
    img.className='drink-icon';
    img.setAttribute('aria-hidden','true');
    const {image,frames}=cellarArt;
    const [x,y,w,h]=frames[type];
    // Square crop with space for garnish, centred on the actual silhouette.
    const size=Math.max(w,h);
    const show=()=>{
      if(!image.naturalWidth)return;
      const px=100*(x+(w-size)/2)/(image.naturalWidth-size);
      const py=100*(y+(h-size)/2)/(image.naturalHeight-size);
      img.style.background='url(cellar.png) '+px+'% '+py+'% / '+
        image.naturalWidth/size*100+'% '+image.naturalHeight/size*100+'% no-repeat';
    };
    if(image.complete && image.naturalWidth)show();
    else {
      img.style.background='url("'+images[type]+'") center/contain no-repeat';
      image.addEventListener('load',show,{once:true});
    }
    return img;
  };
  document.querySelector('link[rel=icon]').href = images[0];
  const icon = name => '<svg aria-hidden="true"><use href="#' + name + '"/></svg>';
  const element = (parent, className) => {
    const el = document.createElement('div');
    el.className = className;
    parent.append(el);
    return el;
  };
  const table = openBar(board, colors, reduced);
  const read = key => { try { return localStorage.getItem('cocktailpop.' + key); } catch { return null; } };
  const save = (key,value) => { try { localStorage.setItem('cocktailpop.' + key, value); } catch {} };
  const format = n => n.toLocaleString('ko-KR');
  const clamp = (v,min,max) => Math.max(min, Math.min(max,v));
  const wait = ms => new Promise(done => setTimeout(done, reduced.matches ? Math.min(35,ms) : ms));
  function animate(el, frames, ms, remove = false, easing = 'ease-out') {
    if (!el.animate || reduced.matches) {
      if (remove) el.remove();
      return;
    }
    const motion = el.animate(frames,{duration:ms, easing});
    if (remove) motion.onfinish = () => el.remove();
  }

  // Gesture-driven Web Audio effects. No recordings or background audio.
  let sound = read('sound') !== 'off', context, master, levelMeter, foley;
  const samples = new Float32Array(256);
  let checking = false, meterUntil = 0;
  // Light up the speaker in response to the game's own output.
  function watchOutput() {
    if (!sound || !levelMeter || performance.now()>meterUntil) {
      checking = false;
      return;
    }
    checking = true;
    levelMeter.getFloatTimeDomainData(samples);
    if (samples.some(v=>Math.abs(v)>.004)) {
      $('audio').classList.add('playing');
      clearTimeout(watchOutput.dim);
      watchOutput.dim = setTimeout(()=>$('audio').classList.remove('playing'),650);
    }
    requestAnimationFrame(watchOutput);
  }
  function unlock() {
    if (!sound) return;
    try {
      if (!context) {
        context = new (window.AudioContext || window.webkitAudioContext)();
        master = context.createGain();
        master.gain.value = .64;
        master.connect(context.destination);
        foley = BarFoley(context,master);
        levelMeter = context.createAnalyser();
        levelMeter.fftSize = samples.length;
        master.connect(levelMeter);
      }
      if (context.state !== 'running') context.resume().catch(() => {});
    } catch {}
  }
  function blip(from, to, duration, volume, delay = 0, wave = 'sine') {
    if (!sound || !master) return;
    const t = context.currentTime + delay;
    const osc = context.createOscillator(), amp = context.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(from,t);
    osc.frequency.exponentialRampToValueAtTime(to,t+duration);
    amp.gain.setValueAtTime(.0001,t);
    amp.gain.exponentialRampToValueAtTime(volume,t+.006);
    amp.gain.exponentialRampToValueAtTime(.0001,t+duration);
    osc.connect(amp).connect(master);
    osc.start(t);
    osc.stop(t+duration+.01);
    meterUntil = Math.max(meterUntil,performance.now()+1000*(duration+delay)+250);
    if (!checking) watchOutput();
  }
  function playEffect(event,...values) {
    if (!sound || !foley) return;
    foley[event](...values);
    meterUntil=performance.now()+800;
    if (!checking) watchOutput();
  }
  function audioButton() {
    $('audio').querySelector('use').setAttribute('href',sound ? '#sound' : '#silent');
    $('audio').title = sound ? '효과음 끄기' : '효과음 켜기';
    $('audio').setAttribute('aria-label',$('audio').title);
  }
  $('audio').onclick = () => {
    sound = !sound;
    save('sound',sound ? 'on' : 'off');
    audioButton();
    unlock();
    if (master) master.gain.value = sound ? .64 : 0;
    if (!sound) $('audio').classList.remove('playing');
    blip(560,960,.17,.24);
  };

  let state, aimed = 3, drag = null, busy = false, mode = '';
  let score = 0, best = Math.max(0, Number(read('best')) || 0);
  let level = 1, cleared = 0, misses = 0, turns = 0, combo = 0;
  const target = () => Math.min(45, 18 + 3 * (level-1));
  const allowance = () => level < 4 ? 5 : level < 8 ? 4 : 3;
  const blocked = () => busy || dialog.open;
  const turnsLeft = () => allowance() - misses;
  function setBusy(value) {
    busy = value;
    game.classList.toggle('busy', value);
    for (const id of ['hintBtn','swapBtn','about']) $(id).disabled = value;
  }
  function hud() {
    if (score > best) { best = score; save('best',best); }
    for (const [id,value] of [['score',score],['best',best]]) {
      $(id).textContent = format(value);
      $(id).closest('.stat').classList.toggle('long', value >= 10000);
    }
    $('level').textContent = level + '단계';
    $('progress').textContent = Math.min(cleared,target())+' / '+target()+'잔';
    $('meter').style.width = Math.min(100,cleared / target() * 100)+'%';
  }
  function aim(x) {
    aimed = clamp(x,0,6);
    table.choose(aimed);
    $('launcher').setAttribute('aria-label', names[state.current]+' '+(aimed+1)+'번째 열로 발사');
  }
  function message(body,warning=false) {
    $('tip').innerHTML = body;
    $('tip').classList.toggle('warn',warning);
  }
  function status() {
    if (turns===0 && level===1 && state.current===0) {
      message('아래 잔을 <b>위로 쓱!</b> 같은 칵테일 세 잔을 모아 봐.');
    } else if (turns===0) {
      message('<b>'+level+'단계</b> · 칵테일 '+target()+'잔을 터뜨려 봐!');
    } else if (state.board.some(col=>col.length>=7)) {
      message('<b>점선 주의!</b> '+turnsLeft()+'번 더 빗나가면 한 줄 추가',true);
    } else if (turnsLeft()===1) {
      message('한 번 더 빗나가면 <b>한 줄 추가!</b>',true);
    } else {
      message((combo>1 ? '<b>'+combo+'콤보!</b>　' : '')+'<b>'+turnsLeft()+'번</b> 더 빗나가면 한 줄 추가');
    }
  }
  function loadGlass(x) {
    game.style.setProperty('--accent',colors[state.current]);
    table.load(state.board, state.current, x);
    $('next').replaceChildren(art(state.next));
    $('swapBtn').setAttribute('aria-label','다음 잔인 '+ names[state.next] +'로 교환');
    $('reader').textContent = '현재 '+ names[state.current]+', 다음 '+names[state.next]+'. 각 열의 맨 아래 잔은 ' +
      state.board.map((col,i)=> (i+1)+'열 '+(names[col.at(-1)]||'빈 열')).join(', ');
    aim(x);
    status();
  }
  function start(reset) {
    if (reset) { level=1; score=0; }
    cleared=misses=turns=combo=0;
    state=engine.start(level);
    $('fx').replaceChildren();
    hud();
    table.reset();
    loadGlass(level===1 ? 3 : engine.hint(state.board,state.current));
    setBusy(false);
  }
  function swap() {
    if (blocked() || drag) return;
    unlock();
    [state.current,state.next]=[state.next,state.current];
    loadGlass(engine.hint(state.board,state.current));
    blip(780,310,.12,.16);
    blip(340,860,.14,.17,.09);
  }
  function hint() {
    if (blocked() || drag) return;
    unlock();
    const x=engine.hint(state.board,state.current);
    aim(x);
    const hits=engine.shoot(state.board,x,state.current).waves.length;
    message('<b>왼쪽에서 '+(x+1)+'번째!</b> '+(hits ? '지금 쏘면 터져!' : '여기에 한 잔 더 모아 봐.'));
    animate($('tip'),[{transform:'scale(.96)'},{transform:'scale(1.05)'},{transform:'scale(1)'}],310);
    blip(700,1280,.21,.17);
  }
  function textPop(text,x,y) {
    const flag=element($('fx'),'points');
    Object.assign(flag.style, table.label(x,y));
    flag.textContent=text;
    animate(flag,[{transform:'translate(-50%,0%) scale(.4)'},{transform:'translate(-50%,-70%) scale(1.15)',offset:.28},
      {transform:'translate(-50%,-96%) scale(1)',offset:.67},{transform:'translate(-50%,-150%)',opacity:0}],820,true);
  }
  async function settle(result,origin=0) {
    let chain=0;
    for (const wave of result.waves) {
      const {removed}=wave;
      chain++;
      const pts=removed.length*10*chain + 5*Math.max(0,combo-1);
      const center=coord=>removed.reduce((n,c)=>n+c[coord],0)/removed.length;
      playEffect('shatter',removed.length,chain);
      const breaking=table.breakWave(wave,table.rowZ(origin));
      await wait(85);
      cleared+=removed.length;
      score+=pts;
      hud();
      textPop((chain>1 ? chain+'연쇄 ' : '')+'+'+pts,center('x'),center('y'));
      await breaking;
      origin=center('y');
    }
    state.board=result.board;
  }
  async function fire(x) {
    if (blocked()) return;
    unlock();
    aim(x);
    setBusy(true);
    const y=state.board[x].length;
    const result=engine.shoot(state.board,x,state.current);
    const duration=table.slideTime(y);
    playEffect('slide',duration/1000);
    await table.slide(x,y,duration);
    const hit=result.waves.length>0;
    turns++;
    combo=hit ? combo+1 : 0;
    if (!hit) {
      misses++;
      playEffect('clink');
    }
    await table.contact(x,y,hit);
    await settle(result,y);
    if (cleared<target() && !hit && misses>=allowance() && state.board.every(col=>col.length<8)) {
      misses=0;
      const incoming=engine.rise(state.board,level);
      message('<b>새 칵테일 한 줄 추가!</b>');
      blip(400,120,.3,.27,0,'triangle');
      await table.rise(incoming.waves[0]?.before || incoming.board);
      await settle(incoming);
    }
    if (cleared>=target() || state.board.every(col=>!col.length)) {
      score+=level*50;
      hud();
      await wait(250);
      setBusy(false);
      show('win');
      return;
    }
    if (state.board.some(col=>col.length>=8)) {
      setBusy(false);
      show('over');
      return;
    }
    state.current=state.next;
    state.next=engine.pick(state.board,level,state.current);
    setBusy(false);
    loadGlass(x);
  }
  function show(which) {
    if (busy) return;
    cancelDrag();
    mode=which;
    $('medal').replaceChildren();
    const summary='<p>점수 <b>'+format(score)+'</b>　 최고 점수 <b>'+format(best)+'</b></p>';
    if (which==='help') {
      $('medal').append(art(0),art(0),art(0));
      $('heading').textContent='칵테일 팝! 즐기는 법';
      $('story').innerHTML='<p>아래 잔을 원하는 칸으로 <b>밀어 올리거나</b> 칸을 바로 눌러 봐. 같은 잔이 상하좌우로 <b>3개 이상</b> 붙으면 깨져!</p><p>다음 잔을 누르면 교환할 수 있어. 연달아 터뜨리면 콤보, 한 번에 여러 번 터지면 연쇄 보너스!</p><p>누적 '+allowance()+'번 빗나가면 한 줄이 내려와. <b>분홍 점선</b>을 넘기 전에 '+target()+'잔을 터뜨려 봐.</p><small>← → 조준 · ↑ 또는 스페이스 발사 · ↓ 교환<br>H 힌트 · Esc 도움말</small>';
      $('primary').textContent='계속하기';
      $('secondary').textContent='처음부터 다시 시작';
    } else if (which==='win') {
      $('medal').innerHTML=icon('crown');
      $('heading').textContent=level+'단계 성공!';
      $('story').innerHTML='<p>'+cleared+'잔을 터뜨렸어!　<b>보너스 +'+(level*50)+'</b></p>'+summary+(level===3 ? '<p>다음은 코코넛 콜라다도 등장해!</p>':'');
      $('primary').textContent=(level+1)+'단계로 가기';
      $('secondary').textContent='처음부터 다시 시작';
      playEffect('clink');
      blip(1350,1660,.6,.15,.29);
    } else if (which==='over') {
      $('medal').append(art(1));
      $('heading').textContent='잔이 넘쳤어!';
      $('story').innerHTML='<p>'+level+'단계에서 '+cleared+'잔을 터뜨렸어.</p>'+summary;
      $('primary').textContent='한 판 더!';
      $('secondary').textContent='게임 방법';
      blip(480,100,.54,.3,0,'triangle');
    } else if (which==='rules') {
      show('help');
      mode='rules';
      $('primary').textContent='다시 도전하기';
      $('secondary').textContent='결과로 돌아가기';
      return;
    } else {
      $('medal').append(art(3));
      $('heading').textContent='다시 시작할까?';
      $('story').innerHTML='<p>현재 점수는 초기화되고 최고 점수는 남아.</p>';
      $('primary').textContent='처음부터 다시 시작';
      $('secondary').textContent='취소';
    }
    if (!dialog.open) dialog.showModal();
    $('primary').focus({preventScroll:true});
  }
  function closeModal() {
    dialog.close();
    mode='';
    play.focus({preventScroll:true});
  }
  let previous;
  $('primary').onclick=()=>{
    unlock();
    const action=mode;
    closeModal();
    if (action==='win') { level++; start(false); }
    else if (action!=='help') start(true);
  };
  function secondary() {
    if (mode==='over') show('rules');
    else if (mode==='rules') show('over');
    else if (mode==='confirm') show(previous);
    else { previous=mode; show('confirm'); }
  }
  $('secondary').onclick=secondary;
  dialog.oncancel=e=>{
    e.preventDefault();
    if (mode==='help') closeModal();
    else if (mode==='confirm' || mode==='rules') secondary();
  };
  $('about').onclick=()=>show('help');
  $('swapBtn').onclick=swap;
  $('hintBtn').onclick=hint;

  play.onpointerdown=e=>{
    if (blocked() || drag || !e.isPrimary || e.button!==0 || e.target.closest('button')) return;
    unlock();
    const fromBar=table.atHand(e.clientX,e.clientY);
    drag={id:e.pointerId, x:e.clientX, y:e.clientY, fromBar};
    play.setPointerCapture(e.pointerId);
    game.classList.add('aiming');
    if (!fromBar) aim(table.column(e.clientX,e.clientY));
  };
  play.onpointermove=e=>{
    if (blocked() || !drag || drag.id!==e.pointerId) return;
    if (Math.abs(e.clientX-drag.x)>5 || Math.abs(e.clientY-drag.y)>8) {
      aim(table.column(e.clientX,e.clientY));
      if(drag.fromBar) table.dragTo(e.clientX,drag.y-e.clientY);
    }
  };
  function cancelDrag() {
    if(drag) table.release();
    drag=null;
    game.classList.remove('aiming');
  }
  play.onpointercancel=play.onlostpointercapture=cancelDrag;
  play.onpointerup=e=>{
    if (!drag || drag.id!==e.pointerId) return;
    const {x,y,fromBar}=drag;
    drag=null;
    game.classList.remove('aiming');
    const dy=y-e.clientY, distance=Math.hypot(e.clientX-x,dy);
    const r=board.getBoundingClientRect();
    if (e.clientX<r.left-15 || e.clientX>r.right+15) return table.release();
    if (dy>=12) fire(table.column(e.clientX,e.clientY));
    else if (distance<=11) fire(fromBar ? aimed : table.column(e.clientX,e.clientY));
    else table.release();
  };
  $('launcher').onclick=e=>{ if (e.detail===0) fire(aimed); };
  document.addEventListener('keydown',e=>{
    if (blocked() || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.target.closest('button') && ['Enter',' '].includes(e.key)) return;
    if (e.key==='Escape') { show('help'); return; }
    if (drag) return;
    const actions={
      ArrowLeft:()=>aim(aimed-1),ArrowRight:()=>aim(aimed+1),
      ArrowUp:()=>fire(aimed),' ':()=>fire(aimed),Enter:()=>fire(aimed),
      ArrowDown:swap,h:hint,H:hint
    };
    if (Object.hasOwn(actions,e.key)) {
      e.preventDefault();
      if (!e.repeat || e.key==='ArrowLeft' || e.key==='ArrowRight') actions[e.key]();
    }
  });
  audioButton();
  start(true);
})();
