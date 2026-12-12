/* =========================================================
   裏OLIVE「二つの未来」― 同じ人口減少、ちがう行き先
   左：避けたい未来（人口増加期の仕組みのまま、一つずつ倒れていく）
   右：OLIVEが目指す未来（連携・統合・複合化で、機能と灯りを守る）
   ・若い世代の減り方は左右まったく同じ（社人研2023推計の傾向を簡略化）
   ・施設の配置・しきい値・出来事はすべて架空の模型
   ========================================================= */
(function(){
'use strict';
if(typeof OKAYAMA_MAP === 'undefined') return;
var root = document.getElementById('futures'); if(!root) return;
var REDUCE = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---- 類型（75歳以上のピークで分けた3類型。プロジェクトの27市町村分析より） ---- */
var TYPE = {};
['高梁市','新見市','美作市','美咲町','吉備中央町','久米南町','西粟倉村','新庄村'].forEach(function(n){ TYPE[n] = 'A'; });
['岡山市','倉敷市','総社市'].forEach(function(n){ TYPE[n] = 'C'; });
// 15〜44歳の2020→2040年の減少率（A −42.0%、B −31.5%、C −12.1%）を2026→2046年に当てた模型
var RATE = {A:0.42/20, B:0.315/20, C:0.121/20};
var SHARE = {A:0.060, B:0.268, C:0.672};
var Y0 = 2026, Y1 = 2047;

function rng(seed){ return function(){ seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function short(n){ return n.replace(/(市|町|村)$/,''); }
function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }

var MUNI = OKAYAMA_MAP.muni.map(function(m){
  return {name:m.name, x:m.cx, y:m.cy, path:new Path2D(m.d), type:TYPE[m.name] || 'B'};
});
var MB = {}; MUNI.forEach(function(m){ MB[m.name] = m; });
function yBase(m, t){ return Math.max(0.2, 1 - RATE[m.type]*(t - Y0)); }
function countyYoung(t){ return SHARE.A*(1-RATE.A*(t-Y0)) + SHARE.B*(1-RATE.B*(t-Y0)) + SHARE.C*(1-RATE.C*(t-Y0)); }
// 18歳人口の模型（県全体、2026→2047で約4分の1減）
function univDemand(t){ return 1 - 0.24*(t - Y0)/(Y1 - Y0); }

/* ---- 施設（架空の配置） ---- */
var KIND = {
  school:{name:'小中学校', color:'#9ccc65'},
  high:  {name:'高校',     color:'#ffd54f'},
  hosp:  {name:'病院・診療所', color:'#ff6b8b'},
  univ:  {name:'大学',     color:'#4fc3f7'}
};
var UNIV_TH = {'岡山市':[0.6,0.66,0.8,0.62], '倉敷市':[0.64,0.86,0.7], '総社市':[0.68], '津山市':[0.82], '新見市':[0.82], '高梁市':[0.84]};
var FAC = [];
(function build(){
  var r = rng(20261209);
  MUNI.forEach(function(m, mi){
    var list = [];
    var n = m.type === 'A' ? {school:2, high:0, hosp:1} : m.type === 'B' ? {school:3, high:1, hosp:1} : {school:4, high:2, hosp:2};
    if(m.type === 'A' && r() < 0.5) n.high = 1;
    function th(kind){
      if(m.type === 'C') return kind === 'hosp' ? 0.8 + r()*0.06 : 0.78 + r()*0.12;
      if(kind === 'school') return 0.45 + r()*0.4;
      if(kind === 'high') return 0.55 + r()*0.3;
      return 0.5 + r()*0.3;
    }
    ['school','high','hosp'].forEach(function(k){ for(var i=0;i<n[k];i++) list.push({kind:k, theta:th(k)}); });
    (UNIV_TH[m.name] || []).forEach(function(t){ list.push({kind:'univ', theta:t}); });
    var R = 10 + list.length*2.6, a0 = r()*6.28;
    list.forEach(function(f, i){
      var ang = a0 + i/list.length*6.283;
      f.muni = m; f.x = m.x + Math.cos(ang)*R; f.y = m.y + Math.sin(ang)*R*0.85; f.id = FAC.length;
      FAC.push(f);
    });
  });
})();
var TOKYO = {x:905, y:-30}, CITY = MB['岡山市'];

/* ---- シナリオの計算（同じ人口の動きから、二通りの結末をつくる） ---- */
function Scenario(good){
  this.good = good; this.reset();
}
Scenario.prototype.reset = function(){
  this.t = Y0; this.events = []; this.parts = []; this.labels = [];
  this.st = FAC.map(function(){ return {s:'open', at:0, partner:null}; });
  this.hit = {}; this.sat = {}; this.links = [];
};
Scenario.prototype.yEff = function(m){
  var y = yBase(m, this.t), hit = this.hit[m.name] || 0;
  if(this.good){ if(this.sat[m.name]) y += 0.08; return y; }
  return y * Math.max(0.55, 1 - 0.025*hit);   // 閉じるたびに、若い家族がさらに出ていく（連鎖）
};
Scenario.prototype.demand = function(f){
  if(f.kind === 'univ'){
    var loc = f.muni.type === 'A' ? 0.92 : f.muni.type === 'B' ? 0.97 : 1;
    var d = univDemand(this.t)*loc;
    return d;
  }
  return this.yEff(f.muni);
};
Scenario.prototype.event = function(f, txt, live){
  this.events.unshift({y:Math.floor(this.t + 1e-6), txt:txt, k:f ? f.kind : 'univ'});
  if(this.events.length > 40) this.events.pop();
  if(live && f && this.labels.length < 6) this.labels.push({x:f.x, y:f.y, t:0, txt:txt.split('：')[0]});
};
Scenario.prototype.nearest = function(f, pred){
  var best = null, bd = 1e9, self = this;
  FAC.forEach(function(g){
    if(g === f || g.kind !== f.kind || g.muni === f.muni) return;
    if(pred && !pred(g, self.st[g.id])) return;
    var d = Math.hypot(g.x-f.x, g.y-f.y); if(d < bd){ bd = d; best = g; }
  });
  return best;
};
Scenario.prototype.step = function(dt, live){
  this.t = Math.min(Y1, this.t + dt);
  var self = this;
  FAC.forEach(function(f){
    var s = self.st[f.id], d = self.demand(f), m = f.muni;
    if(!self.good){
      if(s.s === 'open' && d < f.theta){
        s.s = 'closed'; s.at = self.t;
        self.hit[m.name] = (self.hit[m.name]||0) + (f.kind === 'school' ? 1 : f.kind === 'univ' ? 2 : 1.5);
        var txt = f.kind === 'univ' ? (m.type === 'C' ? '県南の小さな大学が募集停止' : '県北の大学が募集停止') + '：学生が地域から消える'
                : f.kind === 'hosp' ? short(m.name) + 'の病院が撤退：担い手がそろわない'
                : f.kind === 'high' ? short(m.name) + 'の高校が閉校：通学圏が広がりすぎる'
                : short(m.name) + 'の小学校が閉校：子育て世代が転出';
        self.event(f, txt, live);
        if(live){ for(var i=0;i<6;i++) self.parts.push({x:f.x, y:f.y, tx: i < 4 ? TOKYO.x : CITY.x, ty: i < 4 ? TOKYO.y : CITY.y, p:-i*0.06, sp:0.25+Math.random()*0.15, c:'#8aa0b4'}); }
      }
      return;
    }
    // 目指す未来：倒れる前に、つなぐ・束ねる・組み直す
    if(s.s === 'open' && d < f.theta + 0.06){
      if(f.kind === 'univ'){
        s.s = 'linked';
        self.event(f, '大学どうしが連携：授業・教員・事務を共有', live);
        // 75歳以上がすでに減り始めた町（類型A）にサテライトを
        var cand = MUNI.filter(function(mm){ return mm.type !== 'C' && !self.sat[mm.name]; })
          .sort(function(a,b){ return (a.type === 'A' ? 0 : 1) - (b.type === 'A' ? 0 : 1) || Math.hypot(a.x-f.x,a.y-f.y) - Math.hypot(b.x-f.x,b.y-f.y); })[0];
        if(cand){ self.sat[cand.name] = self.t; self.links.push({a:f, b:{x:cand.x, y:cand.y, muni:cand}, k:'sat'});
          self.event({x:cand.x, y:cand.y, kind:'univ'}, short(cand.name) + 'にサテライト：学生が住みに来る', live); }
      } else if(f.kind === 'hosp'){
        var big = FAC.filter(function(g){ return g.kind === 'hosp' && g.muni.type === 'C'; })
          .sort(function(a,b){ return Math.hypot(a.x-f.x,a.y-f.y) - Math.hypot(b.x-f.x,b.y-f.y); })[0];
        s.s = 'linked'; s.partner = big;
        if(big && big !== f) self.links.push({a:f, b:big, k:'remote'});
        self.event(f, short(m.name) + 'の診療所：基幹病院と遠隔でつながる', live);
      } else {
        var g = self.nearest(f, function(gg, gs){ return gs.s !== 'hub' && Math.hypot(gg.x-f.x, gg.y-f.y) < 170; });
        s.s = 'linked'; s.partner = g;
        if(g){ self.links.push({a:f, b:g, k:'merge'}); if(self.st[g.id].s === 'open') self.st[g.id].s = 'linked'; }
        self.event(f, short(m.name) + 'の' + (f.kind === 'high' ? '高校' : '学校') + '：' + (g ? '隣の' + short(g.muni.name) + 'と統合・連携' : 'オンラインで他校と合同授業'), live);
      }
    } else if(s.s === 'linked' && f.kind !== 'univ' && d < f.theta - 0.14){
      s.s = 'hub'; s.at = self.t;
      self.event(f, short(m.name) + '：' + (f.kind === 'hosp' ? '診療所を、学校・サテライト・居場所と同じ建物に' : '廃校にせず、診療所＋サテライト＋子どもの居場所の複合拠点へ'), live);
    }
  });
  // 動き（左：出ていく人／右：めぐる人）
  if(live){
    if(this.good && this.links.length && Math.random() < 0.9){
      for(var k=0;k<2;k++){ var L = this.links[Math.floor(Math.random()*this.links.length)], fw = Math.random() < 0.5;
        var A = fw ? L.a : L.b, B = fw ? L.b : L.a;
        this.parts.push({x:A.x, y:A.y, tx:B.x, ty:B.y, p:0, sp:0.5+Math.random()*0.4, c: L.k === 'sat' ? '#26e0c8' : L.k === 'remote' ? '#ff8fb1' : '#e6c25a'}); }
    }
    if(!this.good && Math.random() < 0.25){
      var lost = MUNI.filter(function(mm){ return (self.hit[mm.name]||0) > 0; });
      if(lost.length){ var mm = lost[Math.floor(Math.random()*lost.length)]; this.parts.push({x:mm.x, y:mm.y, tx:TOKYO.x, ty:TOKYO.y, p:0, sp:0.3, c:'#6c8296'}); }
    }
  }
  for(var i=this.parts.length-1;i>=0;i--){ var p = this.parts[i]; p.p += dt*p.sp*3.2; if(p.p >= 1) this.parts.splice(i,1); }
  for(i=this.labels.length-1;i>=0;i--){ this.labels[i].t += dt*0.55; if(this.labels[i].t >= 1) this.labels.splice(i,1); }
};
Scenario.prototype.stats = function(){
  var self = this, c = {closedSchool:0, closedHosp:0, closedUniv:0, linked:0, hub:0, dark:0, lit:0};
  FAC.forEach(function(f){ var s = self.st[f.id].s;
    if(s === 'closed'){ if(f.kind === 'univ') c.closedUniv++; else if(f.kind === 'hosp') c.closedHosp++; else c.closedSchool++; }
    if(s === 'linked') c.linked++; if(s === 'hub') c.hub++; });
  MUNI.forEach(function(m){ if(self.alive(m) === 0) c.dark++; });
  c.sat = Object.keys(this.sat).length;
  return c;
};
Scenario.prototype.alive = function(m){
  var self = this, tot = 0, ok = 0;
  FAC.forEach(function(f){ if(f.muni !== m) return; tot++; if(self.st[f.id].s !== 'closed') ok++; });
  return tot ? ok/tot : 1;
};

var bad = new Scenario(false), good = new Scenario(true);

/* ---- 描画 ---- */
function Panel(cv, sc){
  this.cv = cv; this.ctx = cv.getContext('2d'); this.sc = sc; this.resize();
}
Panel.prototype.resize = function(){
  var dpr = this.dpr = Math.min(window.devicePixelRatio || 1, 2);
  var W = this.W = this.cv.clientWidth, H = this.H = this.cv.clientHeight;
  this.cv.width = W*dpr; this.cv.height = H*dpr;
  this.s = Math.min(W/OKAYAMA_MAP.w, H/OKAYAMA_MAP.h)*0.94;
  this.ox = (W - OKAYAMA_MAP.w*this.s)/2; this.oy = (H - OKAYAMA_MAP.h*this.s)/2 + H*0.03;
};
Panel.prototype.P = function(x,y){ return [this.ox + x*this.s, this.oy + y*this.s]; };
function icon(ctx, kind, x, y, r, col, state){
  ctx.save(); ctx.translate(x,y);
  var dead = state === 'closed';
  ctx.globalAlpha = dead ? 0.55 : 1;
  ctx.fillStyle = dead ? '#3a4652' : col; ctx.strokeStyle = 'rgba(4,13,22,.9)'; ctx.lineWidth = 1.2;
  if(state === 'hub'){
    ctx.beginPath(); for(var i=0;i<6;i++){ var a = i*1.047 + 0.52; ctx.lineTo(Math.cos(a)*r*1.35, Math.sin(a)*r*1.35); } ctx.closePath();
    ctx.fillStyle = '#e6c25a'; ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#03121c'; ctx.font = '900 ' + (r*1.3) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('＋', 0, 0.5);
  } else if(kind === 'hosp'){
    ctx.beginPath(); ctx.arc(0,0,r,0,7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = dead ? '#222b33' : '#fff'; ctx.fillRect(-r*0.18,-r*0.6,r*0.36,r*1.2); ctx.fillRect(-r*0.6,-r*0.18,r*1.2,r*0.36);
  } else if(kind === 'univ'){
    ctx.beginPath(); ctx.moveTo(-r*1.1,-r*0.2); ctx.lineTo(0,-r*1.05); ctx.lineTo(r*1.1,-r*0.2); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillRect(-r*0.85,-r*0.1,r*1.7,r*0.95); ctx.strokeRect(-r*0.85,-r*0.1,r*1.7,r*0.95);
  } else {
    ctx.beginPath(); ctx.moveTo(-r*0.9,r*0.8); ctx.lineTo(-r*0.9,-r*0.1); ctx.lineTo(0,-r*0.95); ctx.lineTo(r*0.9,-r*0.1); ctx.lineTo(r*0.9,r*0.8); ctx.closePath(); ctx.fill(); ctx.stroke();
    if(kind === 'high'){ ctx.fillStyle = dead ? '#222b33' : '#03121c'; ctx.fillRect(-r*0.5,r*0.05,r,r*0.22); }
  }
  ctx.globalAlpha = 1;
  if(dead){ ctx.strokeStyle = 'rgba(255,107,139,.75)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-r*0.8,-r*0.8); ctx.lineTo(r*0.8,r*0.8); ctx.moveTo(r*0.8,-r*0.8); ctx.lineTo(-r*0.8,r*0.8); ctx.stroke(); }
  if(state === 'linked'){ ctx.strokeStyle = 'rgba(38,224,200,.9)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(0,0,r*1.55,0,7); ctx.stroke(); }
  ctx.restore();
}
Panel.prototype.draw = function(){
  var ctx = this.ctx, sc = this.sc, self = this, dpr = this.dpr, s = this.s;
  ctx.setTransform(1,0,0,1,0,0); ctx.clearRect(0,0,this.cv.width,this.cv.height);
  // 市町村：灯りの強さ
  ctx.setTransform(s*dpr,0,0,s*dpr,this.ox*dpr,this.oy*dpr);
  MUNI.forEach(function(m){
    var al = sc.alive(m), y = sc.yEff(m), lit = Math.max(0, Math.min(1, al*(0.35 + 0.65*y)));
    if(sc.good){ ctx.fillStyle = 'rgba(' + Math.round(12+16*lit) + ',' + Math.round(36+52*lit) + ',' + Math.round(56+46*lit) + ',1)'; }
    else { ctx.fillStyle = al === 0 ? '#05090d' : 'rgba(' + Math.round(10+26*lit) + ',' + Math.round(24+52*lit) + ',' + Math.round(38+60*lit) + ',1)'; }
    ctx.fill(m.path);
    ctx.lineWidth = 1.1/s*0.8; ctx.strokeStyle = (!sc.good && al === 0) ? 'rgba(255,107,139,.35)' : 'rgba(110,170,215,.35)';
    if(!sc.good && al === 0){ ctx.setLineDash([3/s,3/s]); }
    ctx.stroke(m.path); ctx.setLineDash([]);
  });
  ctx.setTransform(dpr,0,0,dpr,0,0);
  // 若い世代の灯り（人の点）
  var r = rng(7);
  MUNI.forEach(function(m){
    var n = m.type === 'C' ? 16 : m.type === 'B' ? 8 : 5, y = sc.yEff(m), show = Math.round(n*y*sc.alive(m)*(sc.good ? 1 : 1));
    if(!sc.good && sc.alive(m) === 0) show = 0;
    for(var i=0;i<n;i++){
      var a = r()*6.28, d = 8 + r()*26, px = m.x + Math.cos(a)*d, py = m.y + Math.sin(a)*d*0.8;
      if(i >= show) continue;
      var p = self.P(px,py), tw = 0.55 + 0.45*Math.sin(performance.now()/600 + i*1.7 + m.x);
      ctx.fillStyle = sc.good ? 'rgba(255,214,150,' + (0.35+0.4*tw) + ')' : 'rgba(220,230,240,' + (0.25+0.35*tw) + ')';
      ctx.beginPath(); ctx.arc(p[0],p[1],1.4,0,7); ctx.fill();
    }
  });
  // つながりの線（右）
  if(sc.good){
    ctx.lineCap = 'round';
    sc.links.forEach(function(L){
      var A = self.P(L.a.x,L.a.y), B = self.P(L.b.x,L.b.y);
      ctx.strokeStyle = L.k === 'sat' ? 'rgba(38,224,200,.55)' : L.k === 'remote' ? 'rgba(255,143,177,.45)' : 'rgba(230,194,90,.55)';
      ctx.lineWidth = L.k === 'merge' ? 1.8 : 1.3; if(L.k !== 'merge') ctx.setLineDash([4,4]);
      ctx.beginPath(); ctx.moveTo(A[0],A[1]); ctx.lineTo(B[0],B[1]); ctx.stroke(); ctx.setLineDash([]);
    });
    // 大学どうしの網
    var lu = FAC.filter(function(f){ return f.kind === 'univ' && sc.st[f.id].s === 'linked'; });
    ctx.strokeStyle = 'rgba(79,195,247,.28)'; ctx.lineWidth = 1;
    for(var i=0;i<lu.length;i++) for(var j=i+1;j<lu.length;j++){ if(lu[i].muni === lu[j].muni) continue;
      var A2 = self.P(lu[i].x,lu[i].y), B2 = self.P(lu[j].x,lu[j].y); ctx.beginPath(); ctx.moveTo(A2[0],A2[1]); ctx.lineTo(B2[0],B2[1]); ctx.stroke(); }
    // サテライト
    Object.keys(sc.sat).forEach(function(n){ var m = MB[n], p = self.P(m.x,m.y), k = 0.5 + 0.5*Math.sin(performance.now()/500);
      ctx.strokeStyle = 'rgba(38,224,200,' + (0.4+0.4*k) + ')'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(p[0],p[1], 13 + k*4, 0, 7); ctx.stroke(); });
  }
  // 施設
  var ir = Math.max(3.4, Math.min(6, 6*s/0.7));
  FAC.forEach(function(f){ var p = self.P(f.x,f.y); icon(ctx, f.kind, p[0], p[1], ir, KIND[f.kind].color, sc.st[f.id].s); });
  // 人の流れ
  ctx.globalCompositeOperation = 'lighter';
  sc.parts.forEach(function(q){ if(q.p < 0) return;
    var x = q.x + (q.tx-q.x)*q.p, y = q.y + (q.ty-q.y)*q.p, p = self.P(x,y), al = Math.sin(Math.PI*q.p);
    ctx.fillStyle = q.c; ctx.globalAlpha = al; ctx.beginPath(); ctx.arc(p[0],p[1],1.9,0,7); ctx.fill(); ctx.globalAlpha = 1; });
  ctx.globalCompositeOperation = 'source-over';
  // 東京への出口
  if(!sc.good){ var tp = this.P(855, 26); ctx.font = '700 11px "Zen Kaku Gothic New",sans-serif'; ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(160,180,200,.8)'; ctx.fillText('県外・東京へ →', Math.min(tp[0], this.W-8), Math.max(14, tp[1])); }
  // 出来事のラベル
  ctx.font = '700 ' + Math.max(10, Math.min(12, 12*s/0.7)) + 'px "Zen Kaku Gothic New",sans-serif'; ctx.textAlign = 'center';
  sc.labels.forEach(function(L){ var p = self.P(L.x,L.y), al = L.t < 0.15 ? L.t/0.15 : 1 - L.t, yy = p[1] - 14 - L.t*22;
    var tx = Math.max(60, Math.min(self.W-60, p[0]));
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(4,13,22,' + al + ')'; ctx.strokeText(L.txt, tx, yy);
    ctx.fillStyle = sc.good ? 'rgba(230,194,90,' + al + ')' : 'rgba(255,170,190,' + al + ')'; ctx.fillText(L.txt, tx, yy); });
};

/* ---- 画面とつなぐ ---- */
var pBad = new Panel(document.getElementById('cvBad'), bad), pGood = new Panel(document.getElementById('cvGood'), good);
var elYear = document.getElementById('fYear'), elYoung = document.getElementById('fYoung'), slider = document.getElementById('fSlider');
var btn = document.getElementById('fPlay'), btnSp = document.getElementById('fSpeed');
var logB = document.getElementById('logBad'), logG = document.getElementById('logGood');
var playing = !REDUCE, speed = 1, inView = false, SEC_PER_YEAR = 1.7, lastLogKey = '';

function setNum(id, v){ var e = document.getElementById(id); if(e) e.textContent = v; }
function ui(){
  var t = bad.t;
  elYear.textContent = Math.floor(t + 1e-6);
  var cy = countyYoung(t);
  elYoung.textContent = '−' + Math.round((1-cy)*100) + '%';
  slider.value = t.toFixed(2);
  var a = bad.stats(), b = good.stats();
  setNum('bSchool', a.closedSchool); setNum('bHosp', a.closedHosp); setNum('bUniv', a.closedUniv); setNum('bDark', a.dark);
  setNum('gLinked', b.linked); setNum('gHub', b.hub); setNum('gSat', b.sat); setNum('gDark', b.dark);
  var key = bad.events.length + '|' + good.events.length;
  if(key !== lastLogKey){ lastLogKey = key;
    logB.innerHTML = bad.events.slice(0,4).map(function(e){ return '<li><span class="y">' + e.y + '</span>' + esc(e.txt) + '</li>'; }).join('') || '<li class="muted">まだ何も起きていません。</li>';
    logG.innerHTML = good.events.slice(0,4).map(function(e){ return '<li><span class="y">' + e.y + '</span>' + esc(e.txt) + '</li>'; }).join('') || '<li class="muted">まだ何も起きていません。</li>';
  }
  btn.textContent = playing ? '⏸ 一時停止' : (t >= Y1 ? '↺ もう一度' : '▶ 再生');
  root.classList.toggle('ended', t >= Y1);
}
function jumpTo(t){
  bad.reset(); good.reset();
  var dt = 0.05;
  while(bad.t < t - 1e-9){ var d = Math.min(dt, t - bad.t); bad.step(d, false); good.step(d, false); }
  ui();
}
btn.addEventListener('click', function(){
  if(bad.t >= Y1){ jumpTo(Y0); playing = true; } else playing = !playing; ui();
});
var SPEEDS = [1,2,0.5], si = 0;
btnSp.addEventListener('click', function(){ si = (si+1)%SPEEDS.length; speed = SPEEDS[si]; btnSp.textContent = '速さ ×' + speed; });
slider.addEventListener('input', function(){ playing = false; jumpTo(parseFloat(slider.value)); });
document.querySelectorAll('[data-fjump]').forEach(function(b){ b.addEventListener('click', function(){ playing = false; jumpTo(parseFloat(b.dataset.fjump)); }); });
window.addEventListener('resize', function(){ pBad.resize(); pGood.resize(); });
new IntersectionObserver(function(e){ inView = e[0].isIntersecting; }, {threshold:0.05}).observe(root);

var last = 0;
function loop(ts){
  requestAnimationFrame(loop);
  var dt = Math.min(0.05, (ts - last)/1000 || 0); last = ts;
  if(!inView) return;
  if(playing && bad.t < Y1){
    var dy = dt*speed/SEC_PER_YEAR;
    bad.step(dy, true); good.step(dy, true);
    if(bad.t >= Y1) playing = false;
    ui();
  } else {
    // 止まっていても粒とラベルは流す
    bad.step(0, false); good.step(0, false);
  }
  pBad.draw(); pGood.draw();
}
jumpTo(Y0);
requestAnimationFrame(loop);
})();
