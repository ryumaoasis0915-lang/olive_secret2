/* =========================================================
   裏OLIVE（ura.html）の動き
   1. ヒーローの背景ネットワーク
   2. 拡張生態系シミュレーター（27市町村の地図の上で学生が動く）
   3. サテライトキャンパス構想マップ（シミュレーターと連動）
   データは ura-data.js と okayama-map.js
   ========================================================= */
(function(){
'use strict';
if(typeof OKAYAMA_MAP === 'undefined' || typeof URA_SATS === 'undefined') return;

var REDUCE = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
var SP = {}; URA_SPECIES.forEach(function(s){ SP[s.id] = s; });
var SP_IDS = URA_SPECIES.map(function(s){ return s.id; });
var WB_COLOR = '#ff8fb1';
var PHASE_COLOR = {0:'#e6c25a', 1:'#26e0c8', 2:'#4f8fd6', 3:'#5d7d9c'};
var SAT_BY = {}; URA_SATS.forEach(function(s){ SAT_BY[s.muni] = s; });
var UNIV_BY = {}; URA_UNIVS.forEach(function(u){ UNIV_BY[u.muni] = u; });

function rnd(a,b){ return a + Math.random()*(b-a); }
function pick(a){ return a[Math.floor(Math.random()*a.length)]; }
function wpick(items, wf){
  var tot = 0, ws = items.map(function(it){ var w = Math.max(0, wf(it)); tot += w; return w; });
  if(tot <= 0) return null;
  var r = Math.random()*tot;
  for(var i=0;i<items.length;i++){ r -= ws[i]; if(r <= 0) return items[i]; }
  return items[items.length-1];
}
function hexA(hex, a){
  var n = parseInt(hex.slice(1),16);
  return 'rgba(' + (n>>16&255) + ',' + (n>>8&255) + ',' + (n&255) + ',' + a + ')';
}
function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }

/* =========================================================
   1. ヒーロー背景
   ========================================================= */
(function hero(){
  var cv = document.getElementById('heroNet'); if(!cv) return;
  var ctx = cv.getContext('2d'), W, H, dpr, pts = [], runners = [], visible = true;
  function size(){
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = W*dpr; cv.height = H*dpr; ctx.setTransform(dpr,0,0,dpr,0,0);
    var n = Math.round(Math.min(110, W*H/14000));
    pts = [];
    for(var i=0;i<n;i++) pts.push({x:rnd(0,W), y:rnd(0,H), vx:rnd(-.18,.18), vy:rnd(-.18,.18), c:pick(URA_SPECIES).color, r:rnd(1.2,2.6)});
  }
  size(); window.addEventListener('resize', size);
  new IntersectionObserver(function(e){ visible = e[0].isIntersecting; }).observe(cv);
  var D = 150;
  function frame(){
    requestAnimationFrame(frame);
    if(!visible) return;
    ctx.clearRect(0,0,W,H);
    var i, j, a, b, dx, dy, d;
    for(i=0;i<pts.length;i++){
      a = pts[i];
      if(!REDUCE){ a.x += a.vx; a.y += a.vy; }
      if(a.x<0||a.x>W) a.vx*=-1; if(a.y<0||a.y>H) a.vy*=-1;
    }
    ctx.lineWidth = 1;
    for(i=0;i<pts.length;i++){ a = pts[i];
      for(j=i+1;j<pts.length;j++){ b = pts[j];
        dx = a.x-b.x; dy = a.y-b.y; d = dx*dx+dy*dy;
        if(d < D*D){
          ctx.strokeStyle = 'rgba(120,200,240,' + (0.16*(1-Math.sqrt(d)/D)) + ')';
          ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.stroke();
          if(!REDUCE && runners.length < 40 && Math.random() < 0.0009) runners.push({a:a,b:b,t:0,c:a.c});
        }
      }
    }
    for(i=0;i<pts.length;i++){ a = pts[i];
      ctx.fillStyle = hexA(a.c,.85); ctx.beginPath(); ctx.arc(a.x,a.y,a.r,0,7); ctx.fill();
    }
    ctx.globalCompositeOperation = 'lighter';
    for(i=runners.length-1;i>=0;i--){ var r = runners[i]; r.t += 0.012;
      if(r.t >= 1){ runners.splice(i,1); continue; }
      var x = r.a.x+(r.b.x-r.a.x)*r.t, y = r.a.y+(r.b.y-r.a.y)*r.t;
      ctx.fillStyle = hexA(r.c,.9); ctx.beginPath(); ctx.arc(x,y,2.2,0,7); ctx.fill();
      ctx.fillStyle = hexA(r.c,.18); ctx.beginPath(); ctx.arc(x,y,7,0,7); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  frame();
})();

/* =========================================================
   2. シミュレーター
   ========================================================= */
var SIM = (function(){
  var stage = document.getElementById('simStage'); if(!stage) return null;
  var cv = document.getElementById('simCanvas'), ctx = cv.getContext('2d');
  var bg = document.createElement('canvas'), bgx = bg.getContext('2d');
  var tip = document.getElementById('simTip');
  var elYear = document.getElementById('simYear'), elBadge = document.getElementById('simBadge');
  var kS = document.getElementById('kStudents'), kE = document.getElementById('kEdges'), kD = document.getElementById('kDiv'), kI = document.getElementById('kInno'), kW = document.getElementById('kWb'), kWc = document.getElementById('kWc'), kWn = document.getElementById('kWn'), kWe = document.getElementById('kWe');
  var feedEl = document.getElementById('feed'), sparkEl = document.getElementById('spark');
  var endEl = document.getElementById('simEnd');

  var Y0 = 2027, Y1 = 2047, SEC_PER_YEAR = 4.6;
  var W, H, dpr, s, ox, oy;
  var nodes = [], NB = {}, WORLD;
  var agents = [], edges = {}, bursts = [], floats = [];
  var year, mode = 'on', playing = !REDUCE, speed = 1, inView = false;
  var ghostWb = null, innoTotal, wb, wbHist, glints = [], lastWbFeed = 0, history, ghost = null, ghostMode = null, lastFeed = 0, feedCount = 0, usedIdea = {};
  var enabled = {}; SP_IDS.forEach(function(id){ enabled[id] = true; });
  var selected = null, hover = null, onSelectCb = null, ended = false;

  /* ---- ノード ---- */
  OKAYAMA_MAP.muni.forEach(function(m){
    var n = {name:m.name, x:m.cx, y:m.cy, path:new Path2D(m.d), sat:SAT_BY[m.name], univ:UNIV_BY[m.name] || null,
             live:{}, mem:{}, inno:0, pulse:0, open:false, div:0};
    nodes.push(n); NB[m.name] = n;
  });
  // 地図の重心の微調整（ラベルが重ならないように少しずらす）
  if(NB['早島町']) NB['早島町'].y -= 4;
  WORLD = {name:'首都圏・世界', x:842, y:938, world:true, live:{}, mem:{}, inno:0, pulse:0, open:true, div:0};

  function isOpen(n){
    if(n.world) return true;
    if(mode === 'off') return !!n.univ;
    return (n.sat && n.sat.open <= year) || !!n.univ;
  }
  function isSatOpen(n){ return mode === 'on' && n.sat && n.sat.open <= year; }
  // 混ざりやすさ：サテライト＝共に暮らす場は高い／キャンパス都市だけ＝学部ごとに閉じがち
  function mixing(n){
    if(n.world) return 0;
    if(isSatOpen(n)) return n.sat.star ? 1.15 : 1;
    return n.univ ? 0.9 : 0;
  }

  /* ---- サイズ ---- */
  function resize(){
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = stage.clientWidth; H = stage.clientHeight;
    cv.width = W*dpr; cv.height = H*dpr;
    s = Math.min(W/OKAYAMA_MAP.w, H/OKAYAMA_MAP.h) * 0.97;
    ox = (W - OKAYAMA_MAP.w*s)/2; oy = (H - OKAYAMA_MAP.h*s)/2 + H*0.012;
    bg.width = W*dpr; bg.height = H*dpr;
    bgx.setTransform(1,0,0,1,0,0); bgx.clearRect(0,0,bg.width,bg.height);
    bgx.setTransform(s*dpr,0,0,s*dpr,ox*dpr,oy*dpr);
    nodes.forEach(function(n){
      bgx.fillStyle = '#0b2235'; bgx.fill(n.path);
      bgx.strokeStyle = 'rgba(80,150,200,.35)'; bgx.lineWidth = 1.1/s*0.9; bgx.stroke(n.path);
    });
    // 瀬戸内海のほのかな光
    bgx.setTransform(dpr,0,0,dpr,0,0);
    var g = bgx.createRadialGradient(W*0.62,H*0.98,0,W*0.62,H*0.98,W*0.6);
    g.addColorStop(0,'rgba(38,120,200,.16)'); g.addColorStop(1,'rgba(38,120,200,0)');
    bgx.fillStyle = g; bgx.fillRect(0,0,W,H);
  }
  function P(x,y){ return [ox + x*s, oy + y*s]; }

  /* ---- 初期化 ---- */
  function reset(){
    year = Y0; agents = []; edges = {}; bursts = []; floats = []; glints = []; innoTotal = 0; history = [[Y0,0]];
    wb = {c:0, n:0, e:0}; wbHist = [[Y0,0]]; lastWbFeed = 0;
    lastFeed = 0; feedCount = 0; usedIdea = {}; ended = false; endEl.classList.remove('show');
    nodes.concat([WORLD]).forEach(function(n){ n.live = {}; n.mem = {}; n.inno = 0; n.wb = 0; n.warm = 0; n.pulse = 0; n.div = 0; });
    feedEl.innerHTML = '<li>' + (mode === 'on' ? 'サテライトが開くと、ここにイノベーションとWell-beingが流れます。' : 'サテライトのない「今の構造」で動かしています。') + '</li>';
    elBadge.textContent = mode === 'on' ? '拡張生態系モード（サテライトあり）' : '今の構造（サテライトなし）';
    elBadge.classList.toggle('off', mode === 'off');
    // 最初の学生を少し
    for(var i=0;i<24;i++) spawn();
  }

  /* ---- 学生を生む ---- */
  function spawnSpecies(){
    var prog = (year - Y0)/(Y1 - Y0);
    var w = {};
    SP_IDS.forEach(function(id){ w[id] = URA_UNIV_MIX[id] || 0; });
    if(mode === 'on'){ w.intl = 0.8 + prog*1.6; w.hs = 1.6; w.pro = 0.5 + prog*1.4; }
    else { w.intl = 0.8; w.hs = 0.9; w.pro = 0.45; }
    return wpick(SP_IDS, function(id){ return enabled[id] ? w[id] : 0; });
  }
  function spawn(fromNode, spForce){
    if(agents.length > maxAgents()) return;
    var sp = spForce || spawnSpecies(); if(!sp) return;
    var origin = fromNode;
    if(!origin){
      if(sp === 'intl' || sp === 'pro') origin = WORLD;
      else if(sp === 'hs') origin = pick(nodes);
      else origin = wpick(nodes.filter(function(n){ return n.univ; }), function(n){ return n.univ.w; });
    }
    var dest = chooseDest(origin, sp);
    if(!dest) return;
    launch({sp:sp, home:origin, hops:0}, origin, dest);
  }
  function maxAgents(){ return mode === 'on' ? 620 : 460; }
  function chooseDest(from, sp){
    var cands = nodes.filter(function(n){ return isOpen(n); });
    if(mode === 'off'){
      // 今の構造：学生はキャンパス都市にとどまりがち。高校生は県南の都市へ出ていく
      return wpick(cands, function(n){
        var d = Math.hypot(n.x-from.x, n.y-from.y);
        var w = n.univ.w * Math.exp(-d/420);
        if(n === from) w *= 6;
        if(sp === 'hs' && n.name === '岡山市') w *= 4;
        return w;
      });
    }
    return wpick(cands, function(n){
      if(n === from) return 0;
      var d = Math.hypot(n.x-from.x, n.y-from.y);
      var w = Math.exp(-d/(from.world ? 900 : 520));
      if(isSatOpen(n)){
        w *= 2.2;
        if(n.sat.wants.indexOf(sp) >= 0) w *= 2.6;
        if(n.sat.star) w *= 1.4;
        // OLIVEの手入れ：まだいない種を、いない場所へ送る
        if(!(n.live[sp] > 0) && !((n.mem[sp]||0) > 0.8)) w *= 1.8;
        w *= 1 + Math.min(n.inno, 40)*0.025;
      } else {
        w *= 0.35;
      }
      if(sp === 'hs') w *= Math.exp(-d/160);
      return w;
    });
  }
  function launch(a, from, to){
    a.from = from; a.to = to; a.t = 0; a.state = 'move';
    var dx = to.x-from.x, dy = to.y-from.y, d = Math.hypot(dx,dy) || 1;
    var bend = rnd(-0.28,0.28)*d;
    a.cx = (from.x+to.x)/2 - dy/d*bend; a.cy = (from.y+to.y)/2 + dx/d*bend;
    a.dur = Math.max(0.5, d/190) * rnd(0.85,1.2);
    a.x = from.x; a.y = from.y; a.px = a.x; a.py = a.y;
    if(from === to){ a.state = 'stay'; a.stay = rnd(2,5); a.ang = rnd(0,7); a.rad = rnd(5,13); a.node = to; to.live[a.sp] = (to.live[a.sp]||0)+1; }
    if(agents.indexOf(a) < 0) agents.push(a);
  }
  function edgeKey(a,b){ return a.name < b.name ? a.name + '|' + b.name : b.name + '|' + a.name; }
  function strengthen(a,b,v){
    if(a === b) return;
    var k = edgeKey(a,b), e = edges[k];
    if(!e){ e = edges[k] = {a:a, b:b, w:0, flash:0}; }
    e.w += v;
  }

  /* ---- イノベーションの文 ---- */
  var OUT = {
    med:['遠隔見守り','予防の仕組み','在宅ケアの新サービス','健康データの活用'],
    eng:['センサー網','自動化ロボット','アプリ','データ基盤','試作機'],
    agr:['循環型の生産','土と水の再生','新しい特産品','生きもの調査'],
    edu:['子ども向けの教室','探究の教材','学び直し講座'],
    biz:['学生ベンチャー','共同ブランド','新しい販路','地域ファンド'],
    art:['アート作品','映像アーカイブ','新しいデザイン','まちの物語'],
    intl:['多言語ツアー','海外との共同研究','輸出ルート'],
    hs:['高校生の探究プロジェクト','高校生ガイド'],
    pro:['社会人と学生の共同研究','副業プロジェクト','技能継承の仕組み']
  };
  function present(n){
    var out = [];
    SP_IDS.forEach(function(id){ if((n.live[id]||0) + (n.mem[id]||0)*0.5 >= 1) out.push(id); });
    return out;
  }
  function innovate(n){
    var ps = present(n); if(ps.length < 2) return;
    var text, used, cross = null, sps;
    var ideas = (n.sat && n.sat.ideas || []).filter(function(it){ return ps.indexOf(it.s[0]) >= 0 && ps.indexOf(it.s[1]) >= 0; });
    var fresh = ideas.filter(function(it){ return !usedIdea[n.name + it.t]; });
    if(fresh.length && Math.random() < 0.75){
      used = pick(fresh); usedIdea[n.name + used.t] = 1; text = used.t; sps = used.s;
    } else {
      // 地域間のイノベーション：強い線でつながった相手と
      var links = [];
      for(var k in edges){ var e = edges[k]; if(e.w > 2.5 && (e.a === n || e.b === n)){ var o = e.a === n ? e.b : e.a; if(!o.world && o.sat) links.push({o:o, e:e}); } }
      if(links.length && Math.random() < 0.38){
        var L = wpick(links, function(l){ return l.e.w; });
        var a = pick(ps), bList = present(L.o), b = bList.length ? pick(bList) : pick(ps);
        cross = L;
        text = pick(n.sat.seeds) + '（' + short(n.name) + '）× ' + pick(L.o.sat.seeds) + '（' + short(L.o.name) + '）→ ' + pick(OUT[b]);
        sps = [a,b]; L.e.flash = 1; L.e.w += 1.5; L.o.pulse = 1;
      } else {
        var a2 = pick(ps), rest = ps.filter(function(x){ return x !== a2; }), b2 = pick(rest);
        text = pick(n.sat ? n.sat.seeds : ['まち']) + 'の' + pick(OUT[b2]);
        sps = [a2,b2];
      }
    }
    n.inno++; innoTotal++; n.pulse = 1;
    bursts.push({x:n.x, y:n.y, t:0, c:SP[sps[0]].color, c2:SP[sps[1]].color});
    if(floats.length < 7 && Math.random() < 0.55) floats.push({x:n.x, y:n.y, t:0, txt:'✦ ' + SP[sps[0]].name.split('・')[0] + '×' + SP[sps[1]].name.split('・')[0]});
    // イノベーションが、次の学生を呼ぶ（正のループ）
    var k2 = mode === 'on' ? (Math.random() < 0.7 ? 2 : 1) : (Math.random() < 0.3 ? 1 : 0);
    for(var i=0;i<k2;i++){ spawn(Math.random() < 0.5 ? n : null); }
    pushFeed(n, text, sps, !!cross);
    wellbeing(n, sps[0], 'c');
  }
  function short(name){ return name.replace(/(市|町|村)$/,''); }

  /* ---- Well-being の文：役に立つ歓び・必要とされる誇り・いくつもの人生を生きる自由 ---- */
  var WB_KIND = {
    c:{label:'役に立つ歓び',  color:'#ffb86b'},
    n:{label:'必要とされる誇り', color:'#ff8fb1'},
    e:{label:'いくつもの人生', color:'#c9a6ff'}
  };
  var WB_TXT = {
    c:{
      med:['ひとり暮らしの高齢者の、毎朝の話し相手になった','診療所の待ち時間を、おしゃべりの時間に変えた'],
      eng:['「{s}」の困りごとを、小さなアプリで解決した','壊れたままの機械を、町工場の人と直した'],
      agr:['「{s}」の手入れを手伝い、収穫を分け合った','耕作放棄地に、もう一度花を咲かせた'],
      edu:['放課後の子どもたちと、宿題と夕暮れを共にした','不登校の中学生の、最初の居場所になった'],
      biz:['商店街の店主と、売り方をいちから考え直した','「{s}」の売上を、去年より少しだけ伸ばした'],
      art:['「{s}」の物語を映像にして、遠くの家族に届けた','閉じていた空き家に、灯りと絵を戻した'],
      intl:['「{s}」を母国のことばで世界に紹介した','地元の小学校で、母国の料理と遊びを教えた'],
      hs:['地元の大人と一緒に「{s}」の課題を調べ、提案した','祖父母の町のために、はじめて企画を立てた'],
      pro:['若い学生に、30年かけて磨いた技を手渡した','東京で培った経験を、町の役場で生かした']
    },
    n:['「来年も、来てね」と言われた','地域の寄り合いに、毎月呼ばれるようになった','下宿先の家族の一員になった','祭りの担い手として、名前で呼ばれた','「{s}」に、いないと困る人になった','卒業後も、相談の電話がかかってくるようになった'],
    e:['「{s}」で、まったく違う専攻の仲間と一週間暮らした','漁師や農家と、夜明けから一日を働いた','もうひとつの人生のような1か月を過ごした','留学生と一緒に、はじめて地元の祭りに出た','都会では出会えない大人に、生き方を教わった','「{s}」で、自分の知らなかった得意に出会った']
  };
  function wellbeing(n, sp, kind){
    kind = kind || pick(['c','c','n','e','e']);
    wb[kind]++; n.wb++; n.warm = Math.min(1.5, n.warm + 0.35);
    glints.push({x:n.x + rnd(-8,8), y:n.y + rnd(-4,4), t:0, c:WB_KIND[kind].color});
    var tpl = kind === 'c' ? pick(WB_TXT.c[sp]) : pick(WB_TXT[kind]);
    var seed = n.sat ? pick(n.sat.seeds) : 'まち';
    var now = performance.now();
    if(now - lastWbFeed < (speed > 1 ? 900 : 1500)) return;
    lastWbFeed = now;
    clearPlaceholder();
    var li = document.createElement('li'); li.className = 'wbi';
    li.innerHTML = '<span class="y">' + Math.floor(year) + '</span><span class="w">' + esc(n.name) + '</span>' +
      '<span class="wbtag" style="background:' + WB_KIND[kind].color + '">' + WB_KIND[kind].label + '</span>' +
      '<span class="dots"><i style="background:' + SP[sp].color + '"></i></span><br>' + esc(({pro:'社会人研究員が、',hs:'高校生が、',intl:'留学生が、'}[sp] || SP[sp].name.split('・')[0] + 'の学生が、') + tpl.replace('{s}', seed));
    feedEl.insertBefore(li, feedEl.firstChild);
    while(feedEl.children.length > 30) feedEl.removeChild(feedEl.lastChild);
  }
  function clearPlaceholder(){
    if(feedEl.children.length === 1 && !feedEl.firstChild.querySelector('.y')) feedEl.innerHTML = '';
  }
  function pushFeed(n, text, sps, cross){
    feedCount++;
    var now = performance.now();
    if(now - lastFeed < (speed > 1 ? 520 : 820)) return;
    lastFeed = now;
    clearPlaceholder();
    var li = document.createElement('li');
    li.innerHTML = '<span class="y">' + Math.floor(year) + '</span><span class="w">' + esc(n.name) + '</span>' + (cross ? '<span class="cross">地域間</span>' : '') +
      '<span class="dots">' + sps.map(function(id){ return '<i style="background:' + SP[id].color + '"></i>'; }).join('') + '</span><br>' + esc(text);
    feedEl.insertBefore(li, feedEl.firstChild);
    while(feedEl.children.length > 30) feedEl.removeChild(feedEl.lastChild);
  }

  /* ---- 1ステップ ---- */
  var spawnAcc = 0, histAcc = 0;
  function step(dt){
    var dy = dt / SEC_PER_YEAR;
    year = Math.min(Y1, year + dy);
    var prog = (year - Y0)/(Y1 - Y0);
    var openSats = 0; nodes.forEach(function(n){ if(isSatOpen(n)) openSats++; });

    // 生まれる学生
    var rate = mode === 'on' ? (4 + openSats*0.75 + prog*6) : 5.5;
    spawnAcc += rate*dt;
    while(spawnAcc >= 1){ spawnAcc--; spawn(); }

    // 動かす
    for(var i=agents.length-1;i>=0;i--){
      var a = agents[i];
      a.px = a.x; a.py = a.y;
      if(a.state === 'move'){
        a.t += dt / a.dur;
        if(a.t >= 1){
          var to = a.to;
          strengthen(a.from, to, 1);
          if(a.leaving){ agents.splice(i,1); continue; }
          a.state = 'stay'; a.node = to; a.stay = rnd(2.2,5.5) * (mode === 'on' ? 1.2 : 1);
          a.ang = rnd(0,7); a.rad = rnd(5,14);
          to.live[a.sp] = (to.live[a.sp]||0) + 1;
          to.mem[a.sp] = (to.mem[a.sp]||0) + 0.6;
          a.x = to.x; a.y = to.y;
        } else {
          var t = a.t, u = 1-t;
          a.x = u*u*a.from.x + 2*u*t*a.cx + t*t*a.to.x;
          a.y = u*u*a.from.y + 2*u*t*a.cy + t*t*a.to.y;
        }
      } else {
        a.stay -= dt; a.ang += dt*1.6;
        a.x = a.node.x + Math.cos(a.ang)*a.rad; a.y = a.node.y + Math.sin(a.ang)*a.rad*0.8;
        if(a.stay <= 0){
          var n0 = a.node; n0.live[a.sp] = Math.max(0,(n0.live[a.sp]||0)-1);
          // 滞在の終わりに、Well-being が生まれる（共に暮らす場所ほど生まれやすい）
          var pw = isSatOpen(n0) ? 0.55 + 0.06*Math.min(n0.div,6) : 0.1;
          if(enabled[a.sp] && Math.random() < pw) wellbeing(n0, a.sp);
          var hopP = mode === 'on' ? (0.32 + prog*0.38) : 0.08;
          if(a.hops < 4 && Math.random() < hopP){
            var nx = chooseDest(n0, a.sp);
            if(nx && nx !== n0){ a.hops++; launch(a, n0, nx); continue; }
          }
          // 帰る（または県外へ出ていく）
          var home = a.home;
          if(mode === 'off' && a.sp === 'hs' && Math.random() < 0.5) home = WORLD; // 今の構造：高校生の一部は県外へ
          if(home === n0){ agents.splice(i,1); continue; }
          a.leaving = true; launch(a, n0, home);
        }
      }
    }

    // 記憶の減衰・多様度・イノベーション
    var decay = Math.exp(-dy/2.2);
    var divSum = 0, divN = 0;
    nodes.forEach(function(n){
      SP_IDS.forEach(function(id){ if(n.mem[id]) n.mem[id] *= decay; });
      n.pulse = Math.max(0, n.pulse - dt*1.4);
      n.warm = Math.max(0, n.warm - dt*0.35);
      var ps = present(n); n.div = ps.length;
      if(isOpen(n)){
        // シャノン指数
        var tot = 0, H2 = 0;
        SP_IDS.forEach(function(id){ tot += (n.live[id]||0) + (n.mem[id]||0); });
        if(tot > 0){ SP_IDS.forEach(function(id){ var p = ((n.live[id]||0) + (n.mem[id]||0))/tot; if(p > 0) H2 -= p*Math.log(p); }); }
        divSum += H2; divN++;
        var m = mixing(n);
        if(n.div >= 2 && m > 0){
          var r = 0.022 * Math.pow(n.div - 1, 1.75) * m;
          if(Math.random() < r*dt) innovate(n);
        }
      }
    });
    WORLD.pulse = Math.max(0, WORLD.pulse - dt*1.4);
    var ed = Math.exp(-dy*0.12);
    for(var k in edges){ var e = edges[k]; e.w *= ed; e.flash = Math.max(0, e.flash - dt*0.9); if(e.w < 0.05) delete edges[k]; }
    for(i=bursts.length-1;i>=0;i--){ bursts[i].t += dt*0.9; if(bursts[i].t >= 1) bursts.splice(i,1); }
    for(i=glints.length-1;i>=0;i--){ glints[i].t += dt*0.55; if(glints[i].t >= 1) glints.splice(i,1); }
    for(i=floats.length-1;i>=0;i--){ floats[i].t += dt*0.45; if(floats[i].t >= 1) floats.splice(i,1); }

    histAcc += dy;
    if(histAcc >= 0.2){ histAcc = 0; history.push([year, innoTotal]); wbHist.push([year, wb.c+wb.n+wb.e]); drawSpark(); }

    // 表示
    var eCount = 0; for(var k3 in edges){ if(edges[k3].w >= 1) eCount++; }
    kS.textContent = agents.length.toLocaleString();
    kE.textContent = eCount.toLocaleString();
    kD.textContent = (divN ? divSum/divN : 0).toFixed(2);
    kI.textContent = innoTotal.toLocaleString();
    kW.textContent = (wb.c+wb.n+wb.e).toLocaleString();
    kWc.textContent = wb.c.toLocaleString(); kWn.textContent = wb.n.toLocaleString(); kWe.textContent = wb.e.toLocaleString();
    elYear.innerHTML = Math.floor(year) + '<small>YEAR ／ サテライト ' + openSats + ' / 27 開設</small>';

    if(year >= Y1 && !ended) finish();
  }

  function finish(){
    ended = true; playing = false; syncPlay();
    history.push([Y1, innoTotal]); wbHist.push([Y1, wb.c+wb.n+wb.e]); drawSpark();
    var wbT = wb.c+wb.n+wb.e;
    var eCount = 0; for(var k in edges){ if(edges[k].w >= 1) eCount++; }
    var cmp = '';
    if(ghost && ghostMode !== mode){
      var g = ghost[ghost.length-1][1];
      cmp = mode === 'on'
        ? '同じ20年を「サテライトなし」で動かしたときは、イノベーション ' + g.toLocaleString() + ' 件、Well-being ' + ghostWb[ghostWb.length-1][1].toLocaleString() + '。'
        : '「サテライトあり」で動かしたときは、イノベーション ' + g.toLocaleString() + ' 件、Well-being ' + ghostWb[ghostWb.length-1][1].toLocaleString() + 'でした。';
    }
    document.getElementById('endTitle').textContent = mode === 'on' ? '2047年、岡山は、実りつづける生態系になった。' : '2047年、今の構造のまま。';
    document.getElementById('endText').innerHTML = 'イノベーション <b class="ura-gold">' + innoTotal.toLocaleString() + '</b> 件、Well-being <b style="color:#ff8fb1">' + wbT.toLocaleString() + '</b>、関係の線 <b class="ura-glow">' + eCount + '</b> 本。<br>' + cmp +
      (mode === 'on' ? '<br>だれかの役に立ち、どこかで必要とされ、いくつもの人生を生きる。<br>その実りは、種が<b>混ざる場所の数</b>から生まれます。' : '<br>学生は県南のキャンパス都市にとどまり、種は混ざりにくいまま。高校生の一部は県外へ。');
    document.getElementById('endCompare').textContent = mode === 'on' ? 'サテライトなしと比べる' : 'サテライトありで見る';
    endEl.classList.add('show');
  }

  /* ---- 描画 ---- */
  function draw(){
    ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0,0,cv.width,cv.height);
    ctx.drawImage(bg,0,0);
    ctx.setTransform(dpr,0,0,dpr,0,0);

    // 選択中の市町村を塗る
    if(selected){ ctx.save(); ctx.setTransform(s*dpr,0,0,s*dpr,ox*dpr,oy*dpr); ctx.fillStyle = 'rgba(38,224,200,.14)'; ctx.fill(selected.path); ctx.restore(); }

    // 関係の線
    ctx.globalCompositeOperation = 'lighter';
    for(var k in edges){
      var e = edges[k]; if(e.w < 0.3) continue;
      var on = selected && (e.a === selected || e.b === selected);
      var A = P(e.a.x,e.a.y), B = P(e.b.x,e.b.y);
      var mx = (A[0]+B[0])/2, my = (A[1]+B[1])/2, dx = B[0]-A[0], dy = B[1]-A[1], L = Math.hypot(dx,dy)||1;
      var cx = mx - dy/L*L*0.12, cy = my + dx/L*L*0.12;
      var alpha = Math.min(0.75, 0.06 + e.w*0.025);
      if(selected && !on) alpha *= 0.25;
      ctx.lineWidth = Math.min(5, 0.5 + Math.log1p(e.w)*0.75) * (on ? 1.4 : 1);
      ctx.strokeStyle = e.flash > 0 ? 'rgba(230,194,90,' + (0.35 + e.flash*0.6) + ')' : (on ? 'rgba(230,194,90,' + Math.max(0.35,alpha) + ')' : 'rgba(60,200,220,' + alpha + ')');
      ctx.beginPath(); ctx.moveTo(A[0],A[1]); ctx.quadraticCurveTo(cx,cy,B[0],B[1]); ctx.stroke();
    }

    // 学生
    for(var i=0;i<agents.length;i++){
      var a = agents[i]; if(!enabled[a.sp]) continue;
      var p = P(a.x,a.y), q = P(a.px,a.py), c = SP[a.sp].color;
      var dim = selected && a.from !== selected && a.to !== selected && a.node !== selected;
      var al = dim ? 0.25 : 0.95;
      if(a.state === 'move'){
        ctx.strokeStyle = hexA(c, al*0.55); ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(q[0] - (p[0]-q[0])*3, q[1] - (p[1]-q[1])*3); ctx.lineTo(p[0],p[1]); ctx.stroke();
      }
      ctx.fillStyle = hexA(c, al); ctx.beginPath(); ctx.arc(p[0],p[1], a.state === 'move' ? 1.9 : 1.6, 0, 7); ctx.fill();
    }

    // 爆発
    bursts.forEach(function(b){
      var p = P(b.x,b.y), r = 6 + b.t*46*Math.max(.7,s*1.4);
      ctx.strokeStyle = hexA(b.c, (1-b.t)*0.85); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p[0],p[1],r,0,7); ctx.stroke();
      ctx.strokeStyle = hexA(b.c2, (1-b.t)*0.6); ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(p[0],p[1],r*0.62,0,7); ctx.stroke();
      for(var j=0;j<6;j++){ var an = j*1.047 + b.x; var rr = r*0.9;
        ctx.fillStyle = hexA(j%2 ? b.c : b.c2, (1-b.t)); ctx.beginPath(); ctx.arc(p[0]+Math.cos(an)*rr, p[1]+Math.sin(an)*rr, 1.8, 0, 7); ctx.fill(); }
    });
    ctx.globalCompositeOperation = 'source-over';

    // ノード
    var fs = Math.max(10, Math.min(13, 13*s/0.75));
    ctx.font = '700 ' + fs + 'px "Zen Kaku Gothic New", sans-serif'; ctx.textAlign = 'center';
    nodes.concat([WORLD]).forEach(function(n){
      var p = P(n.x,n.y), open = isOpen(n), sat = isSatOpen(n);
      var tot = 0; SP_IDS.forEach(function(id){ tot += (n.live[id]||0); });
      if(!open){
        if(mode === 'on' && n.sat){
          ctx.strokeStyle = 'rgba(150,200,240,.35)'; ctx.lineWidth = 1; ctx.setLineDash([2,3]);
          ctx.beginPath(); ctx.arc(p[0],p[1],4,0,7); ctx.stroke(); ctx.setLineDash([]);
        } else { ctx.fillStyle = 'rgba(150,200,240,.25)'; ctx.beginPath(); ctx.arc(p[0],p[1],1.8,0,7); ctx.fill(); }
        return;
      }
      var r = (n.world ? 7 : 4) + Math.sqrt(tot)*1.3 + n.pulse*7;
      var col = n.world ? '#d4a84b' : sat ? PHASE_COLOR[n.sat.phase] : '#cfe3f2';
      if(sat && n.sat.phase === 3) col = '#7fb0d8';
      var g = ctx.createRadialGradient(p[0],p[1],0,p[0],p[1],r*3.2);
      g.addColorStop(0, hexA(col, .55 + n.pulse*0.4)); g.addColorStop(1, hexA(col, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p[0],p[1],r*3.2,0,7); ctx.fill();
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(p[0],p[1], Math.max(3, r*0.55), 0, 7); ctx.fill();
      if(sat && n.sat.star){ ctx.strokeStyle = 'rgba(255,107,139,.9)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(p[0],p[1], r*0.55+4, 0, 7); ctx.stroke(); }
      if(n.univ && !n.world){ ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 1; ctx.strokeRect(p[0]-r*0.55-3, p[1]-r*0.55-3, r*1.1+6, r*1.1+6); }
      if(n === selected){ ctx.strokeStyle = '#e6c25a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p[0],p[1], r+9, 0, 7); ctx.stroke(); }
      // ラベル
      if(sat || n.world || n === selected || n === hover || (n.univ && mode === 'off')){
        var label = n.world ? n.name : (sat && n.sat.star ? n.name + '★' : n.name);
        ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(4,13,22,.9)'; ctx.strokeText(label, p[0], p[1] - r - 7);
        ctx.fillStyle = n === selected ? '#e6c25a' : 'rgba(232,243,251,.92)'; ctx.fillText(label, p[0], p[1] - r - 7);
      }
    });

    // Well-being のあたたかい光
    ctx.globalCompositeOperation = 'lighter';
    nodes.forEach(function(n){
      if(n.warm <= 0.02 || !isOpen(n)) return;
      var p = P(n.x,n.y), r = 14 + n.warm*22;
      var g = ctx.createRadialGradient(p[0],p[1],r*0.3,p[0],p[1],r);
      g.addColorStop(0,'rgba(255,143,177,0)'); g.addColorStop(0.7,'rgba(255,160,150,' + (0.16*n.warm) + ')'); g.addColorStop(1,'rgba(255,143,177,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p[0],p[1],r,0,7); ctx.fill();
    });
    glints.forEach(function(gl){
      var p = P(gl.x,gl.y), yy = p[1] - gl.t*30, al = gl.t < 0.2 ? gl.t/0.2 : 1 - gl.t, rr = 2.2 + (1-gl.t)*1.5;
      ctx.fillStyle = hexA(gl.c, al); ctx.beginPath(); ctx.arc(p[0], yy, rr, 0, 7); ctx.fill();
      ctx.fillStyle = hexA(gl.c, al*0.25); ctx.beginPath(); ctx.arc(p[0], yy, rr*3.2, 0, 7); ctx.fill();
    });
    ctx.globalCompositeOperation = 'source-over';

    // 浮かぶ文字
    ctx.font = '700 ' + Math.max(10, fs-1) + 'px "Zen Kaku Gothic New", sans-serif';
    floats.forEach(function(f){
      var p = P(f.x,f.y), yy = p[1] - 22 - f.t*34;
      var al = f.t < 0.15 ? f.t/0.15 : (1 - f.t);
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(4,13,22,' + (al*0.9) + ')'; ctx.strokeText(f.txt, p[0], yy);
      ctx.fillStyle = 'rgba(230,194,90,' + al + ')'; ctx.fillText(f.txt, p[0], yy);
    });
  }

  function drawSpark(){
    function mx(arr){ var m = 10; (arr||[]).forEach(function(h){ if(h[1] > m) m = h[1]; }); return m; }
    var mI = Math.max(mx(history), mx(ghost)), mW = Math.max(mx(wbHist), mx(ghostWb));
    function line(arr, m){ return arr.map(function(h,i){ var x = (h[0]-Y0)/(Y1-Y0)*318 + 1, y = 66 - h[1]/m*56; return (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); }).join(' '); }
    var html = '<line x1="0" y1="66.5" x2="320" y2="66.5" stroke="rgba(150,210,255,.18)"/>';
    if(ghost) html += '<path d="' + line(ghost, mI) + '" fill="none" stroke="#6c8aa3" stroke-width="1.2" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/>';
    if(ghostWb) html += '<path d="' + line(ghostWb, mW) + '" fill="none" stroke="#8a6a7a" stroke-width="1.2" stroke-dasharray="2 3" vector-effect="non-scaling-stroke"/>';
    html += '<path d="' + line(wbHist, mW) + '" fill="none" stroke="#ff8fb1" stroke-width="2" vector-effect="non-scaling-stroke"/>';
    html += '<path d="' + line(history, mI) + '" fill="none" stroke="#e6c25a" stroke-width="2" vector-effect="non-scaling-stroke"/>';
    sparkEl.innerHTML = html;
  }

  /* ---- ループ ---- */
  var last = 0;
  function loop(ts){
    requestAnimationFrame(loop);
    var dt = Math.min(0.05, (ts - last)/1000 || 0); last = ts;
    if(!inView) return;
    if(playing) step(dt*speed);
    draw();
  }

  /* ---- 操作 ---- */
  var btnPlay = document.getElementById('btnPlay');
  function syncPlay(){ btnPlay.textContent = playing ? '⏸ 一時停止' : '▶ 再生'; btnPlay.setAttribute('aria-pressed', playing ? 'true' : 'false'); }
  btnPlay.addEventListener('click', function(){ if(ended){ reset(); } playing = !playing; if(ended) playing = true; syncPlay(); });
  document.getElementById('btnRestart').addEventListener('click', function(){ reset(); playing = true; syncPlay(); });
  var SPEEDS = [1,2,4,0.5], si = 0;
  document.getElementById('btnSpeed').addEventListener('click', function(){ si = (si+1)%SPEEDS.length; speed = SPEEDS[si]; this.textContent = '速さ ×' + speed; });
  function setMode(m){
    if(m === mode) return;
    if(history.length > 3){ ghost = history.slice(); ghostWb = wbHist.slice(); ghostMode = mode; }
    mode = m;
    document.getElementById('btnModeOn').setAttribute('aria-pressed', m === 'on');
    document.getElementById('btnModeOff').setAttribute('aria-pressed', m === 'off');
    reset(); playing = true; syncPlay(); drawSpark();
  }
  document.getElementById('btnModeOn').addEventListener('click', function(){ setMode('on'); });
  document.getElementById('btnModeOff').addEventListener('click', function(){ setMode('off'); });
  document.getElementById('endReplay').addEventListener('click', function(){ reset(); playing = true; syncPlay(); });
  document.getElementById('endCompare').addEventListener('click', function(){ setMode(mode === 'on' ? 'off' : 'on'); });

  // 凡例
  var lg = document.getElementById('legend');
  URA_SPECIES.forEach(function(sp){
    var b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-pressed','true');
    b.innerHTML = '<i style="background:' + sp.color + ';color:' + sp.color + '"></i>' + esc(sp.name);
    b.addEventListener('click', function(){ enabled[sp.id] = !enabled[sp.id]; b.setAttribute('aria-pressed', enabled[sp.id]); });
    lg.appendChild(b);
  });

  // ホバー・クリック
  function nodeAt(ev){
    var r = cv.getBoundingClientRect(), mx = ev.clientX - r.left, my = ev.clientY - r.top, best = null, bd = 22;
    nodes.forEach(function(n){ var p = P(n.x,n.y), d = Math.hypot(p[0]-mx, p[1]-my); if(d < bd){ bd = d; best = n; } });
    return {n:best, x:mx, y:my};
  }
  cv.addEventListener('mousemove', function(ev){
    var h = nodeAt(ev); hover = h.n;
    cv.style.cursor = hover ? 'pointer' : 'default';
    if(!hover){ tip.style.display = 'none'; return; }
    var n = hover, tot = 0, bars = '';
    SP_IDS.forEach(function(id){ tot += (n.live[id]||0) + (n.mem[id]||0); });
    SP_IDS.forEach(function(id){ var v = (n.live[id]||0) + (n.mem[id]||0); if(v > 0 && tot > 0) bars += '<i style="width:' + (v/tot*100).toFixed(1) + '%;background:' + SP[id].color + '"></i>'; });
    var st = isSatOpen(n) ? '<span style="color:#26e0c8">サテライト開設済</span>' : (mode === 'on' && n.sat ? '<span style="color:#9fbbd2">' + n.sat.open + '年 開設予定</span>' : (n.univ ? 'キャンパス都市' : '拠点なし'));
    tip.innerHTML = '<b>' + esc(n.name) + '</b>　' + st + (n.sat ? '<br><span style="color:#cfe3f2">' + esc(n.sat.name) + '</span>' : '') +
      '<div class="bars">' + bars + '</div>種の数 ' + n.div + '／イノベーション ' + n.inno + ' 件';
    tip.style.display = 'block';
    var tx = Math.min(h.x, stage.clientWidth - 280);
    tip.style.left = tx + 'px'; tip.style.top = h.y + 'px';
  });
  cv.addEventListener('mouseleave', function(){ hover = null; tip.style.display = 'none'; });
  cv.addEventListener('click', function(ev){
    var h = nodeAt(ev);
    if(!h.n || h.n === selected){ selected = null; }
    else { selected = h.n; if(onSelectCb) onSelectCb(h.n.name); }
  });

  /* ---- 起動 ---- */
  resize(); reset(); syncPlay(); drawSpark();
  window.addEventListener('resize', function(){ resize(); });
  new IntersectionObserver(function(e){ inView = e[0].isIntersecting; }, {threshold:0.05}).observe(stage);
  requestAnimationFrame(loop);

  return {
    select: function(name){ selected = NB[name] || null; },
    onSelect: function(cb){ onSelectCb = cb; }
  };
})();

/* =========================================================
   3. サテライトキャンパス構想マップ
   ========================================================= */
(function sats(){
  var svg = document.getElementById('satSvg'); if(!svg) return;
  var mapBox = document.getElementById('satMap'), list = document.getElementById('satList'), detail = document.getElementById('satDetail');
  var NS = 'http://www.w3.org/2000/svg';
  var MB = {}; OKAYAMA_MAP.muni.forEach(function(m){ MB[m.name] = m; });
  var current = null, filter = 'all';
  function el(t, at){ var e = document.createElementNS(NS, t); for(var k in at) e.setAttribute(k, at[k]); return e; }

  var gM = el('g',{}), gL = el('g',{}), gP = el('g',{}), gT = el('g',{});
  svg.appendChild(gM); svg.appendChild(gL); svg.appendChild(gP); svg.appendChild(gT);
  var pinEls = {}, muniEls = {}, lblEls = {};

  OKAYAMA_MAP.muni.forEach(function(m){
    var p = el('path',{d:m.d, 'class':'muni'});
    p.addEventListener('click', function(){ select(m.name, true); });
    var ttl = el('title',{}); ttl.textContent = m.name; p.appendChild(ttl);
    gM.appendChild(p); muniEls[m.name] = p;
  });

  // ほかの拠点とのつながりやすさ（来てほしい種が重なる・距離が近い）
  function related(sat){
    var m0 = MB[sat.muni];
    return URA_SATS.filter(function(o){ return o !== sat; }).map(function(o){
      var share = o.wants.filter(function(w){ return sat.wants.indexOf(w) >= 0; }).length;
      var m1 = MB[o.muni], d = Math.hypot(m1.cx-m0.cx, m1.cy-m0.cy);
      var hub = o.muni === '吉備中央町' || sat.muni === '吉備中央町' ? 1.5 : 0;
      return {o:o, score: share*1.4 + hub + (o.star ? 0.6 : 0) - d/400, share:share};
    }).sort(function(a,b){ return b.score - a.score; }).slice(0,5);
  }

  URA_SATS.forEach(function(sat){
    var m = MB[sat.muni]; if(!m) return;
    var c = PHASE_COLOR[sat.phase], r = sat.star ? 13 : (sat.real ? 12 : 9);
    var g = el('g',{'class':'pin', tabindex:'0', role:'button', 'aria-label': sat.muni + '：' + sat.name});
    g.appendChild(el('circle',{'class':'halo', cx:m.cx, cy:m.cy, r:r+9, stroke:c}));
    if(sat.star || sat.real){ var rg = el('circle',{'class':'ring', cx:m.cx, cy:m.cy, r:r, stroke: sat.star ? '#ff6b8b' : c}); g.appendChild(rg); }
    g.appendChild(el('circle',{'class':'core', cx:m.cx, cy:m.cy, r:r, fill:c, stroke: sat.star ? '#ff6b8b' : '#040d16', 'stroke-width': sat.star ? 3.5 : 2}));
    if(sat.star) { var t = el('text',{x:m.cx, y:m.cy+5, 'text-anchor':'middle', 'font-size':'14', fill:'#03121c', 'font-weight':'900', 'pointer-events':'none'}); t.textContent = '★'; g.appendChild(t); }
    g.addEventListener('click', function(){ select(sat.muni, true); });
    g.addEventListener('keydown', function(e){ if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); select(sat.muni, true); } });
    g.addEventListener('mouseenter', function(){ hl(sat.muni, true); });
    g.addEventListener('mouseleave', function(){ hl(sat.muni, false); });
    gP.appendChild(g); pinEls[sat.muni] = g;

    var lbl = el('text',{x:m.cx, y:m.cy - r - 9, 'text-anchor':'middle', 'class':'lbl' + (sat.star || sat.real ? ' big' : '')});
    lbl.textContent = sat.star || sat.real ? sat.muni : '';
    gT.appendChild(lbl); lblEls[sat.muni] = lbl;

    // カード
    var b = document.createElement('button'); b.type = 'button'; b.className = 'sat-card' + (sat.star ? ' star' : '');
    b.dataset.muni = sat.muni;
    b.innerHTML = '<div class="m">' + esc(sat.muni) + badge(sat) + '</div><div class="n">' + esc(sat.name) + '</div><div class="t">' + esc(sat.theme) + '</div>';
    b.addEventListener('click', function(){ select(sat.muni, false); });
    b.addEventListener('mouseenter', function(){ hl(sat.muni, true); });
    b.addEventListener('mouseleave', function(){ hl(sat.muni, false); });
    list.appendChild(b);
  });
  // カードの並び：重点→先行→期
  var cards = Array.prototype.slice.call(list.children);
  cards.sort(function(a,b){
    var A = SAT_BY[a.dataset.muni], B = SAT_BY[b.dataset.muni];
    return ((B.star?1:0) - (A.star?1:0)) || (A.phase - B.phase) || (A.open - B.open);
  }).forEach(function(c){ list.appendChild(c); });

  function badge(sat){
    var t = sat.real ? '<span class="badge p0">先行・実在</span>' : '<span class="badge p' + sat.phase + '">第' + sat.phase + '期 ' + sat.open + '</span>';
    if(sat.star) t += '<span class="badge star">重点候補</span>';
    return t;
  }
  function hl(muni, on){
    if(muniEls[muni]) muniEls[muni].classList.toggle('on', on || muni === current);
    if(lblEls[muni] && !(SAT_BY[muni].star || SAT_BY[muni].real)) lblEls[muni].textContent = (on || muni === current) ? muni : '';
  }

  function wbEx(sat){
    var sp = SP[sat.wants[0]].name.split('・')[0], sp2 = SP[sat.wants[1]].name.split('・')[0], seed = sat.seeds[0];
    return '<li><b>役に立つ歓び</b> ― ' + esc(sp) + 'の学生が、「' + esc(seed) + '」の困りごとを地域の人と解く</li>' +
           '<li><b>必要とされる誇り</b> ― 「来年も来てね」と言われ、' + esc(sat.muni) + 'に“自分の居場所”ができる</li>' +
           '<li><b>いくつもの人生</b> ― ' + esc(sp2) + 'の仲間と暮らし、都会では出会えない大人に生き方を教わる</li>';
  }
  function select(muni, fromMap){
    var sat = SAT_BY[muni]; if(!sat) return;
    if(current){ pinEls[current].classList.remove('on'); hl(current, false); }
    current = muni; pinEls[muni].classList.add('on'); hl(muni, true);
    list.querySelectorAll('.sat-card').forEach(function(c){ c.classList.toggle('on', c.dataset.muni === muni); });
    // つながりの線
    gL.innerHTML = '';
    var rel = related(sat), m0 = MB[muni];
    rel.forEach(function(r){
      var m1 = MB[r.o.muni], mx = (m0.cx+m1.cx)/2, my = (m0.cy+m1.cy)/2, dx = m1.cx-m0.cx, dy = m1.cy-m0.cy;
      var d = 'M' + m0.cx + ' ' + m0.cy + ' Q' + (mx - dy*0.18) + ' ' + (my + dx*0.18) + ' ' + m1.cx + ' ' + m1.cy;
      gL.appendChild(el('path',{d:d, 'class':'link on'}));
    });
    mapBox.classList.add('has-sel');
    // 詳細
    var wants = sat.wants.map(function(id){ return '<span class="sp-chip"><i style="background:' + SP[id].color + '"></i>' + esc(SP[id].name) + '</span>'; }).join('');
    var ideas = sat.ideas.map(function(it){ return '<li>' + esc(it.t) + ' <span class="dots" style="display:inline-flex;gap:3px;vertical-align:middle">' + it.s.map(function(id){ return '<i style="width:8px;height:8px;border-radius:50%;display:inline-block;background:' + SP[id].color + '" title="' + esc(SP[id].name) + '"></i>'; }).join('') + '</span></li>'; }).join('');
    var relHtml = rel.map(function(r){ return '<button type="button" class="chip" data-go="' + esc(r.o.muni) + '" style="padding:4px 10px;font-size:.76rem">' + esc(r.o.muni) + '</button>'; }).join(' ');
    detail.innerHTML =
      '<div class="muni-n">' + esc(muni) + badge(sat) + '</div>' +
      '<h3>' + esc(sat.name) + '</h3>' +
      '<p class="place">📍 ' + esc(sat.place) + '</p>' +
      '<p class="body">' + esc(sat.body) + '</p>' +
      '<dl><dt>かたち</dt><dd>' + esc(sat.type) + '</dd><dt>テーマ</dt><dd>' + esc(sat.theme) + '</dd><dt>地域の資源</dt><dd>' + esc(sat.seeds.join('・')) + '</dd>' +
      '<dt>来てほしい種</dt><dd><div class="sp-chips">' + wants + '</div></dd></dl>' +
      '<p style="font-size:.76rem;letter-spacing:.14em;color:#6c8aa3;font-weight:700;margin:0 0 6px">ここで起こりそうなイノベーション（例）</p><ul class="ideas">' + ideas + '</ul>' +
      '<p style="font-size:.76rem;letter-spacing:.14em;color:#6c8aa3;font-weight:700;margin:0 0 6px">ここで育つWell-being（例）</p><ul class="ideas wb">' + wbEx(sat) + '</ul>' +
      '<p style="font-size:.76rem;letter-spacing:.14em;color:#6c8aa3;font-weight:700;margin:0 0 8px">つながりやすい拠点（地図の点線）</p><div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:16px">' + relHtml + '</div>' +
      '<button type="button" class="u-btn sm primary" id="goSim">シミュレーターでこの拠点を見る ↑</button>';
    detail.querySelectorAll('[data-go]').forEach(function(b){ b.addEventListener('click', function(){ select(b.dataset.go, false); }); });
    document.getElementById('goSim').addEventListener('click', function(){
      if(SIM) SIM.select(muni);
      document.getElementById('sim').scrollIntoView({behavior: REDUCE ? 'auto' : 'smooth'});
    });
    if(!fromMap && window.innerWidth <= 860){ /* スマホではカード選択時に地図は動かさない */ }
  }

  // 絞り込み
  document.querySelectorAll('#phaseChips .chip').forEach(function(ch){
    ch.addEventListener('click', function(){
      filter = ch.dataset.p;
      document.querySelectorAll('#phaseChips .chip').forEach(function(c){ c.setAttribute('aria-pressed', c === ch); });
      URA_SATS.forEach(function(sat){
        var ok = filter === 'all' || (filter === 'star' ? sat.star : (String(sat.phase) === filter || (filter === '1' && sat.phase === 0)));
        pinEls[sat.muni].classList.toggle('dim', !ok);
        var card = list.querySelector('[data-muni="' + sat.muni + '"]'); if(card) card.hidden = !ok;
      });
    });
  });

  if(SIM) SIM.onSelect(function(name){ select(name, true); });
  select('新見市', true);
})();

})();
