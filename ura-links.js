/* 裏OLIVE：OLIVEとつながる活動の動くネットワーク（ura-links-data.js を読みます） */
(function links(){
  if(typeof URA_LINKS === 'undefined') return;
  var svg = document.getElementById('lkSvg'); if(!svg) return;
  var NS = 'http://www.w3.org/2000/svg';
  var REDUCE = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var W = 1000, H = 720, CX = W/2, CY = H/2 + 6;
  var detail = document.getElementById('lkDetail'), listBox = document.getElementById('lkList'), cap = document.getElementById('lkCap');
  function el(t, at){ var e = document.createElementNS(NS, t); for(var k in at) e.setAttribute(k, at[k]); return e; }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }

  var TH = {}; URA_THEMES.forEach(function(t, i){ TH[t.id] = t; t.i = i; });
  var P = {}; URA_LINKS.forEach(function(p){ P[p.id] = p; });

  /* ---- ノード ---- */
  var nodes = [], hubs = {}, center;
  center = {id:'olive', type:'center', x:CX, y:CY, vx:0, vy:0, r:34, fixed:true};
  nodes.push(center);
  URA_THEMES.forEach(function(t, i){
    var a = -Math.PI/2 + i * 2*Math.PI/URA_THEMES.length;
    var n = {id:'t_'+t.id, type:'theme', t:t, a:a, x:CX + Math.cos(a)*250, y:CY + Math.sin(a)*250, vx:0, vy:0, r:22};
    hubs[t.id] = n; nodes.push(n);
  });
  URA_LINKS.forEach(function(p, i){
    var h = hubs[p.themes[0]];
    var n = {id:p.id, type:'proj', p:p, x:h.x + (Math.random()-.5)*60, y:h.y + (Math.random()-.5)*60, vx:0, vy:0,
             r: p.kind === 'out' ? 9 : 8, color: TH[p.themes[0]].color, phase: Math.random()*6.28};
    p.node = n; nodes.push(n);
  });

  /* ---- 線 ---- */
  var edges = [];
  URA_THEMES.forEach(function(t){ edges.push({a:center, b:hubs[t.id], kind:'core'}); });
  URA_LINKS.forEach(function(p){
    p.themes.forEach(function(tid, k){ edges.push({a:hubs[tid], b:p.node, kind:'theme', main:k === 0, color:TH[tid].color}); });
  });
  var seen = {};
  URA_LINKS.forEach(function(p){
    p.rel.forEach(function(r){
      var key = [p.id, r].sort().join('|'); if(seen[key] || !P[r]) return; seen[key] = 1;
      edges.push({a:p.node, b:P[r].node, kind:'rel'});
    });
  });
  // 同じ相手先どうし
  var byPartner = {};
  URA_LINKS.forEach(function(p){ if(p.kind !== 'out') return; var k = p.partner.replace(/（.*?）/g,'').split(/[／・]/)[0].trim(); (byPartner[k] = byPartner[k] || []).push(p); });
  Object.keys(byPartner).forEach(function(k){
    var arr = byPartner[k]; for(var i = 1; i < arr.length; i++){ var key = [arr[0].id, arr[i].id].sort().join('|'); if(!seen[key]){ seen[key] = 1; edges.push({a:arr[0].node, b:arr[i].node, kind:'rel', partner:true}); } }
  });

  URA_LINKS.forEach(function(p){ p.deg = 0; });
  edges.forEach(function(e){ if(e.kind === 'rel'){ e.a.p.deg++; e.b.p.deg++; } });

  /* ---- 描画要素 ---- */
  var gE = el('g',{'class':'lk-edges'}), gF = el('g',{'class':'lk-flow'}), gN = el('g',{'class':'lk-nodes'}), gT = el('g',{'class':'lk-labels'});
  svg.appendChild(gE); svg.appendChild(gF); svg.appendChild(gN); svg.appendChild(gT);
  edges.forEach(function(e){
    e.el = el('line',{'class':'lk-e ' + e.kind + (e.partner ? ' partner' : '')});
    if(e.kind === 'theme') e.el.style.stroke = e.color;
    gE.appendChild(e.el);
  });
  // 中心
  var cg = el('g',{'class':'lk-center'});
  cg.appendChild(el('circle',{r:58, 'class':'aura'}));
  cg.appendChild(el('circle',{r:34, 'class':'core'}));
  var ct = el('text',{y:6, 'text-anchor':'middle', 'class':'ct'}); ct.textContent = 'OLIVE'; cg.appendChild(ct);
  gN.appendChild(cg); center.g = cg;
  // テーマ
  URA_THEMES.forEach(function(t){
    var n = hubs[t.id], g = el('g',{'class':'lk-hub', tabindex:'0', role:'button', 'aria-label':'テーマ：' + t.name});
    g.appendChild(el('circle',{r:30, 'class':'halo', fill:t.color}));
    g.appendChild(el('circle',{r:22, 'class':'core', fill:'#061522', stroke:t.color}));
    var c = el('text',{y:5, 'text-anchor':'middle', 'class':'cnt', fill:t.color}); g.appendChild(c); n.cnt = c;
    var lb = el('text',{y:-32, 'text-anchor':'middle', 'class':'hl'}); lb.textContent = t.name; g.appendChild(lb); n.lbl = lb;
    g.addEventListener('click', function(){ pickTheme(t.id); });
    g.addEventListener('keydown', function(e){ if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); pickTheme(t.id); } });
    gN.appendChild(g); n.g = g;
  });
  // プロジェクト
  URA_LINKS.forEach(function(p){
    var n = p.node, g = el('g',{'class':'lk-node ' + p.kind, tabindex:'0', role:'button', 'aria-label':p.name + '（' + p.partner + '）'});
    if(p.kind === 'out'){
      // 複数テーマは扇形で
      var k = p.themes.length;
      if(k === 1) g.appendChild(el('circle',{r:n.r, fill:n.color, 'class':'core'}));
      else p.themes.forEach(function(tid, i){
        var a0 = -Math.PI/2 + i*2*Math.PI/k, a1 = a0 + 2*Math.PI/k, r = n.r;
        g.appendChild(el('path',{d:'M0 0 L' + (Math.cos(a0)*r).toFixed(2) + ' ' + (Math.sin(a0)*r).toFixed(2) + ' A' + r + ' ' + r + ' 0 0 1 ' + (Math.cos(a1)*r).toFixed(2) + ' ' + (Math.sin(a1)*r).toFixed(2) + ' Z', fill:TH[tid].color, 'class':'core'}));
      });
      g.appendChild(el('circle',{r:n.r, 'class':'rim'}));
    } else {
      g.appendChild(el('circle',{r:n.r, fill:'#061522', stroke:n.color, 'stroke-width':2.6, 'class':'core'}));
    }
    g.appendChild(el('circle',{r:n.r + 7, 'class':'sel'}));
    g.addEventListener('click', function(){ select(p.id); });
    g.addEventListener('keydown', function(e){ if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); select(p.id); } });
    g.addEventListener('mouseenter', function(){ hover(p.id); });
    g.addEventListener('mouseleave', function(){ hover(null); });
    gN.appendChild(g); n.g = g;
    var lb = el('text',{'class':'nl' + (p.deg >= 3 ? ' key' : ''), 'text-anchor':'middle'}); lb.textContent = short(p.name); gT.appendChild(lb); n.lbl = lb;
  });
  function short(s){ s = s.replace(/（.*?）/g,''); return s.length > 14 ? s.slice(0,13) + '…' : s; }

  /* ---- 状態 ---- */
  var view = 'theme', target = 'all', current = null, hov = null, themePick = null;
  function visible(p){ return target === 'all' || p.targets.indexOf(target) >= 0; }

  /* ---- 力学 ---- */
  function goal(n){
    if(n.type === 'theme'){
      var R = view === 'theme' ? 255 : 330;
      return {x: CX + Math.cos(n.a)*R*1.18, y: CY + Math.sin(n.a)*R*0.86};
    }
    if(n.type === 'proj'){
      var p = n.p;
      if(view === 'theme'){
        // 主テーマに強く、副テーマに弱く
        var x = 0, y = 0, w = 0;
        p.themes.forEach(function(tid, i){ var h = hubs[tid], ww = i === 0 ? 3 : 1; x += h.x*ww; y += h.y*ww; w += ww; });
        x /= w; y /= w;
        // 中心から少し外へ
        var dx = x - CX, dy = y - CY, d = Math.hypot(dx, dy) || 1;
        return {x: x + dx/d*58, y: y + dy/d*44};
      }
      return null;
    }
    return null;
  }
  var alpha = 1;
  function tick(){
    var N = nodes.length;
    for(var i = 0; i < N; i++){
      var a = nodes[i]; if(a.fixed) continue;
      // 目標へ
      var g = goal(a);
      var kG = a.type === 'theme' ? 0.06 : (view === 'theme' ? 0.035 : 0);
      if(g){ a.vx += (g.x - a.x)*kG; a.vy += (g.y - a.y)*kG; }
      // 反発
      for(var j = 0; j < N; j++){
        if(i === j) continue; var b = nodes[j];
        var dx = a.x - b.x, dy = a.y - b.y, d2 = dx*dx + dy*dy + 0.01, d = Math.sqrt(d2);
        var minD = a.r + b.r + (view === 'theme' ? 16 : 26);
        if(a.type === 'proj' && b.type === 'proj'){
          if(d < (view === 'theme' ? 160 : 230)){ var f = (view === 'theme' ? 90 : 700) / d2; a.vx += dx*f; a.vy += dy*f; }
        } else if(d < minD + 40){ var f2 = 140 / d2; a.vx += dx*f2; a.vy += dy*f2; }
        if(d < minD){ var push = (minD - d)/d*0.25; a.vx += dx*push; a.vy += dy*push; }
      }
    }
    // ばね
    edges.forEach(function(e){
      var a = e.a, b = e.b, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, L, k;
      if(view === 'theme'){ if(e.kind !== 'rel') return; L = 120; k = 0.0025; }
      else { if(e.kind === 'rel'){ L = e.partner ? 70 : 95; k = 0.02; } else if(e.kind === 'theme' && e.main){ L = 220; k = 0.0012; } else return; }
      var f = (d - L)*k, fx = dx/d*f, fy = dy/d*f;
      if(!a.fixed){ a.vx += fx; a.vy += fy; } if(!b.fixed){ b.vx -= fx; b.vy -= fy; }
    });
    // 中心へ（プロジェクト別のとき）と枠内
    nodes.forEach(function(n){
      if(n.fixed) return;
      if(view === 'proj' && n.type === 'proj'){ n.vx += (CX - n.x)*0.0022; n.vy += (CY - n.y)*0.003; }
      n.vx *= 0.82; n.vy *= 0.82;
      var lim = 14; n.vx = Math.max(-lim, Math.min(lim, n.vx)); n.vy = Math.max(-lim, Math.min(lim, n.vy));
      n.x += n.vx*alpha; n.y += n.vy*alpha;
      n.x = Math.max(28, Math.min(W - 28, n.x)); n.y = Math.max(40, Math.min(H - 22, n.y));
    });
  }

  /* ---- 光の粒 ---- */
  var flows = [];
  function spawn(){
    var pool = edges.filter(function(e){
      if(view === 'theme') return e.kind !== 'rel' && (e.kind === 'core' || visible(e.b.p));
      return e.kind === 'rel' && visible(e.a.p) && visible(e.b.p);
    });
    if(current){ var sel = pool.filter(function(e){ return e.a.id === current || e.b.id === current; }); if(sel.length) pool = sel.concat(sel, pool); }
    if(!pool.length) return;
    var e = pool[Math.floor(Math.random()*pool.length)];
    var c = e.kind === 'theme' ? e.color : (e.kind === 'core' ? '#ffffff' : '#bff7ee');
    var dot = el('circle',{r: e.kind === 'core' ? 3 : 2.4, fill:c, 'class':'dot'});
    gF.appendChild(dot);
    flows.push({e:e, t:0, sp: 0.006 + Math.random()*0.008, rev: e.kind === 'rel' && Math.random() < .5, el:dot});
  }

  /* ---- 1フレーム ---- */
  var T = 0, last = 0;
  function frame(ts){
    T = ts || 0;
    if(alpha > 0.04 || !REDUCE) tick();
    if(!REDUCE){ alpha = Math.max(0.35, alpha*0.995); } else alpha *= 0.97;
    // ゆらぎ
    nodes.forEach(function(n){ if(n.type === 'proj' && !REDUCE){ n.vx += Math.cos(T/1400 + n.phase)*0.05; n.vy += Math.sin(T/1700 + n.phase)*0.05; } });
    render();
    if(!REDUCE){
      if(T - last > (current ? 90 : 140)){ spawn(); last = T; }
      for(var i = flows.length - 1; i >= 0; i--){
        var f = flows[i]; f.t += f.sp;
        var a = f.rev ? f.e.b : f.e.a, b = f.rev ? f.e.a : f.e.b;
        if(f.t >= 1){ gF.removeChild(f.el); flows.splice(i,1); continue; }
        f.el.setAttribute('cx', (a.x + (b.x - a.x)*f.t).toFixed(1));
        f.el.setAttribute('cy', (a.y + (b.y - a.y)*f.t).toFixed(1));
        f.el.setAttribute('opacity', (Math.sin(f.t*Math.PI)).toFixed(2));
      }
    }
    if(running) requestAnimationFrame(frame);
  }
  function render(){
    edges.forEach(function(e){
      e.el.setAttribute('x1', e.a.x.toFixed(1)); e.el.setAttribute('y1', e.a.y.toFixed(1));
      e.el.setAttribute('x2', e.b.x.toFixed(1)); e.el.setAttribute('y2', e.b.y.toFixed(1));
    });
    nodes.forEach(function(n){
      if(n.type === 'center') n.g.setAttribute('transform', 'translate(' + n.x + ' ' + n.y + ')');
      else n.g.setAttribute('transform', 'translate(' + n.x.toFixed(1) + ' ' + n.y.toFixed(1) + ')');
      if(n.type === 'proj'){ n.lbl.setAttribute('x', n.x.toFixed(1)); n.lbl.setAttribute('y', (n.y + n.r + 13).toFixed(1)); }
    });
  }

  /* ---- 強調 ---- */
  function neighbors(id){
    var s = {}; s[id] = 1;
    edges.forEach(function(e){ if(e.a.id === id) s[e.b.id] = 1; if(e.b.id === id) s[e.a.id] = 1; });
    return s;
  }
  function paint(){
    var focus = hov || current, nb = focus ? neighbors(focus) : null;
    var tset = null;
    if(themePick){ tset = {}; tset['t_' + themePick] = 1; URA_LINKS.forEach(function(p){ if(p.themes.indexOf(themePick) >= 0) tset[p.id] = 1; }); }
    var cnt = {}; URA_THEMES.forEach(function(t){ cnt[t.id] = 0; });
    URA_LINKS.forEach(function(p){
      var v = visible(p); if(v) p.themes.forEach(function(t){ cnt[t]++; });
      var on = v && (!nb || nb[p.id]) && (!tset || tset[p.id]);
      p.node.g.classList.toggle('dim', !on);
      p.node.g.classList.toggle('on', p.id === current);
      p.node.lbl.classList.toggle('dim', !on);
      p.node.lbl.classList.toggle('show', !!(nb && nb[p.id]) || p.id === current || (!!tset && on));
    });
    URA_THEMES.forEach(function(t){
      var h = hubs[t.id]; h.cnt.textContent = cnt[t.id];
      h.g.classList.toggle('dim', !!((nb && !nb[h.id]) || (tset && !tset[h.id])));
      h.g.classList.toggle('on', themePick === t.id);
    });
    edges.forEach(function(e){
      var vis = (e.a.type !== 'proj' || visible(e.a.p)) && (e.b.type !== 'proj' || visible(e.b.p));
      var hot = nb && nb[e.a.id] && nb[e.b.id] && (e.a.id === focus || e.b.id === focus);
      var inT = tset && tset[e.a.id] && tset[e.b.id];
      e.el.classList.toggle('hide', !vis || (view === 'theme' && e.kind === 'rel' && !hot) || (view === 'proj' && e.kind === 'theme' && !hot && !inT));
      e.el.classList.toggle('hot', !!hot || !!inT);
      e.el.classList.toggle('dim', !!((nb && !hot) || (tset && !inT)));
    });
    svg.classList.toggle('focus', !!(nb || tset));
  }
  function hover(id){ hov = id; paint(); }

  /* ---- 詳細 ---- */
  function miniMap(p){
    if(typeof OKAYAMA_MAP === 'undefined') return '';
    var on = {}; p.munis.forEach(function(m){ on[m] = 1; });
    var paths = OKAYAMA_MAP.muni.map(function(m){ return '<path d="' + m.d + '" class="' + (on[m.name] ? 'on' : '') + '"><title>' + esc(m.name) + '</title></path>'; }).join('');
    return '<div class="lk-mini"><svg viewBox="0 0 900 1005" aria-hidden="true">' + paths + '</svg><div class="cap">' + (p.munis.length ? esc(p.munis.join('・')) : '県全域・場所は調整中') + '</div></div>';
  }
  function select(id){
    current = id; themePick = null;
    var p = P[id];
    var themes = p.themes.map(function(t){ return '<button type="button" class="lk-th" data-t="' + t + '" style="--c:' + TH[t].color + '">' + esc(TH[t].name) + '</button>'; }).join('');
    var rels = p.rel.filter(function(r){ return P[r]; }).map(function(r){ return '<button type="button" class="lk-rel" data-go="' + r + '"><i class="' + P[r].kind + '" style="--c:' + TH[P[r].themes[0]].color + '"></i>' + esc(P[r].name) + '</button>'; }).join('');
    var same = URA_LINKS.filter(function(o){ return o !== p && o.kind === 'out' && p.kind === 'out' && o.partner.split(/[（／・]/)[0] === p.partner.split(/[（／・]/)[0]; });
    rels += same.map(function(o){ return '<button type="button" class="lk-rel" data-go="' + o.id + '"><i class="out" style="--c:' + TH[o.themes[0]].color + '"></i>' + esc(o.name) + ' <small>同じ相手先</small></button>'; }).join('');
    detail.innerHTML =
      '<div class="lk-kind ' + p.kind + '">' + (p.kind === 'out' ? '令和8年度 委託・請負' : '学内・既存の取組／連携先') + '</div>' +
      '<h3>' + esc(p.name) + '</h3>' +
      '<p class="who">' + esc(p.partner) + '</p>' +
      '<div class="lk-ths">' + themes + '</div>' +
      '<div class="lk-body">' + miniMap(p) + '<div>' +
        '<p class="what">' + esc(p.what) + '</p>' +
        (p.leave ? '<dl><dt>残すもの</dt><dd>' + esc(p.leave) + '</dd></dl>' : '') +
        '<dl><dt>だれが関わる</dt><dd>' + p.targets.map(esc).join('・') + '</dd></dl>' +
      '</div></div>' +
      (rels ? '<p class="sub">つながっている活動（光の粒が流れる線）</p><div class="lk-rels">' + rels + '</div>' : '');
    detail.querySelectorAll('[data-go]').forEach(function(b){ b.addEventListener('click', function(){ select(b.dataset.go); }); });
    detail.querySelectorAll('[data-t]').forEach(function(b){ b.addEventListener('click', function(){ pickTheme(b.dataset.t); }); });
    listBox.querySelectorAll('.lk-card').forEach(function(c){ c.classList.toggle('on', c.dataset.id === id); });
    alpha = 1; paint();
  }
  function pickTheme(tid){
    themePick = themePick === tid ? null : tid; current = null;
    var t = TH[tid];
    if(themePick){
      var ps = URA_LINKS.filter(function(p){ return p.themes.indexOf(tid) >= 0 && visible(p); });
      detail.innerHTML = '<div class="lk-kind theme" style="--c:' + t.color + '">テーマ ・ ' + esc(t.pillar) + '</div><h3 style="color:' + t.color + '">' + esc(t.name) + ' <small>' + ps.length + '件</small></h3>' +
        '<p class="what">外注 ' + ps.filter(function(p){ return p.kind === 'out'; }).length + '件 ／ 学内・既存 ' + ps.filter(function(p){ return p.kind === 'base'; }).length + '件。カードを選ぶと中身が見られます。</p>' +
        '<div class="lk-rels">' + ps.map(function(p){ return '<button type="button" class="lk-rel" data-go="' + p.id + '"><i class="' + p.kind + '" style="--c:' + TH[p.themes[0]].color + '"></i>' + esc(p.name) + ' <small>' + esc(p.partner) + '</small></button>'; }).join('') + '</div>';
      detail.querySelectorAll('[data-go]').forEach(function(b){ b.addEventListener('click', function(){ select(b.dataset.go); }); });
    } else { overview(); return; }
    renderList(); paint();
  }

  /* ---- 一覧 ---- */
  function renderList(){
    var items = URA_LINKS.filter(visible).filter(function(p){ return !themePick || p.themes.indexOf(themePick) >= 0; });
    var html = '';
    if(view === 'theme'){
      URA_THEMES.forEach(function(t){
        if(themePick && themePick !== t.id) return;
        var ps = items.filter(function(p){ return p.themes[0] === t.id || (themePick === t.id && p.themes.indexOf(t.id) >= 0); });
        if(!ps.length) return;
        html += '<div class="lk-grp"><h4 style="--c:' + t.color + '"><i></i>' + esc(t.name) + '<small>' + esc(t.pillar) + ' ・ ' + ps.length + '件</small></h4>' + ps.map(card).join('') + '</div>';
      });
    } else {
      var outs = items.filter(function(p){ return p.kind === 'out'; }), bases = items.filter(function(p){ return p.kind === 'base'; });
      html += '<div class="lk-grp"><h4 style="--c:#26e0c8"><i></i>令和8年度 委託・請負<small>' + outs.length + '件</small></h4>' + outs.map(card).join('') + '</div>';
      html += '<div class="lk-grp"><h4 style="--c:#9fbbd2"><i class="ring"></i>学内・既存の取組／連携先<small>' + bases.length + '件</small></h4>' + bases.map(card).join('') + '</div>';
    }
    listBox.innerHTML = html;
    listBox.querySelectorAll('.lk-card').forEach(function(c){ c.addEventListener('click', function(){ select(c.dataset.id); document.getElementById('lkStage').scrollIntoView({behavior: REDUCE ? 'auto' : 'smooth', block:'center'}); });
      c.addEventListener('mouseenter', function(){ hover(c.dataset.id); }); c.addEventListener('mouseleave', function(){ hover(null); }); });
    cap.textContent = view === 'theme'
      ? 'テーマ別：9つのテーマのまわりに活動が集まります。光の粒は、テーマから活動へ流れる力。'
      : 'プロジェクト別：同じ相手先や、成果を受け渡しあう活動どうしが引き寄せあいます。光の粒は、活動と活動のあいだを行き来するもの。';
  }
  function card(p){
    var dots = p.themes.map(function(t){ return '<i style="background:' + TH[t].color + '" title="' + esc(TH[t].name) + '"></i>'; }).join('');
    return '<button type="button" class="lk-card ' + p.kind + (p.id === current ? ' on' : '') + '" data-id="' + p.id + '"><span class="d">' + dots + '</span><span class="n">' + esc(p.name) + '</span><span class="w">' + esc(p.partner) + (p.munis.length ? ' ・ ' + esc(p.munis.join('・')) : '') + '</span></button>';
  }

  /* ---- 操作 ---- */
  document.querySelectorAll('#lkView [data-v]').forEach(function(b){
    b.addEventListener('click', function(){
      view = b.dataset.v; alpha = 1;
      document.querySelectorAll('#lkView [data-v]').forEach(function(x){ x.setAttribute('aria-pressed', x === b); });
      svg.classList.toggle('proj', view === 'proj');
      renderList(); paint();
    });
  });
  var tc = document.getElementById('lkTargets');
  ['all'].concat(URA_TARGETS).forEach(function(t){
    var b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.dataset.t = t;
    var n = t === 'all' ? URA_LINKS.length : URA_LINKS.filter(function(p){ return p.targets.indexOf(t) >= 0; }).length;
    b.innerHTML = (t === 'all' ? 'すべて' : esc(t)) + '<span class="n">' + n + '</span>';
    b.setAttribute('aria-pressed', t === 'all');
    b.addEventListener('click', function(){
      target = t; tc.querySelectorAll('.chip').forEach(function(x){ x.setAttribute('aria-pressed', x === b); });
      renderList(); paint();
    });
    tc.appendChild(b);
  });
  document.getElementById('lkCount').textContent = URA_LINKS.filter(function(p){ return p.kind === 'out'; }).length + '件の委託・請負と、' + URA_LINKS.filter(function(p){ return p.kind === 'base'; }).length + '件の学内・既存の取組';

  // 画面に入ったときだけ動かす
  var running = false;
  function start(){ if(running) return; running = true; requestAnimationFrame(frame); }
  function stop(){ running = false; }
  for(var k = 0; k < 220; k++) tick();
  render(); renderList(); paint();
  if('IntersectionObserver' in window){
    new IntersectionObserver(function(es){ es.forEach(function(e){ if(e.isIntersecting) start(); else stop(); }); }, {threshold:0.05}).observe(svg);
  } else start();
  function overview(){
    current = null; themePick = null;
    var outs = URA_LINKS.filter(function(p){ return p.kind === 'out'; }).length;
    detail.innerHTML = '<div class="lk-kind">HOW TO READ</div><h3>点を選ぶと、中身とつながりが見えます</h3>' +
      '<p class="what">真ん中がOLIVE、まわりの9つの輪がテーマです。塗りつぶした点が令和8年度の委託・請負（' + outs + '件）、輪だけの点が学内・既存の取組です。テーマの輪を選ぶと、そのテーマの活動だけが光ります。</p>' +
      '<div class="lk-rels">' + URA_THEMES.map(function(t){ var n = URA_LINKS.filter(function(p){ return p.themes.indexOf(t.id) >= 0; }).length;
        return '<button type="button" class="lk-rel" data-t="' + t.id + '"><i style="--c:' + t.color + '"></i>' + esc(t.name) + ' <small>' + esc(t.pillar) + ' ・ ' + n + '件</small></button>'; }).join('') + '</div>';
    detail.querySelectorAll('[data-t]').forEach(function(b){ b.addEventListener('click', function(){ pickTheme(b.dataset.t); }); });
    renderList(); paint();
  }
  svg.addEventListener('click', function(e){ if(e.target === svg) overview(); });
  if(/links-proj/.test(location.hash)){ var pb = document.querySelector('#lkView [data-v="proj"]'); if(pb) pb.click(); }
  overview();
})();
