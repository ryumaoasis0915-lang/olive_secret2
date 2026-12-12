/* 裏OLIVE：県内27市町村の活動場所マップ（ura-places-data.js を読みます） */
(function places(){
  if(typeof OKAYAMA_MAP === 'undefined' || typeof URA_PLACES === 'undefined') return;
  var svg = document.getElementById('plSvg'); if(!svg) return;
  var NS = 'http://www.w3.org/2000/svg';
  var listBox = document.getElementById('plList'), head = document.getElementById('plHead'), rank = document.getElementById('plRank');
  function el(t, at){ var e = document.createElementNS(NS, t); for(var k in at) e.setAttribute(k, at[k]); return e; }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function mark(s){ return esc(s).replace(/【要確認】/g, '<span class="pl-q">要確認</span>'); }

  var TAG = {
    work:  {name:'活動・作業できる', color:'#26e0c8'},
    stay:  {name:'泊まれる',         color:'#e6c25a'},
    field: {name:'フィールド・窓口', color:'#b388ff'}
  };
  var FILTERS = {
    all:   function(){ return true; },
    work:  function(p){ return p.tags.indexOf('work') >= 0; },
    stay:  function(p){ return p.tags.indexOf('stay') >= 0; },
    field: function(p){ return p.tags.indexOf('field') >= 0; },
    satA:  function(p){ return p.sat === 'A'; }
  };
  var filter = 'all', current = null;

  var BY = {};
  OKAYAMA_MAP.muni.forEach(function(m){ BY[m.name] = []; });
  URA_PLACES.forEach(function(p){ if(BY[p.muni]) BY[p.muni].push(p); });

  // 地図
  var gM = el('g',{}), gB = el('g',{}), gT = el('g',{});
  svg.appendChild(gM); svg.appendChild(gB); svg.appendChild(gT);
  var muniEls = {}, bubEls = {}, numEls = {}, lblEls = {};
  OKAYAMA_MAP.muni.forEach(function(m){
    var p = el('path',{d:m.d, 'class':'muni', tabindex:'0', role:'button', 'aria-label': m.name});
    var ttl = el('title',{}); p.appendChild(ttl);
    p.addEventListener('click', function(){ select(m.name, true); });
    p.addEventListener('keydown', function(e){ if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); select(m.name); } });
    gM.appendChild(p); muniEls[m.name] = p;
    var c = el('circle',{cx:m.cx, cy:m.cy, r:10, 'class':'bub'});
    c.addEventListener('click', function(){ select(m.name, true); });
    gB.appendChild(c); bubEls[m.name] = c;
    var n = el('text',{x:m.cx, y:m.cy + 6, 'text-anchor':'middle', 'class':'num'}); gT.appendChild(n); numEls[m.name] = n;
    var l = el('text',{x:m.cx, y:m.cy - 18, 'text-anchor':'middle', 'class':'lbl'}); l.textContent = m.name; gT.appendChild(l); lblEls[m.name] = l;
  });

  function counts(){
    var f = FILTERS[filter], out = {}, max = 1;
    OKAYAMA_MAP.muni.forEach(function(m){ var n = BY[m.name].filter(f).length; out[m.name] = n; if(n > max) max = n; });
    return {c:out, max:max};
  }
  function paint(){
    var k = counts(), col = filter === 'all' ? '#26e0c8' : (filter === 'satA' ? '#ff6b8b' : TAG[filter].color);
    OKAYAMA_MAP.muni.forEach(function(m){
      var n = k.c[m.name], t = n / k.max;
      var p = muniEls[m.name];
      p.style.fill = n ? mix('#0e2a40', col, 0.12 + t * 0.55) : '#0a1c2b';
      p.querySelector('title').textContent = m.name + '：' + n + '件';
      p.setAttribute('aria-label', m.name + '　' + n + '件');
      var r = n ? 9 + Math.sqrt(t) * 17 : 0;
      bubEls[m.name].setAttribute('r', r);
      bubEls[m.name].style.fill = col;
      numEls[m.name].textContent = n ? n : '';
      numEls[m.name].setAttribute('font-size', n >= 10 ? 17 : 15);
    });
    renderRank(k);
  }
  function mix(a, b, t){
    function h(x){ return [parseInt(x.substr(1,2),16), parseInt(x.substr(3,2),16), parseInt(x.substr(5,2),16)]; }
    var A = h(a), B = h(b);
    return 'rgb(' + A.map(function(v,i){ return Math.round(v + (B[i]-v)*t); }).join(',') + ')';
  }
  function renderRank(k){
    var arr = OKAYAMA_MAP.muni.map(function(m){ return [m.name, k.c[m.name]]; }).sort(function(a,b){ return b[1]-a[1]; });
    var total = arr.reduce(function(s,a){ return s + a[1]; }, 0);
    rank.innerHTML = '<div class="pl-total">県内 <b>' + total + '</b> 件 ／ 27市町村</div>' +
      arr.map(function(a){ return '<button type="button" class="pl-rk' + (a[0] === current ? ' on' : '') + '" data-m="' + esc(a[0]) + '"><span>' + esc(a[0]) + '</span><i style="width:' + (a[1] / k.max * 100) + '%"></i><b>' + a[1] + '</b></button>'; }).join('');
    rank.querySelectorAll('.pl-rk').forEach(function(b){ b.addEventListener('click', function(){ select(b.dataset.m, true); }); });
  }

  function card(p){
    var tags = p.tags.map(function(t){ return '<span class="pl-tag" style="--c:' + TAG[t].color + '">' + TAG[t].name + '</span>'; }).join('');
    if(p.sat === 'A') tags += '<span class="pl-tag sat">サテライト候補A</span>';
    else if(p.sat === 'B') tags += '<span class="pl-tag satb">サテライト候補B</span>';
    var dl = '';
    function row(k, v){ if(v) dl += '<dt>' + k + '</dt><dd>' + mark(v) + '</dd>'; }
    row('住所', (p.zip ? '〒' + p.zip + ' ' : '') + (p.addr || ''));
    row('定員', p.cap); row('設備', p.fac); row('料金', p.fee);
    row('学生が使える点', p.use || p.grp); row('OLIVEでの使い方', p.olive || p.why);
    row('問い合わせ', p.contact); row('状態', p.state);
    var src = p.url ? '<a href="' + esc(p.url) + '" target="_blank" rel="noopener">出典</a>' : '';
    if(p.url2 && p.url2 !== p.url) src += ' ・ <a href="' + esc(p.url2) + '" target="_blank" rel="noopener">出典2</a>';
    return '<details class="pl-card"><summary><div class="pl-tags">' + tags + '</div><div class="n">' + esc(p.name) + '</div><div class="k">' + mark(p.kind) + '</div></summary>' +
      '<dl>' + dl + '</dl><div class="src">' + src + (p.when ? '<span>時点 ' + esc(p.when) + '</span>' : '') + '</div></details>';
  }

  function select(name, jump){
    if(current && muniEls[current]) muniEls[current].classList.remove('on');
    current = name; muniEls[name].classList.add('on');
    OKAYAMA_MAP.muni.forEach(function(m){ lblEls[m.name].classList.toggle('on', m.name === name); });
    var all = BY[name], f = FILTERS[filter], shown = all.filter(f);
    var info = (typeof URA_PLACE_MUNI !== 'undefined' && URA_PLACE_MUNI[name]) || {};
    var n = function(t){ return all.filter(FILTERS[t]).length; };
    head.innerHTML = '<div class="muni-n">' + esc(info.region || '') + '</div><h3>' + esc(name) + ' <small>' + all.length + '件</small></h3>' +
      '<div class="pl-mini"><span style="--c:#26e0c8">活動・作業 ' + n('work') + '</span><span style="--c:#e6c25a">泊まれる ' + n('stay') + '</span><span style="--c:#b388ff">フィールド・窓口 ' + n('field') + '</span><span style="--c:#ff6b8b">サテライト候補A ' + n('satA') + '</span></div>' +
      (info.note ? '<p class="body">' + esc(info.note) + '</p>' : '');
    // 並び：サテライトA → 活動・作業 → 泊まれる
    shown.sort(function(a,b){ return ((b.sat === 'A') - (a.sat === 'A')) || ((b.tags.indexOf('work') >= 0) - (a.tags.indexOf('work') >= 0)) || ((b.sat === 'B') - (a.sat === 'B')); });
    listBox.innerHTML = shown.length ? shown.map(card).join('') : '<p class="pl-empty">この条件に合う場所は、まだ見つかっていません（役場への照会が必要）。</p>';
    renderRank(counts());
    if(jump && window.innerWidth <= 860) head.scrollIntoView({behavior:'smooth', block:'start'});
  }

  document.querySelectorAll('#plChips .chip').forEach(function(ch){
    ch.addEventListener('click', function(){
      filter = ch.dataset.f;
      document.querySelectorAll('#plChips .chip').forEach(function(c){ c.setAttribute('aria-pressed', c === ch); });
      paint(); if(current) select(current);
    });
  });
  // チップに件数
  document.querySelectorAll('#plChips .chip').forEach(function(ch){
    var n = URA_PLACES.filter(FILTERS[ch.dataset.f]).length, s = document.createElement('span'); s.className = 'n'; s.textContent = n; ch.appendChild(s);
  });

  paint();
  select('新庄村');
})();
