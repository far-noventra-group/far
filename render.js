/* Loads admin-edited content from Supabase (Supabase, public read via REST) and applies it to the page.
   If Supabase is not configured or unreachable, the built-in static content stays as is. */
(function(){
  var C=window.SUPABASE_CONFIG||{};
  var esc=function(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')};
  var safeUrl=function(u){return /^https?:\/\//i.test(u||'')?u:''};
  var fmt=function(d){try{return new Date(d+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'})}catch(e){return d}};

  function load(){
    if(!C.url||!C.anonKey) return Promise.resolve(null);
    var url=C.url.replace(/\/$/,'')+'/rest/v1/site_content?id=eq.main&select=json';
    return fetch(url,{headers:{apikey:C.anonKey}}).then(function(r){return r.ok?r.json():null}).then(function(j){
      return j&&j[0]&&j[0].json?j[0].json:null;
    }).catch(function(){return null});
  }
  function defaults(){return fetch('/assets/data/defaults.json').then(function(r){return r.json()}).catch(function(){return null})}

  var vCard=function(v){return '<article class="card in"><div class="logo-ph">'+(safeUrl(v.logo)?'<img src="'+esc(v.logo)+'" alt="'+esc(v.name)+' logo" style="max-height:60px;width:auto">':esc(v.acronym))+'</div><span class="tag">'+esc(v.category)+'</span><h3>'+esc(v.name)+'</h3><p>'+esc(v.short)+'</p><a class="more" href="/venture?s='+encodeURIComponent(v.slug)+'">Learn More →</a></article>'};
  var nCard=function(n){return '<article class="card in" data-cat="'+esc(n.category)+'"><span class="tag">'+esc(n.category)+(n.demo?'<span class="demo">DEMO CONTENT</span>':'')+'</span><h3>'+esc(n.title)+'</h3><p>'+esc(n.excerpt)+'</p><p style="font-size:.8rem;color:var(--grey);margin-bottom:6px">'+esc(fmt(n.date))+'</p><a class="more" href="/article?s='+encodeURIComponent(n.slug)+'">Read more →</a></article>'};
  var pad=function(i){return String(i+1).padStart(2,'0')};

  var MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  var img=function(u){return safeUrl(u)?'<img src="'+esc(u)+'" alt="" loading="lazy" style="width:100%;max-height:200px;object-fit:cover;margin-bottom:16px">':''};
  var more=function(u,t){return safeUrl(u)?'<a class="more" href="'+esc(u)+'" target="_blank" rel="noopener noreferrer">'+t+' →</a>':''};
  var ps=function(a){return (a||[]).map(function(p){return '<p>'+esc(p)+'</p>'}).join('')};
  var empty=function(t){return '<div class="empty">'+t+'</div>'};
  var evCard=function(e){var d=e.date||'';var end=e.endDate&&e.endDate!==e.date?'Until '+e.endDate.slice(8,10)+' '+(MON[+e.endDate.slice(5,7)-1]||'')+' '+e.endDate.slice(0,4):'';return '<article class="ev"><div class="d"><b>'+esc(d.slice(8,10))+'</b><span>'+(MON[+d.slice(5,7)-1]||'')+' '+esc(d.slice(0,4))+'</span></div><div><span class="tag">'+esc(e.venture||'Group Event')+'</span><h3>'+esc(e.title)+'</h3><p class="meta">'+esc([e.time,e.location,end].filter(Boolean).join(' · '))+'</p>'+img(e.image)+'<p>'+esc(e.description)+'</p>'+more(e.link,'Details / Register')+'</div></article>'};
  var evHtml=function(list){
    var t=new Date(),today=t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(t.getDate()).padStart(2,'0');
    var end=function(e){return e.endDate||e.date};
    var up=list.filter(function(e){return end(e)>=today}).sort(function(a,b){return a.date<b.date?-1:1});
    var past=list.filter(function(e){return end(e)<today}).sort(function(a,b){return a.date<b.date?1:-1});
    return '<h2>Upcoming Events</h2>'+(up.length?up.map(evCard).join(''):empty('No upcoming events have been announced yet.'))+'<h2 style="margin-top:48px">Past Events</h2>'+(past.length?past.map(evCard).join(''):empty('No past events to show yet.'));
  };
  var prCard=function(p){return '<article class="card in">'+img(p.image)+'<span class="tag">'+esc([p.status,p.venture].filter(Boolean).join(' · '))+'</span><h3>'+esc(p.title)+'</h3><p>'+esc(p.summary)+'</p>'+ps(p.details)+more(p.link,'Learn more')+'</article>'};
  var acCard=function(a){return '<article class="card in">'+img(a.image)+'<span class="tag">'+esc([a.date,a.venture].filter(Boolean).join(' · '))+'</span><h3>'+esc(a.title)+'</h3><p>'+esc(a.description)+'</p>'+more(a.link,'Read more')+'</article>'};

  function apply(d){
    if(!d) return;
    // plain text keys
    if(d.texts) document.querySelectorAll('[data-edit]').forEach(function(el){var v=d.texts[el.getAttribute('data-edit')];if(typeof v==='string'&&v.trim())el.textContent=v});
    // lists
    document.querySelectorAll('[data-render]').forEach(function(el){
      var k=el.getAttribute('data-render'),lim=+el.getAttribute('data-limit')||0;
      if(k==='ventures'&&d.ventures)el.innerHTML=d.ventures.map(vCard).join('');
      if(k==='news'&&d.news){var l=d.news.slice().sort(function(a,b){return a.date<b.date?1:-1});if(lim)l=l.slice(0,lim);el.innerHTML=l.map(nCard).join('')}
      if(k==='events'&&d.events)el.innerHTML=evHtml(d.events);
      if(k==='projects'&&d.projects)el.innerHTML=d.projects.length?d.projects.map(prCard).join(''):empty('No projects have been published yet.');
      if(k==='achievements'&&d.achievements)el.innerHTML=d.achievements.length?d.achievements.map(acCard).join(''):empty('No achievements have been published yet. Only confirmed achievements are listed here.');
      if(k==='areas-home'&&d.areas)el.innerHTML=d.areas.map(function(a,i){return '<div class="listrow in"><div class="num">'+pad(i)+'</div><div><h3>'+esc(a.title)+'</h3><p>'+esc(a.text)+'</p></div></div>'}).join('');
      if(k==='areas-page'&&d.areas)el.innerHTML=d.areas.map(function(a,i){return '<section style="padding:44px 0;border-top:1px solid var(--line)"><div class="split" style="align-items:start"><div><div class="num">'+pad(i)+'</div><h2>'+esc(a.title)+'</h2></div><div><p class="lead">'+esc(a.text)+'</p></div></div></section>'}).join('');
      if(k==='contact'&&d.contact){
        var c=d.contact,rows=[['Official email',c.email],['Phone',c.phone],['Office location',c.address]];
        var html=rows.map(function(r){return r[1]&&r[1].trim()?'<dt>'+r[0]+'</dt><dd>'+(r[0]==='Official email'?'<a href="mailto:'+esc(r[1])+'" style="text-decoration:underline">'+esc(r[1])+'</a>':esc(r[1]))+'</dd>':''}).join('');
        if(html)el.querySelectorAll('[data-contact-rows]').forEach(function(x){x.innerHTML=html});
      }
      if(k==='social'&&d.social&&d.social.length){
        var items=d.social.filter(function(s){return safeUrl(s.url)}).map(function(s){return '<li><a href="'+esc(s.url)+'" target="_blank" rel="noopener noreferrer">'+esc(s.label)+'</a></li>'}).join('');
        if(items)el.innerHTML=items;
      }
    });
    // news filters (rebuild after render)
    var f=document.querySelector('.filters');
    if(f&&d.news){
      var cats=[];d.news.forEach(function(n){if(cats.indexOf(n.category)<0)cats.push(n.category)});
      f.innerHTML='<button data-filter="all" aria-pressed="true">All</button>'+cats.map(function(c){return '<button data-filter="'+esc(c)+'" aria-pressed="false">'+esc(c)+'</button>'}).join('');
      var bs=f.querySelectorAll('button');
      bs.forEach(function(b){b.addEventListener('click',function(){bs.forEach(function(x){x.setAttribute('aria-pressed','false')});b.setAttribute('aria-pressed','true');var v=b.getAttribute('data-filter');document.querySelectorAll('[data-cat]').forEach(function(c){c.style.display=(v==='all'||c.getAttribute('data-cat')===v)?'':'none'})})});
    }
  }

  function detail(d){
    var box=document.querySelector('[data-detail]');if(!box)return;
    var kind=box.getAttribute('data-detail'),s=new URLSearchParams(location.search).get('s');
    var item=d&&(d[kind==='venture'?'ventures':'news']||[]).filter(function(x){return x.slug===s})[0];
    if(!item){box.innerHTML='<h2>Not found</h2><p>This item could not be found. <a href="'+(kind==='venture'?'/ventures':'/news')+'" style="text-decoration:underline">Go back</a>.</p>';return}
    document.title=(item.name||item.title)+' | FAR Noventra Group';
    var paras=(kind==='venture'?item.overview:item.body)||[];
    var ph=paras.map(function(p){return '<p>'+esc(p)+'</p>'}).join('');
    if(kind==='venture'){
      var site=safeUrl(item.website);
      box.innerHTML='<div class="split" style="align-items:start"><div><div class="logo-ph" style="width:96px;height:96px">'+(safeUrl(item.logo)?'<img src="'+esc(item.logo)+'" alt="">':esc(item.acronym))+'</div></div><div><h1 style="font-size:2rem">'+esc(item.name)+'</h1><p class="tag">'+esc(item.category)+'</p><h2 style="font-size:1.3rem">Overview</h2>'+ph+'<dl class="dl" style="margin-top:24px"><dt>Category</dt><dd>'+esc(item.category)+'</dd><dt>Relationship</dt><dd>'+esc(item.relationship)+'</dd><dt>Website</dt><dd>'+(site?'<a href="'+esc(site)+'" target="_blank" rel="noopener noreferrer" style="text-decoration:underline">'+esc(site)+'</a>':'Website link to be added.')+'</dd></dl><p style="margin-top:28px"><a class="btn outline" href="/ventures">← All Ventures</a></p></div></div>';
    }else{
      box.innerHTML='<p class="tag">'+esc(item.category)+(item.demo?'<span class="demo">DEMO CONTENT</span>':'')+'</p><h1 style="font-size:2rem">'+esc(item.title)+'</h1><p style="color:var(--grey)">'+esc(fmt(item.date))+'</p>'+ph+'<p><a class="btn outline" href="/news">← Back to News</a></p>';
    }
  }

  var isDetail=!!document.querySelector('[data-detail]');
  load().then(function(d){
    if(d){apply(d)}
    if(isDetail){return d?detail(d):defaults().then(detail)}
  });
})();
