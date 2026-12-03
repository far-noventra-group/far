(function(){
  // intro screen: minimum 2s, then fade out once the page has loaded (hard stop at 4.5s; click to skip)
  var intro=document.getElementById('intro'),root=document.documentElement;
  if(intro&&root.classList.contains('intro-on')){
    var done=false,t0=Date.now();
    var finish=function(){if(done)return;done=true;try{sessionStorage.setItem('fn-intro','1')}catch(e){}intro.classList.add('out');setTimeout(function(){root.classList.remove('intro-on')},600)};
    var ready=function(){setTimeout(finish,Math.max(0,2000-(Date.now()-t0)))};
    if(document.readyState==='complete')ready();else window.addEventListener('load',ready);
    setTimeout(finish,4500);intro.addEventListener('click',finish);
  }
  var btn=document.querySelector('.menu-btn'),nav=document.getElementById('nav');
  if(btn&&nav){
    btn.addEventListener('click',function(){var o=nav.classList.toggle('open');btn.setAttribute('aria-expanded',o)});
    document.addEventListener('keydown',function(e){if(e.key==='Escape'){nav.classList.remove('open');btn.setAttribute('aria-expanded','false')}});
  }
  // reveal on scroll
  var els=document.querySelectorAll('.rv');
  if('IntersectionObserver' in window){
    var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}})},{threshold:.1});
    els.forEach(function(el){io.observe(el)});
  }else{els.forEach(function(el){el.classList.add('in')})}

  // news filter
  var fb=document.querySelectorAll('[data-filter]');
  fb.forEach(function(b){b.addEventListener('click',function(){
    fb.forEach(function(x){x.setAttribute('aria-pressed','false')});b.setAttribute('aria-pressed','true');
    var f=b.getAttribute('data-filter');
    document.querySelectorAll('[data-cat]').forEach(function(c){c.style.display=(f==='all'||c.getAttribute('data-cat')===f)?'':'none'});
  })});

  // form validation (frontend prototype: nothing is sent anywhere)
  document.querySelectorAll('form.f').forEach(function(form){
    form.setAttribute('novalidate','');
    form.addEventListener('submit',function(e){
      e.preventDefault();
      var ok=true,first=null;
      form.querySelectorAll('.fr').forEach(function(row){
        var inp=row.querySelector('input,select,textarea');if(!inp)return;
        var v=inp.value.trim(),msg='';
        if(inp.required&&!v)msg='This field is required.';
        else if(inp.type==='email'&&v&&!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v))msg='Please enter a valid email address.';
        else if(inp.minLength>0&&v&&v.length<inp.minLength)msg='Please enter at least '+inp.minLength+' characters.';
        row.classList.toggle('bad',!!msg);
        row.querySelector('.err').textContent=msg;
        inp.setAttribute('aria-invalid',msg?'true':'false');
        if(msg){ok=false;if(!first)first=inp}
      });
      var st=form.querySelector('.form-status');
      if(!ok){st.classList.remove('show');if(first)first.focus();return}
      st.textContent='Your entries passed validation. This form is a frontend prototype and is not yet connected to a server, so nothing has been sent. Please see the README for how to activate it.';
      st.classList.add('show');
    });
  });
})();
