(() => {
  'use strict';

  const STORAGE_KEY = 'ta7ady_player_data_v1';
  const LEGACY_STORAGE_KEY = 'la3bha_player_data_v1';
  const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
  const defaultState = {
    name: 'لاعب', points: 0, played: 0, bests: {}, reactionBest: null,
    dailyLast: '', sound: true
  };
  let state = loadState();
  let activeCleanup = null;
  let activeDaily = false;
  let toastTimer = null;

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const views = ['homeView', 'gamesView', 'gameView', 'achievementsView', 'aboutView', 'privacyView'];
  const gameNames = { xo: 'إكس أو', memory: 'اقلب واتذكّر', reaction: 'اضرب في الوقت', snake: 'الثعبان', quiz: 'دماغك حاضرة؟' };
  const gameDescriptions = { xo: 'فكّر خطوتين قدّام واعمل صف قبل منافسك.', memory: 'افتح الكروت، افتكر أماكنها واجمع الأزواج.', reaction: 'استنى الإشارة واضغط بأسرع ما تقدر.', snake: 'كُل واجمع نقاط، بس خليك بعيد عن الحيطان.', quiz: 'أسئلة متنوعة في الكورة والعلوم والمعلومات العامة.' };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY) ?? '{}';
      const saved = JSON.parse(raw);
      return { ...defaultState, ...saved, bests: saved.bests && typeof saved.bests === 'object' ? saved.bests : {} };
    } catch {
      return { ...defaultState };
    }
  }
  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
    catch { showToast('المتصفح منع حفظ النتائج. جرّب تفعيل التخزين المحلي.'); }
    renderStats();
  }
  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  }
  function showToast(message) {
    const toast = $('#toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2400);
  }
  function tone(frequency = 520, duration = .07, type = 'sine') {
    if (!state.sound) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = tone.ctx || (tone.ctx = new AudioCtx());
      if (ctx.state === 'suspended') ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(.055, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + duration);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(); osc.stop(ctx.currentTime + duration);
    } catch { /* الصوت اختياري ولا يعطل اللعب */ }
  }
  function renderStats() {
    $('#statPoints').textContent = state.points.toLocaleString('ar-EG');
    $('#statPlayed').textContent = state.played.toLocaleString('ar-EG');
    const scores = Object.values(state.bests).filter(v => Number.isFinite(v));
    $('#statBest').textContent = scores.length ? Math.max(...scores).toLocaleString('ar-EG') : '—';
    $('#statBadges').textContent = unlockedBadges().length.toLocaleString('ar-EG');
    $('#playerNameTop').textContent = state.name;
    $('#avatarLetter').textContent = [...state.name][0] || 'ل';
    $('#soundToggle').classList.toggle('muted', !state.sound);
    $('#soundToggle').textContent = state.sound ? '♪' : '♫̸';
  }
  function badges() {
    return [
      { id: 'first', icon: '🎮', title: 'أول جولة', desc: 'كمّل أول لعبة.', ok: state.played >= 1 },
      { id: 'explorer', icon: '🧭', title: 'مستكشف', desc: 'العب 3 ألعاب مختلفة.', ok: Object.keys(state.bests).length >= 3 },
      { id: 'regular', icon: '🔥', title: 'مش بتزهق', desc: 'كمّل 10 جولات.', ok: state.played >= 10 },
      { id: 'quick', icon: '⚡', title: 'ردّك سريع', desc: 'سجّل أقل من 300 مللي ثانية.', ok: state.reactionBest !== null && state.reactionBest < 300 },
      { id: 'memory', icon: '🧠', title: 'ذاكرة حديد', desc: 'كمّل لعبة الذاكرة في 12 حركة أو أقل.', ok: Number.isFinite(state.memoryMovesBest) && state.memoryMovesBest <= 12 },
      { id: 'quiz', icon: '💡', title: 'موسوعة ماشية', desc: 'جاوب 8 أسئلة صح في جولة واحدة.', ok: (state.quizCorrectBest || 0) >= 8 },
      { id: 'snake', icon: '🐍', title: 'صيّاد النقاط', desc: 'اجمع 10 نقاط في الثعبان.', ok: (state.bests.snake || 0) >= 10 },
      { id: 'points', icon: '🏆', title: 'جامع نقاط', desc: 'اجمع 1000 نقطة.', ok: state.points >= 1000 },
      { id: 'daily', icon: '🌟', title: 'بطل اليوم', desc: 'أنهِ تحدي اليوم.', ok: state.dailyLast === todayKey() }
    ];
  }
  function unlockedBadges() { return badges().filter(item => item.ok); }
  function renderAchievements() {
    const list = badges();
    const opened = list.filter(item => item.ok).length;
    $('#achievementSummary').innerHTML = `<strong>${opened} / ${list.length}</strong><span>إنجازات مفتوحة<br>كمّل اللعب وافتح شارات جديدة.</span>`;
    $('#achievementGrid').innerHTML = list.map(item => `<article class="achievement-card ${item.ok ? 'unlocked' : ''}"><span class="achievement-icon">${item.icon}</span><div><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.ok ? 'تم فتح الإنجاز' : item.desc)}</small></div></article>`).join('');
  }
  function updateNav(viewName) {
    const key = ({ homeView: 'home', gamesView: 'games', gameView: 'games', achievementsView: 'achievements', aboutView: 'about' })[viewName];
    $$('[data-nav]').forEach(link => link.classList.toggle('active', link.dataset.nav === key));
  }
  function stopActiveGame() {
    if (typeof activeCleanup === 'function') {
      try { activeCleanup(); } catch (error) { console.warn('Cleanup error:', error); }
    }
    activeCleanup = null;
    activeDaily = false;
  }
  function showView(viewName) {
    if (viewName !== 'gameView') stopActiveGame();
    views.forEach(id => { $('#' + id).hidden = id !== viewName; });
    updateNav(viewName);
    $('#mobileNav').hidden = true;
    if (viewName === 'achievementsView') renderAchievements();
    if (viewName === 'homeView') renderStats();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function routeFromHash() {
    const route = location.hash.replace('#', '') || 'home';
    const map = { home: 'homeView', games: 'gamesView', achievements: 'achievementsView', about: 'aboutView', privacy: 'privacyView' };
    showView(map[route] || 'homeView');
  }
  function renderAllGames() {
    $('#gamesGridAll').innerHTML = $('#gamesGrid').innerHTML;
    applyFilter('all');
  }
  function applyFilter(filter) {
    $$('.filter-chip').forEach(btn => btn.classList.toggle('active', btn.dataset.filter === filter));
    let visible = 0;
    $$('[data-game-card]').forEach(card => {
      const show = filter === 'all' || card.dataset.category.split(' ').includes(filter);
      card.hidden = !show;
      if (show) visible++;
    });
    const empty = $('#emptyFilter');
    if (empty) empty.hidden = visible > 0;
  }
  function launchGame(id, options = {}) {
    if (!gameNames[id]) return;
    stopActiveGame();
    activeDaily = !!options.daily;
    $('#gameBreadcrumb').textContent = `الألعاب / ${gameNames[id]}`;
    $('#gameView').hidden = false;
    ['homeView', 'gamesView', 'achievementsView', 'aboutView', 'privacyView'].forEach(name => $('#' + name).hidden = true);
    updateNav('gameView');
    $('#mobileNav').hidden = true;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    const stage = $('#gameStage');
    stage.innerHTML = '';
    if (id === 'xo') initXO(stage);
    if (id === 'memory') initMemory(stage, !!options.daily);
    if (id === 'reaction') initReaction(stage);
    if (id === 'snake') initSnake(stage);
    if (id === 'quiz') initQuiz(stage);
    if (activeDaily) showToast('تحدي اليوم: كمّل لعبة الذاكرة وافتح مكافأة إضافية!');
  }
  function finishGame(id, score, message = 'تم تسجيل نتيجتك.') {
    const safeScore = Math.max(0, Math.round(Number(score) || 0));
    state.played += 1;
    state.points += safeScore;
    state.bests[id] = Math.max(Number(state.bests[id]) || 0, safeScore);
    if (activeDaily && id === 'memory') {
      state.dailyLast = todayKey();
      state.points += 100;
      message += ' + 100 نقطة مكافأة لتحدي اليوم!';
      activeDaily = false;
    }
    saveState();
    renderAchievements();
    if (safeScore > 0) tone(660, .12);
    showToast(`${message} +${safeScore.toLocaleString('ar-EG')} نقطة`);
  }
  function stageHeader(id, kicker = 'جولة جديدة') {
    return `<div class="stage-head"><div class="stage-title"><span class="kicker">${kicker}</span><h1>${gameNames[id]}</h1><p>${gameDescriptions[id]}</p></div><div class="stage-tools"><button type="button" class="small-tool" data-share="${id}">مشاركة نتيجتي ↗</button><button type="button" class="small-tool" data-restart="${id}">إعادة اللعبة ↻</button></div></div>`;
  }
  function attachStageTools(stage, id, restart) {
    const share = $('[data-share]', stage);
    if (share) share.addEventListener('click', () => shareScore(id));
    const reset = $('[data-restart]', stage);
    if (reset) reset.addEventListener('click', restart);
  }
  async function shareScore(id) {
    const score = state.bests[id] ?? 0;
    const text = `أنا بلعب على تحدي TA7ADY! أفضل نتيجتي في ${gameNames[id]}: ${score} نقطة. جرّب تتحدى نفسك كمان.`;
    try {
      if (navigator.share) await navigator.share({ title: 'تحدي | TA7ADY', text, url: location.href.split('#')[0] });
      else if (navigator.clipboard) { await navigator.clipboard.writeText(text); showToast('نسخت رسالة النتيجة.'); }
      else showToast(text);
    } catch (error) { if (error.name !== 'AbortError') showToast('مشاركة النتيجة غير متاحة في المتصفح ده.'); }
  }

  // XO: human vs computer (three levels) or two players on the same device.
  function initXO(stage) {
    const template = () => `${stageHeader('xo')}<div class="game-area"><div class="mode-switch" id="xoModes"><button class="active" data-mode="computer">ضد الكمبيوتر</button><button data-mode="two">لاعبين على نفس الجهاز</button></div><div class="mode-switch" id="xoDifficulty"><button data-level="easy">سهل</button><button class="active" data-level="normal">متوسط</button><button data-level="hard">صعب</button></div><div class="game-message" id="xoMessage">دورك يا بطل — أنت ×</div><div class="xo-board" id="xoBoard"></div><div class="score-line"><div class="score-pill">أنت ×<strong id="xoHumanScore">0</strong></div><div class="score-pill">تعادل<strong id="xoDrawScore">0</strong></div><div class="score-pill" id="xoOppLabel">الكمبيوتر ○<strong id="xoOppScore">0</strong></div></div><div class="action-row"><button class="main-action" id="xoNext">جولة جديدة</button><button class="secondary-action" id="xoResetScore">تصفير النتيجة</button></div></div>`;
    stage.innerHTML = template();
    let board, mode = 'computer', level = 'normal', current, over, humanScore = 0, oppScore = 0, drawScore = 0, aiTimer = null;
    const message = $('#xoMessage', stage), boardEl = $('#xoBoard', stage);
    const resetBoard = () => { board = Array(9).fill(''); current = 'X'; over = false; message.textContent = mode === 'computer' ? 'دورك يا بطل — أنت ×' : 'دور اللاعب الأول — ×'; render(); };
    const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
    const winner = b => { for (const [a,c,d] of lines) if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a]; return b.every(Boolean) ? 'draw' : null; };
    function render() {
      boardEl.innerHTML = board.map((value, index) => `<button class="xo-cell ${value === 'X' ? 'x' : value === 'O' ? 'o' : ''}" data-cell="${index}" ${value || over ? 'disabled' : ''} aria-label="المربع ${index + 1}">${value === 'X' ? '×' : value === 'O' ? '○' : ''}</button>`).join('');
    }
    function endRound(result) {
      over = true;
      if (result === 'draw') { drawScore++; message.textContent = 'تعادل! جولة متوازنة 👏'; finishGame('xo', 35, 'تعادل جميل.'); }
      else if (mode === 'two') { if (result === 'X') humanScore++; else oppScore++; message.textContent = `اللاعب ${result === 'X' ? 'الأول ×' : 'الثاني ○'} كسب الجولة!`; finishGame('xo', 70, 'مبروك للفائز.'); }
      else if (result === 'X') { humanScore++; message.textContent = 'كسبت الجولة! شغل عالي ✨'; finishGame('xo', 100, 'كسبت الكمبيوتر.'); }
      else { oppScore++; message.textContent = 'الكمبيوتر كسب الجولة. جرّب تاني!'; finishGame('xo', 10, 'جولة جديدة في انتظارك.'); }
      $('#xoHumanScore', stage).textContent = humanScore;
      $('#xoOppScore', stage).textContent = oppScore;
      $('#xoDrawScore', stage).textContent = drawScore;
      render();
    }
    const winningMove = (b, mark) => { for (let i=0;i<9;i++) if (!b[i]) { const copy=b.slice(); copy[i]=mark; if (winner(copy)===mark) return i; } return -1; };
    function minimax(b, isMax, depth = 0) {
      const result = winner(b);
      if (result === 'O') return 10 - depth;
      if (result === 'X') return depth - 10;
      if (result === 'draw') return 0;
      let best = isMax ? -Infinity : Infinity;
      for (let i=0;i<9;i++) if (!b[i]) { b[i]='O'; const score=minimax(b,!isMax,depth+1); b[i]=''; best=isMax?Math.max(best,score):Math.min(best,score); }
      return best;
    }
    function aiMove() {
      const empty = board.map((v,i)=>v ? -1 : i).filter(v=>v>=0);
      if (!empty.length || over) return;
      let move;
      if (level === 'easy') move = empty[Math.floor(Math.random()*empty.length)];
      else if (level === 'normal') {
        move = winningMove(board, 'O');
        if (move < 0) move = winningMove(board, 'X');
        if (move < 0 && !board[4]) move = 4;
        if (move < 0) move = empty[Math.floor(Math.random()*empty.length)];
      } else {
        let best = -Infinity; move = empty[0];
        for (const i of empty) { board[i]='O'; const score=minimax(board,false); board[i]=''; if (score>best) {best=score;move=i;} }
      }
      board[move]='O'; tone(390,.06); const result=winner(board); if (result) endRound(result); else { current='X'; message.textContent='دورك — حاول تكسب الكمبيوتر.'; render(); }
    }
    boardEl.addEventListener('click', event => {
      const btn = event.target.closest('[data-cell]'); if (!btn || over || current !== 'X') return;
      const index=Number(btn.dataset.cell); if (board[index]) return;
      board[index]='X'; tone(530,.06); const result=winner(board); if (result) { endRound(result); return; }
      if (mode === 'computer') { current='O'; message.textContent='الكمبيوتر بيفكّر...'; render(); aiTimer=setTimeout(aiMove, 430); }
      else { current='O'; message.textContent='دور اللاعب الثاني — ○'; render(); }
    });
    $('#xoModes',stage).addEventListener('click',e=>{const btn=e.target.closest('[data-mode]');if(!btn)return;mode=btn.dataset.mode;$$('#xoModes button',stage).forEach(b=>b.classList.toggle('active',b===btn));$('#xoOppLabel',stage).firstChild.textContent=mode==='computer'?'الكمبيوتر ○':'اللاعب الثاني ○';$('#xoDifficulty',stage).hidden=mode==='two';resetBoard();});
    $('#xoDifficulty',stage).addEventListener('click',e=>{const btn=e.target.closest('[data-level]');if(!btn)return;level=btn.dataset.level;$$('#xoDifficulty button',stage).forEach(b=>b.classList.toggle('active',b===btn));resetBoard();});
    $('#xoNext',stage).addEventListener('click',resetBoard);
    $('#xoResetScore',stage).addEventListener('click',()=>{humanScore=oppScore=drawScore=0;$('#xoHumanScore',stage).textContent='0';$('#xoOppScore',stage).textContent='0';$('#xoDrawScore',stage).textContent='0';resetBoard();});
    attachStageTools(stage,'xo',resetBoard); resetBoard();
    activeCleanup=()=>clearTimeout(aiTimer);
  }

  // Memory: shuffled pairs, timer, moves and local best score.
  function initMemory(stage, daily = false) {
    stage.innerHTML = `${stageHeader('memory', daily ? 'تحدي اليوم' : 'اختبر ذاكرتك')}<div class="game-area"><div class="mode-switch" id="memoryDifficulty"><button data-pairs="6">سهل · 12 كارت</button><button class="active" data-pairs="8">متوسط · 16 كارت</button><button data-pairs="10">صعب · 20 كارت</button></div><div class="game-stats"><div class="mini-stat">الحركات <strong id="memoryMoves">0</strong></div><div class="mini-stat">الوقت <strong id="memoryTime">0 ث</strong></div><div class="mini-stat">الأزواج <strong id="memoryPairs">0 / 8</strong></div></div><div class="game-message" id="memoryMessage">اقلب كارتين ودور على الصور المتشابهة.</div><div class="memory-board" id="memoryBoard"></div><div class="action-row"><button class="main-action" id="memoryNew">خلّط الكروت من جديد</button></div></div>`;
    let pairs=8, deck=[], first=null, lock=false, moves=0, matched=0, seconds=0, started=false, interval=null, flipTimer=null;
    const icons=['🪁','🍉','🚀','🎸','🌙','🐙','🍀','🎯','🦊','🍩'];
    const board=$('#memoryBoard',stage), msg=$('#memoryMessage',stage);
    function startTimer(){if(started)return;started=true;interval=setInterval(()=>{seconds++;$('#memoryTime',stage).textContent=`${seconds} ث`;},1000);}
    function shuffle(){const arr=[...icons.slice(0,pairs),...icons.slice(0,pairs)].map((icon,index)=>({id:index,icon,matched:false,flipped:false}));for(let i=arr.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]];}return arr;}
    function render(){board.innerHTML=deck.map((card,i)=>`<button type="button" class="memory-card ${card.flipped?'flipped':''} ${card.matched?'matched':''}" data-memory="${i}" ${card.flipped||card.matched||lock?'disabled':''} aria-label="كارت ${i+1}">${card.flipped||card.matched?card.icon:'?'}</button>`).join('');$('#memoryMoves',stage).textContent=moves;$('#memoryPairs',stage).textContent=`${matched} / ${pairs}`;}
    function reset(){clearInterval(interval);clearTimeout(flipTimer);pairs=Number($('[data-pairs].active',stage)?.dataset.pairs||8);deck=shuffle();first=null;lock=false;moves=0;matched=0;seconds=0;started=false;$('#memoryTime',stage).textContent='0 ث';$('#memoryMoves',stage).textContent='0';$('#memoryPairs',stage).textContent=`0 / ${pairs}`;msg.textContent='اقلب كارتين ودور على الصور المتشابهة.';render();}
    board.addEventListener('click',e=>{const btn=e.target.closest('[data-memory]');if(!btn||lock)return;const index=Number(btn.dataset.memory);const card=deck[index];if(!card||card.flipped||card.matched)return;startTimer();card.flipped=true;tone(470,.04);if(first===null){first=index;render();return;}moves++;const second=index;const a=deck[first],b=deck[second];render();if(a.icon===b.icon){a.matched=b.matched=true;matched++;first=null;tone(680,.08);msg.textContent='تمام! لقيت زوج متشابه.';render();if(matched===pairs){clearInterval(interval);const score=Math.max(30,Math.round(300-moves*8-seconds*.6));state.memoryMovesBest=Number.isFinite(state.memoryMovesBest)?Math.min(state.memoryMovesBest,moves):moves;msg.innerHTML=`<strong>برافو! خلّصت في ${moves} حركة و${seconds} ثانية.</strong>`;finishGame('memory',score,'ذاكرة ممتازة.');}}else{lock=true;msg.textContent='مش نفس الصورة. حاول تفتكر مكانهم.';flipTimer=setTimeout(()=>{a.flipped=b.flipped=false;first=null;lock=false;render();},760);}});
    $('#memoryDifficulty',stage).addEventListener('click',e=>{const btn=e.target.closest('[data-pairs]');if(!btn)return;$$('[data-pairs]',stage).forEach(b=>b.classList.toggle('active',b===btn));reset();});
    $('#memoryNew',stage).addEventListener('click',reset);attachStageTools(stage,'memory',reset);reset();
    activeCleanup=()=>{clearInterval(interval);clearTimeout(flipTimer);};
  }

  // Reaction: one timed attempt per round; early clicks are false starts.
  function initReaction(stage) {
    stage.innerHTML = `${stageHeader('reaction')}<div class="game-area"><div class="game-message" id="reactionMessage">اضغط ابدأ. استنى اللون الأخضر، وبعدها اضغط بسرعة.</div><button class="reaction-arena" id="reactionArena" type="button"><span><strong id="reactionMain">جاهز؟</strong><small id="reactionSub">اضغط هنا لبدء الجولة</small></span></button><div class="reaction-best" id="reactionBest">أفضل وقت: ${state.reactionBest===null?'لسه مفيش نتيجة':state.reactionBest+' مللي ثانية'}</div><div class="action-row"><button class="main-action" id="reactionStart">ابدأ الجولة</button><button class="secondary-action" id="reactionReset">محاولة جديدة</button></div></div>`;
    let phase='ready', timer=null, startTime=0, resultTime=null;
    const arena=$('#reactionArena',stage), main=$('#reactionMain',stage), sub=$('#reactionSub',stage), message=$('#reactionMessage',stage);
    function idle(){clearTimeout(timer);phase='ready';resultTime=null;arena.className='reaction-arena';main.textContent='جاهز؟';sub.textContent='اضغط هنا لبدء الجولة';message.textContent='اضغط ابدأ. استنى اللون الأخضر، وبعدها اضغط بسرعة.';$('#reactionStart',stage).disabled=false;}
    function begin(){clearTimeout(timer);phase='waiting';arena.className='reaction-arena waiting';main.textContent='استنى...';sub.textContent='متضغطش غير لما اللون يتغير';message.textContent='ركز كويس. لسه بدري!';$('#reactionStart',stage).disabled=true;const delay=1700+Math.random()*2800;timer=setTimeout(()=>{if(phase!=='waiting')return;phase='go';startTime=performance.now();arena.className='reaction-arena go';main.textContent='اضغط دلوقتي!';sub.textContent='يلاااا!';message.textContent='الوقت بدأ — اضغط!';tone(760,.11,'square');},delay);}
    function clickArena(){if(phase==='ready'){begin();return;}if(phase==='waiting'){clearTimeout(timer);phase='false';arena.className='reaction-arena too-soon';main.textContent='استعجلت!';sub.textContent='استنى الإشارة الخضراء المرة الجاية.';message.textContent='ضغطة بدري. ابدأ محاولة جديدة.';$('#reactionStart',stage).disabled=false;tone(180,.14,'sawtooth');return;}if(phase==='go'){resultTime=Math.round(performance.now()-startTime);phase='done';arena.className='reaction-arena';main.textContent=`${resultTime} ms`;sub.textContent=resultTime<220?'سرعة خارقة!':resultTime<300?'رد فعل سريع جدًا!':'تقدر تحسّن وقتك.';message.textContent='نتيجتك اتسجلت. حاول تكسر الرقم.';if(state.reactionBest===null||resultTime<state.reactionBest)state.reactionBest=resultTime;const score=Math.max(5,Math.round(650-resultTime*.85));state.reactionBest=Math.min(state.reactionBest,resultTime);saveState();finishGame('reaction',score,`زمنك ${resultTime} مللي ثانية.`);$('#reactionBest',stage).textContent=`أفضل وقت: ${state.reactionBest} مللي ثانية`;$('#reactionStart',stage).disabled=false;}}
    arena.addEventListener('click',clickArena);$('#reactionStart',stage).addEventListener('click',()=>phase==='ready'?begin():idle());$('#reactionReset',stage).addEventListener('click',idle);attachStageTools(stage,'reaction',idle);idle();
    activeCleanup=()=>clearTimeout(timer);
  }

  // Snake: canvas game with keyboard and touch controls.
  function initSnake(stage) {
    stage.innerHTML = `${stageHeader('snake')}<div class="game-stats"><div class="mini-stat">النقاط <strong id="snakeScore">0</strong></div><div class="mini-stat">أفضل نتيجة <strong>${Number(state.bests.snake||0)}</strong></div><div class="mini-stat">الحالة <strong id="snakeStatus">جاهز</strong></div></div><div class="snake-layout"><div class="snake-board-wrap"><canvas class="snake-canvas" id="snakeCanvas" width="400" height="400" aria-label="لوحة لعبة الثعبان"></canvas></div><aside class="snake-panel"><h3>خليك صاحي 🐍</h3><p>استخدم الأسهم أو WASD للتحرك. على الموبايل استخدم أزرار الاتجاهات. متخبطش في الحيطان أو في جسم الثعبان.</p><div class="action-row"><button class="main-action" id="snakeStart">ابدأ اللعب</button><button class="secondary-action" id="snakePause">إيقاف مؤقت</button></div><div class="snake-controls" aria-label="أزرار الاتجاهات"><button data-dir="up">↑</button><button data-dir="left">←</button><button data-dir="down">↓</button><button data-dir="right">→</button></div></aside></div>`;
    const canvas=$('#snakeCanvas',stage),ctx=canvas.getContext('2d'),cell=20,grid=20;
    let snake=[],dir={x:1,y:0},nextDir={x:1,y:0},food={x:14,y:10},score=0,timer=null,running=false,over=false,paused=false;
    function newFood(){let p;do{p={x:Math.floor(Math.random()*grid),y:Math.floor(Math.random()*grid)};}while(snake.some(s=>s.x===p.x&&s.y===p.y));food=p;}
    function draw(){ctx.clearRect(0,0,400,400);ctx.fillStyle='#111e2a';ctx.fillRect(0,0,400,400);ctx.strokeStyle='rgba(207,230,225,.045)';ctx.lineWidth=1;for(let i=0;i<=grid;i++){ctx.beginPath();ctx.moveTo(i*cell,0);ctx.lineTo(i*cell,400);ctx.stroke();ctx.beginPath();ctx.moveTo(0,i*cell);ctx.lineTo(400,i*cell);ctx.stroke();}ctx.fillStyle='#ffb454';ctx.beginPath();ctx.arc(food.x*cell+10,food.y*cell+10,7,0,Math.PI*2);ctx.fill();snake.forEach((s,i)=>{ctx.fillStyle=i===0?'#c3f2c7':'#73d4a2';const r=i===0?7:5;ctx.beginPath();ctx.roundRect(s.x*cell+2,s.y*cell+2,16,16,r);ctx.fill();});if(!running){ctx.fillStyle='rgba(8,16,27,.54)';ctx.fillRect(0,0,400,400);ctx.fillStyle='#f2f4ee';ctx.textAlign='center';ctx.font='bold 20px Tahoma';ctx.fillText(over?'انتهت الجولة':'لعبة الثعبان',200,185);ctx.font='12px Tahoma';ctx.fillStyle='#b8c7d5';ctx.fillText(over?'اضغط ابدأ للعب من جديد':'اضغط ابدأ وخلّي الثعبان يتحرك',200,215);}}
    function reset(){clearInterval(timer);snake=[{x:8,y:10},{x:7,y:10},{x:6,y:10}];dir={x:1,y:0};nextDir={x:1,y:0};score=0;running=false;over=false;paused=false;$('#snakeScore',stage).textContent='0';$('#snakeStatus',stage).textContent='جاهز';$('#snakePause',stage).textContent='إيقاف مؤقت';newFood();draw();}
    function end(){clearInterval(timer);timer=null;running=false;over=true;$('#snakeStatus',stage).textContent='انتهت';$('#snakeStart',stage).textContent='العب مرة تانية';finishGame('snake',score,`جمعت ${score} نقطة في الثعبان.`);draw();}
    function tick(){dir=nextDir;const head={x:snake[0].x+dir.x,y:snake[0].y+dir.y};const ate=head.x===food.x&&head.y===food.y;const body=ate?snake:snake.slice(0,-1);if(head.x<0||head.y<0||head.x>=grid||head.y>=grid||body.some(p=>p.x===head.x&&p.y===head.y)){end();return;}snake.unshift(head);if(ate){score++;$('#snakeScore',stage).textContent=score;newFood();tone(610,.045);}else snake.pop();draw();}
    function start(){if(running)return;if(over)reset();running=true;paused=false;$('#snakeStatus',stage).textContent='شغال';$('#snakeStart',stage).textContent='جاري اللعب';$('#snakePause',stage).textContent='إيقاف مؤقت';timer=setInterval(tick,115);draw();}
    function pause(){if(over)return;if(paused){paused=false;running=true;$('#snakeStatus',stage).textContent='شغال';$('#snakePause',stage).textContent='إيقاف مؤقت';timer=setInterval(tick,115);}else{if(!timer)return;paused=true;running=false;$('#snakeStatus',stage).textContent='متوقف';$('#snakePause',stage).textContent='استكمال';clearInterval(timer);timer=null;}draw();}
    function setDirection(name){const map={up:{x:0,y:-1},down:{x:0,y:1},left:{x:-1,y:0},right:{x:1,y:0}};const v=map[name];if(!v||v.x===-dir.x&&v.y===-dir.y)return;nextDir=v;if(!running&&!over)start();}
    const keyHandler=e=>{const keys={ArrowUp:'up',w:'up',W:'up',ArrowDown:'down',s:'down',S:'down',ArrowLeft:'left',a:'left',A:'left',ArrowRight:'right',d:'right',D:'right'};if(keys[e.key]){e.preventDefault();setDirection(keys[e.key]);}};
    window.addEventListener('keydown',keyHandler);stage.addEventListener('click',e=>{const btn=e.target.closest('[data-dir]');if(btn)setDirection(btn.dataset.dir);});$('#snakeStart',stage).addEventListener('click',start);$('#snakePause',stage).addEventListener('click',pause);attachStageTools(stage,'snake',reset);reset();
    activeCleanup=()=>{clearInterval(timer);window.removeEventListener('keydown',keyHandler);};
  }

  const QUESTIONS = [
    {cat:'football',q:'كم لاعبًا يبدأ به كل فريق مباراة كرة القدم داخل الملعب؟',a:['9 لاعبين','10 لاعبين','11 لاعبًا','12 لاعبًا'],c:2,why:'الفريق يبدأ المباراة بـ11 لاعبًا، منهم حارس المرمى.'},
    {cat:'football',q:'ما اسم البطولة القارية الأهم لمنتخبات أوروبا؟',a:['كوبا أمريكا','يورو','كأس آسيا','أمم أفريقيا'],c:1,why:'بطولة أمم أوروبا تُعرف باسم اليورو.'},
    {cat:'football',q:'كم دقيقة زمن المباراة الأصلية في كرة القدم، دون الوقت بدل الضائع؟',a:['80 دقيقة','90 دقيقة','100 دقيقة','120 دقيقة'],c:1,why:'المباراة الأصلية شوطان، كل شوط 45 دقيقة.'},
    {cat:'football',q:'ما لون البطاقة التي تعني الطرد؟',a:['الصفراء','الخضراء','الزرقاء','الحمراء'],c:3,why:'البطاقة الحمراء تعني طرد اللاعب.'},
    {cat:'football',q:'ما اسم المنطقة التي يقف فيها حارس المرمى لحماية المرمى؟',a:['منطقة الجزاء','دائرة المنتصف','خط التماس','منطقة الركنية'],c:0,why:'منطقة الجزاء هي المنطقة الكبيرة أمام المرمى.'},
    {cat:'science',q:'ما الكوكب المعروف بالكوكب الأحمر؟',a:['الزهرة','المريخ','المشتري','عطارد'],c:1,why:'يبدو المريخ أحمر بسبب أكاسيد الحديد على سطحه.'},
    {cat:'science',q:'ما الغاز الذي تمتصه النباتات خلال البناء الضوئي؟',a:['الأكسجين','النيتروجين','ثاني أكسيد الكربون','الهيدروجين'],c:2,why:'تستخدم النباتات ثاني أكسيد الكربون والماء لصنع الغذاء.'},
    {cat:'science',q:'كم عدد عظام جسم الإنسان البالغ تقريبًا؟',a:['106','206','306','406'],c:1,why:'يحتوي جسم الإنسان البالغ عادةً على 206 عظمات.'},
    {cat:'science',q:'ما وحدة قياس شدة التيار الكهربائي؟',a:['الفولت','الأوم','الأمبير','الواط'],c:2,why:'الأمبير هو وحدة قياس شدة التيار الكهربائي.'},
    {cat:'science',q:'أي جزء من النبات يمتص الماء من التربة؟',a:['الأوراق','الجذر','الزهرة','الثمرة'],c:1,why:'الجذور تمتص الماء والأملاح من التربة.'},
    {cat:'general',q:'ما عاصمة اليابان؟',a:['أوساكا','كيوتو','طوكيو','هيروشيما'],c:2,why:'طوكيو هي عاصمة اليابان.'},
    {cat:'general',q:'كم ضلعًا للمثلث؟',a:['ثلاثة','أربعة','خمسة','ستة'],c:0,why:'المثلث شكل هندسي له ثلاثة أضلاع.'},
    {cat:'general',q:'ما أكبر محيط على سطح الأرض؟',a:['الأطلسي','الهندي','المتجمد الشمالي','الهادئ'],c:3,why:'المحيط الهادئ هو الأكبر مساحة.'},
    {cat:'general',q:'ما اللغة الرسمية في البرازيل؟',a:['الإسبانية','البرتغالية','الفرنسية','الإنجليزية'],c:1,why:'البرتغالية هي اللغة الرسمية في البرازيل.'},
    {cat:'general',q:'كم يومًا في السنة الكبيسة؟',a:['364','365','366','367'],c:2,why:'السنة الكبيسة تتكون من 366 يومًا.'},
    {cat:'general',q:'أي من هذه الحيوانات من الثدييات؟',a:['التمساح','الدولفين','السلحفاة','الأخطبوط'],c:1,why:'الدولفين من الثدييات ويتنفس الهواء.'},
    {cat:'science',q:'ما أقرب نجم إلى الأرض؟',a:['الشمس','الشعرى اليمانية','قنطورس','النسر الواقع'],c:0,why:'الشمس هي أقرب نجم إلى الأرض.'},
    {cat:'football',q:'كم حكمًا مساعدًا على خطي التماس في الطاقم المعتاد؟',a:['واحد','اثنان','ثلاثة','أربعة'],c:1,why:'يوجد عادةً حكمان مساعدان، واحد على كل خط تماس.'}
  ];
  function initQuiz(stage) {
    stage.innerHTML = `${stageHeader('quiz')}<div class="game-area quiz-wrap"><div class="mode-switch" id="quizCategories"><button class="active" data-cat="all">متنوع</button><button data-cat="football">كورة</button><button data-cat="science">علوم</button><button data-cat="general">معلومات عامة</button></div><div id="quizPlay"><div class="game-stats"><div class="mini-stat">السؤال <strong id="quizCount">1 / 10</strong></div><div class="mini-stat">الإجابات الصح <strong id="quizScore">0</strong></div></div><div class="quiz-progress"><span id="quizProgress" style="width:10%"></span></div><div class="game-message" id="quizFeedback">اختار إجابة واحدة.</div><h2 class="quiz-question" id="quizQuestion"></h2><div class="quiz-options" id="quizOptions"></div></div><div class="action-row"><button class="secondary-action" id="quizRestart">ابدأ مجموعة جديدة</button></div></div>`;
    let category='all',questions=[],index=0,score=0,locked=false,nextTimer=null;
    const play=$('#quizPlay',stage),qEl=$('#quizQuestion',stage),opts=$('#quizOptions',stage),feedback=$('#quizFeedback',stage);
    function pickQuestions(){const list=QUESTIONS.filter(q=>category==='all'||q.cat===category);for(let i=list.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[list[i],list[j]]=[list[j],list[i]];}return list.slice(0,10);}
    function start(){clearTimeout(nextTimer);questions=pickQuestions();index=0;score=0;locked=false;play.hidden=false;$('#quizScore',stage).textContent='0';renderQuestion();}
    function renderQuestion(){const q=questions[index];if(!q){end();return;}$('#quizCount',stage).textContent=`${index+1} / ${questions.length}`;$('#quizProgress',stage).style.width=`${(index/questions.length)*100}%`;qEl.textContent=q.q;feedback.textContent='اختار إجابة واحدة.';opts.innerHTML=q.a.map((answer,i)=>`<button class="quiz-option" data-answer="${i}" type="button">${answer}</button>`).join('');}
    function answer(choice){if(locked)return;locked=true;const q=questions[index];const buttons=$$('[data-answer]',opts);buttons.forEach((btn,i)=>{btn.disabled=true;if(i===q.c)btn.classList.add('correct');if(i===choice&&i!==q.c)btn.classList.add('wrong');});if(choice===q.c){score++;$('#quizScore',stage).textContent=score;tone(650,.07);feedback.textContent='إجابة صحيحة! '+q.why;}else{tone(240,.1);feedback.textContent='مش دي. '+q.why;}nextTimer=setTimeout(()=>{index++;locked=false;if(index<questions.length)renderQuestion();else end();},1250);}
    function end(){play.innerHTML=`<div class="quiz-result"><div class="kicker">خلصت الجولة</div><div class="result-score">${score} / ${questions.length}</div><h2> ${score>=8?'ممتاز يا موسوعة!':score>=5?'شغل كويس!':'جولة للتعلم والتحسين.'}</h2><p class="result-sub">${score} إجابة صحيحة من ${questions.length}. ${score>=8?'واضح إن معلوماتك قوية.':'جرّب مرة تانية وشوف هتجيب كام.'}</p><button class="main-action" id="quizAgain">العب مجموعة جديدة</button></div>`;$('#quizProgress',stage).style.width='100%';const points=score*20+20;state.quizCorrectBest=Math.max(Number(state.quizCorrectBest)||0,score);finishGame('quiz',points,`جاوبت ${score} من ${questions.length} صح.`);$('#quizAgain',stage).addEventListener('click',start);}
    $('#quizCategories',stage).addEventListener('click',e=>{const btn=e.target.closest('[data-cat]');if(!btn)return;category=btn.dataset.cat;$$('[data-cat]',stage).forEach(b=>b.classList.toggle('active',b===btn));start();});
    opts.addEventListener('click',e=>{const btn=e.target.closest('[data-answer]');if(btn)answer(Number(btn.dataset.answer));});$('#quizRestart',stage).addEventListener('click',start);attachStageTools(stage,'quiz',start);start();
    activeCleanup=()=>clearTimeout(nextTimer);
  }

  function setupProfile() {
    const modal=$('#profileModal'),input=$('#playerNameInput');
    const open=()=>{input.value=state.name;modal.hidden=false;input.focus();};
    const close=()=>{modal.hidden=true;};
    $('#profileButton').addEventListener('click',open);$('#closeProfile').addEventListener('click',close);$('#cancelProfile').addEventListener('click',close);
    $('#saveProfile').addEventListener('click',()=>{const name=input.value.trim().slice(0,18);if(name.length<2){showToast('اكتب اسمًا من حرفين على الأقل.');return;}state.name=name;saveState();close();showToast('اتحفظ اسمك. نورت تحدي!');});
    modal.addEventListener('click',e=>{if(e.target===modal)close();});input.addEventListener('keydown',e=>{if(e.key==='Enter')$('#saveProfile').click();});
  }
  function setupEvents() {
    document.addEventListener('click',e=>{
      const launch=e.target.closest('[data-launch]');if(launch){launchGame(launch.dataset.launch);return;}
      const filter=e.target.closest('[data-filter]');if(filter){applyFilter(filter.dataset.filter);return;}
      const back=e.target.closest('[data-back-home]');if(back){location.hash='home';return;}
    });
    $('#exitGame').addEventListener('click',()=>{stopActiveGame();if(location.hash==='#games'){showView('gamesView');}else{location.hash='games';}});
    $('#soundToggle').addEventListener('click',()=>{state.sound=!state.sound;saveState();tone(550,.06);showToast(state.sound?'الصوت اشتغل.':'الصوت اتكتم.');});
    $('#mobileMenuButton').addEventListener('click',()=>{$('#mobileNav').hidden=!$('#mobileNav').hidden;});
    $('#dailyJump').addEventListener('click',()=>{document.querySelector('#dailyBanner').scrollIntoView({behavior:'smooth'});});
    $('#dailyStart').addEventListener('click',()=>{if(state.dailyLast===todayKey()){showToast('أنهيت تحدي النهارده بالفعل. ارجع بكرة لتحدي جديد!');return;}launchGame('memory',{daily:true});});
    window.addEventListener('hashchange',routeFromHash);
    window.addEventListener('beforeunload',stopActiveGame);
  }

  function init() {
    $('#yearNow').textContent=new Date().getFullYear();
    renderStats();renderAllGames();setupProfile();setupEvents();routeFromHash();
  }
  init();
})();
