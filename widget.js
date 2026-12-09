/* SMP Tijuana: chat con IA (botón verde) y llamada / te llamamos (botón azul). */
(function(){
  if (window.__smpWidget) return; window.__smpWidget = true;
  var ES = /^es/i.test(navigator.language || '');
  function t(es, en){ return ES ? es : en; }

  var css = ''
  + '.smp-fab{position:fixed;right:20px;width:58px;height:58px;border-radius:50%;border:none;cursor:pointer;color:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 8px 20px rgba(0,0,0,.3);z-index:9990;}'
  + '.smp-fab svg{width:1.6rem;height:1.6rem;}'
  + '#smp-chat-fab{bottom:20px;background:#25D366;}'
  + '#smp-call-fab{bottom:90px;background:#1e88e5;}'
  + '.smp-box{position:fixed;display:none;flex-direction:column;overflow:hidden;background:#fff;font:15px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:#1a1a1a;z-index:9995;}'
  + '.smp-box.open{display:flex;}'
  + '#smp-chat{inset:0;width:100%;height:100vh;height:100dvh;z-index:10000;}'
  + '#smp-call{bottom:160px;right:20px;width:min(360px,calc(100vw - 32px));max-height:calc(100vh - 190px);border-radius:16px;box-shadow:0 20px 50px rgba(0,0,0,.3);}'
  + '.smp-head{display:flex;align-items:center;gap:10px;color:#fff;padding:10px 12px;}'
  + '#smp-chat .smp-head{background:#075e54;padding-top:max(10px,env(safe-area-inset-top));}'
  + '#smp-call .smp-head{background:#1e88e5;justify-content:space-between;padding:14px 16px;}'
  + '.smp-head strong{display:block;font-size:1.02rem;}.smp-head small{opacity:.85;font-size:.78rem;}'
  + '.smp-back,.smp-x{background:none;border:none;color:#fff;cursor:pointer;padding:4px;display:flex;font-size:1.5rem;line-height:1;}'
  + '.smp-back svg{width:26px;height:26px;}'
  + '.smp-av{width:40px;height:40px;border-radius:50%;background:#0F1B2D;color:#C9A84C;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:.85rem;flex:none;}'
  + '.smp-msgs{flex:1;overflow-y:auto;background:#ece5dd;display:flex;flex-direction:column;gap:6px;padding:16px max(12px,calc((100% - 760px)/2));}'
  + '.smp-msg{max-width:80%;padding:9px 12px;border-radius:10px;box-shadow:0 1px 1px rgba(0,0,0,.12);white-space:pre-wrap;word-wrap:break-word;}'
  + '.smp-msg.bot{background:#fff;align-self:flex-start;border-top-left-radius:2px;}'
  + '.smp-msg.me{background:#dcf8c6;align-self:flex-end;border-top-right-radius:2px;}'
  + '.smp-msg.typing{opacity:.6;font-style:italic;}'
  + '.smp-msg img{display:block;max-width:220px;max-height:260px;border-radius:8px;margin-top:4px;}'
  + '.smp-clip{width:42px;height:42px;border-radius:50%;border:none;background:transparent;color:#54656f;cursor:pointer;display:flex;align-items:center;justify-content:center;flex:none;}.smp-clip svg{width:24px;height:24px;}'
  + '.smp-form{display:flex;gap:8px;align-items:center;background:#f0f0f0;padding:8px max(10px,calc((100% - 760px)/2));padding-bottom:max(8px,env(safe-area-inset-bottom));}'
  + '.smp-form input{flex:1;border:none;border-radius:999px;padding:12px 16px;font:inherit;font-size:16px;outline:none;background:#fff;}'
  + '.smp-send{width:46px;height:46px;border-radius:50%;border:none;background:#075e54;color:#fff;cursor:pointer;display:flex;align-items:center;justify-content:center;flex:none;}'
  + '.smp-send:disabled{opacity:.5;}.smp-send svg{width:20px;height:20px;}'
  + '.smp-call-body{padding:16px;display:flex;flex-direction:column;gap:10px;overflow-y:auto;background:#f7f8fa;}'
  + '.smp-call-body p{margin:0;font-size:.9rem;}'
  + '.smp-call-body input,.smp-call-body select{border:1px solid #d9dfe7;border-radius:10px;padding:10px 12px;font:inherit;font-size:16px;width:100%;box-sizing:border-box;background:#fff;}'
  + '.smp-lang{display:flex;gap:8px;}.smp-lang button{flex:1;padding:10px;border-radius:10px;border:2px solid #1e88e5;background:#fff;color:#1e88e5;font:inherit;font-weight:600;cursor:pointer;}'
  + '.smp-lang button.sel{background:#1e88e5;color:#fff;}'
  + '.smp-btn{background:#1e88e5;color:#fff;border:none;border-radius:999px;padding:12px;font:inherit;font-weight:600;cursor:pointer;}.smp-btn:disabled{opacity:.5;}'
  + '.wa-float{right:auto!important;left:20px!important;bottom:20px!important;}body.smp-full .wa-float{display:none!important;}'
  + 'body.smp-full{overflow:hidden;}body.smp-full .smp-fab{display:none;}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var chatIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>';
  var phoneIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 4h3l1.5 4-2 1.3a12 12 0 0 0 5.7 5.7l1.3-2 4 1.5v3a2 2 0 0 1-2.2 2A17 17 0 0 1 4.5 6.2 2 2 0 0 1 6.5 4z"/></svg>';
  var wrap = document.createElement('div');
  wrap.innerHTML = ''
  + '<button class="smp-fab" id="smp-call-fab" aria-label="Call">' + phoneIcon + '</button>'
  + '<button class="smp-fab" id="smp-chat-fab" aria-label="Chat">' + chatIcon + '</button>'
  + '<div class="smp-box" id="smp-chat" role="dialog" aria-label="Chat SMP Tijuana">'
  +   '<div class="smp-head"><button class="smp-back" id="smp-chat-close" aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></button>'
  +   '<div class="smp-av">SMP</div><div><strong>SMP Tijuana</strong><small>' + t('en línea · responde al instante','online · replies instantly') + '</small></div></div>'
  +   '<div class="smp-msgs" id="smp-msgs"></div>'
  +   '<form class="smp-form" id="smp-form"><button type="button" class="smp-clip" id="smp-clip" aria-label="Photo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.4 11.1l-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/></svg></button><input type="file" id="smp-file" accept="image/*" multiple style="display:none"><input id="smp-input" autocomplete="off" maxlength="1000" placeholder="' + t('Escribe tu mensaje…','Type your message…') + '">'
  +   '<button class="smp-send" id="smp-send" type="submit" aria-label="Send"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M2 21l21-9L2 3v7l15 2-15 2z"/></svg></button></form>'
  + '</div>'
  + '<div class="smp-box" id="smp-call" role="dialog" aria-label="Call">'
  +   '<div class="smp-head"><div><strong>' + t('Habla con nosotros','Talk to us') + '</strong><small>' + t('Llamada gratis desde tu navegador','Free call from your browser') + '</small></div><button class="smp-x" id="smp-call-close" aria-label="Close">&times;</button></div>'
  +   '<form class="smp-call-body" id="smp-call-form">'
  +     '<div class="smp-lang"><button type="button" data-l="en">English</button><button type="button" data-l="es">Español</button></div>'
  +     '<button type="button" class="smp-btn" id="smp-vstart">' + t('🎙️ Hablar ahora con nuestra asistente','🎙️ Talk now with our assistant') + '</button>'
  +     '<button type="button" class="smp-btn" id="smp-vend" style="display:none;background:#e53935;">' + t('Colgar','Hang up') + '</button>'
  +     '<p id="smp-vst" style="text-align:center;"></p>'
  +     '<p style="border-top:1px solid #d9dfe7;padding-top:10px;">' + t('¿Prefieres que te llamemos? Deja tu nombre y teléfono:','Prefer a call back? Leave your name and phone:') + '</p>'
  +     '<input id="smp-name" maxlength="80" required placeholder="' + t('Tu nombre','Your name') + '">'
  +     '<input id="smp-phone" type="tel" maxlength="30" required placeholder="' + t('Tu teléfono (WhatsApp)','Your phone (WhatsApp)') + '">'
  +     '<select id="smp-when"><option value="asap">' + t('Lo antes posible','As soon as possible') + '</option><option value="morning">' + t('En la mañana','Morning') + '</option><option value="afternoon">' + t('En la tarde','Afternoon') + '</option><option value="evening">' + t('En la noche','Evening') + '</option></select>'
  +     '<button class="smp-btn" id="smp-csend" type="submit">' + t('Pedir llamada','Request a call') + '</button>'
  +     '<p id="smp-cmsg" style="font-weight:600;"></p>'
  +   '</form>'
  + '</div>';
  document.body.appendChild(wrap);
  function $(id){ return document.getElementById(id); }
  /* Pixel de Meta (Contact) y conversión de Google Ads al abrir el chat o la llamada */
  function track(method){
    try { if (window.fbq) fbq('track','Contact',{method:method}); } catch(e){}
    try { if (window.gtag) { gtag('event','conversion',{send_to:'AW-18258110551/YiQwCNey8MIcENfQkoJE',value:1.0,currency:'MXN'}); gtag('event', method+'_open'); } } catch(e){}
  }

  /* ---- Chat ---- */
  var box=$('smp-chat'), msgsEl=$('smp-msgs'), form=$('smp-form'), input=$('smp-input'), send=$('smp-send'), history=[], busy=false, chatId=null;
  try { var saved=JSON.parse(localStorage.getItem('smp_chat')||'null'); if(saved&&saved.id&&Array.isArray(saved.h)){chatId=saved.id; history=saved.h;} } catch(e){}
  if(!chatId){ chatId=(Date.now().toString(36)+Math.random().toString(36).slice(2,10)); }
  function persist(){ try{ localStorage.setItem('smp_chat',JSON.stringify({id:chatId,h:history.slice(-60)})); }catch(e){} }
  function add(text,who,extra,img){ var d=document.createElement('div'); d.className='smp-msg '+who+(extra?' '+extra:''); d.textContent=text||''; [].concat(img||[]).forEach(function(u){ var i=document.createElement('img'); i.src=u; i.alt=''; i.onload=function(){ msgsEl.scrollTop=msgsEl.scrollHeight; }; i.onclick=function(){ window.open(u,'_blank'); }; d.appendChild(i); }); msgsEl.appendChild(d); msgsEl.scrollTop=msgsEl.scrollHeight; return d; }
  function openChat(){
    $('smp-call').classList.remove('open');
    box.classList.add('open'); document.body.classList.add('smp-full');
    if(!msgsEl.children.length && history.length){ history.forEach(function(m){ add(m.content, m.role==='user'?'me':'bot'); }); }
    if(!msgsEl.children.length){
      add(t('¡Hola! Soy la asistente de SMP Tijuana. Cuéntame qué te gustaría mejorar (entradas, coronilla, calvicie, poca densidad o una cicatriz) y te ayudo a apartar tu procedimiento. 📎 Puedes mandarme fotos aquí.',
            'Hi! I\'m the SMP Tijuana assistant. Tell me what you\'d like to improve (hairline, crown, baldness, thinning or a scar) and I\'ll help you book your procedure. 📎 You can send me photos here.'),'bot');
    }
    input.focus();
    track('chat');
  }
  window.smpOpenChat = openChat;
  document.addEventListener('click', function(e){
    var a=e.target.closest && e.target.closest('a[href="#chat"],a[href="#call"]');
    if(!a) return; e.preventDefault();
    if(a.getAttribute('href')==='#call'){ $('smp-call-fab').click(); } else { openChat(); }
  });
  if(location.hash==='#chat') setTimeout(openChat, 300);
  $('smp-chat-fab').addEventListener('click', openChat);
  $('smp-chat-close').addEventListener('click', function(){ box.classList.remove('open'); document.body.classList.remove('smp-full'); });
  function ask(text, imgs){
    busy=true; send.disabled=true;
    var typing=add(t('Escribiendo…','Typing…'),'bot','typing');
    fetch('/api/chat',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({messages:history,chatId:chatId,lang:ES?'es':'en',images:imgs||[]})})
      .then(function(r){return r.json();})
      .then(function(d){
        var reply=(d&&d.reply)||t('Perdón, hubo un problema. Escríbenos por WhatsApp al +52 664 219 0802.','Sorry, something went wrong. Message us on WhatsApp at +52 664 219 0802.');
        typing.remove(); add(reply,'bot',null,d&&d.image); history.push({role:'assistant',content:reply}); persist();
        if(d&&d.event&&window.fbq){ try{ var pr={}; if(d.event.value){ pr.value=d.event.value; pr.currency=d.event.currency||'USD'; } fbq('track',d.event.name,pr,{eventID:d.event.id}); }catch(e){} }
      })
      .catch(function(){ typing.remove(); add(t('Sin conexión. Intenta de nuevo en un momento.','Connection problem. Please try again in a moment.'),'bot'); })
      .then(function(){ busy=false; send.disabled=false; });
  }
  form.addEventListener('submit', function(e){
    e.preventDefault();
    var text=input.value.trim(); if(!text||busy) return;
    input.value=''; add(text,'me'); history.push({role:'user',content:text}); persist();
    ask(text); input.focus();
  });
  function shrink(file,cb){
    var img=new Image();
    img.onload=function(){ var max=1280,w=img.width,h=img.height,k=Math.min(1,max/Math.max(w,h)); var c=document.createElement('canvas'); c.width=Math.round(w*k); c.height=Math.round(h*k); c.getContext('2d').drawImage(img,0,0,c.width,c.height); URL.revokeObjectURL(img.src); cb(c.toDataURL('image/jpeg',0.82)); };
    img.onerror=function(){ cb(null); };
    img.src=URL.createObjectURL(file);
  }
  $('smp-clip').addEventListener('click', function(){ if(!busy) $('smp-file').click(); });
  $('smp-file').addEventListener('change', function(e){
    var files=[].slice.call(e.target.files||[],0,8); e.target.value=''; if(!files.length||busy) return;
    busy=true; send.disabled=true;
    var ids=[], left=files.length, note=add(t('Subiendo fotos…','Uploading photos…'),'bot','typing');
    files.forEach(function(f){
      shrink(f,function(data){
        if(!data){ if(--left===0) done(); return; }
        add('', 'me', null, data);
        fetch('/api/upload',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({chatId:chatId,data:data})})
          .then(function(r){return r.json();}).then(function(d){ if(d&&d.id) ids.push(d.id); }).catch(function(){})
          .then(function(){ if(--left===0) done(); });
      });
    });
    function done(){
      note.remove(); busy=false; send.disabled=false;
      if(!ids.length){ add(t('No se pudieron subir las fotos. Intenta de nuevo.','Could not upload the photos. Please try again.'),'bot'); return; }
      var txt=input.value.trim(); input.value='';
      var label=(txt?txt+' ':'')+'📷 '+(ids.length>1?ids.length+' ':'')+t(ids.length>1?'fotos':'foto',ids.length>1?'photos':'photo');
      if(txt) add(txt,'me');
      history.push({role:'user',content:label}); persist();
      ask(label, ids);
    }
  });

  /* ---- Llamada (Retell) y "te llamamos" ---- */
  var cbox=$('smp-call'), lang=ES?'es':'en', sent=false;
  function pick(l){ lang=l; [].forEach.call(cbox.querySelectorAll('.smp-lang button'),function(b){ b.classList.toggle('sel', b.getAttribute('data-l')===l); }); }
  pick(lang);
  [].forEach.call(cbox.querySelectorAll('.smp-lang button'),function(b){ b.addEventListener('click',function(){ pick(b.getAttribute('data-l')); }); });
  $('smp-call-fab').addEventListener('click', function(){ cbox.classList.toggle('open'); if(cbox.classList.contains('open')) track('call'); });
  $('smp-call-close').addEventListener('click', function(){ cbox.classList.remove('open'); });
  var vcall=null, vstart=$('smp-vstart'), vend=$('smp-vend'), vst=$('smp-vst');
  function vreset(){ vcall=null; vstart.style.display=''; vend.style.display='none'; vstart.disabled=false; }
  vstart.addEventListener('click', function(){
    vstart.disabled=true; vst.textContent=t('Conectando…','Connecting…');
    import('https://cdn.jsdelivr.net/npm/retell-client-js-sdk@3.0.4/+esm').then(function(m){
      var client=new m.RetellClient({key:'proxy',fetch:function(url,init){
        var u=String(url);
        if(u.indexOf('/v3/create-web-call')>-1){
          var b={}; try{b=JSON.parse(init.body||'{}');}catch(e){}
          b.lang=lang; init=Object.assign({},init,{body:JSON.stringify(b)});
          return fetch('/api/voice/create-web-call',init);
        }
        return fetch(url,init);
      }});
      vcall=client.createWebCall({agent_id:'site',hooks:{
        onStatus:function(s){ if(s==='live'){ vst.textContent=t('En llamada. Habla con confianza 🙂','On the call. Go ahead and talk 🙂'); vstart.style.display='none'; vend.style.display=''; } },
        onEnd:function(){ vst.textContent=t('Llamada terminada. ¡Gracias!','Call ended. Thank you!'); vreset(); },
        onError:function(){ vst.textContent=t('La llamada no está disponible ahora. Déjanos tu número abajo y te llamamos.','Voice calls are not available right now. Leave your number below and we\'ll call you.'); vreset(); }
      }});
    }).catch(function(){ vst.textContent=t('No se pudo iniciar la llamada. Déjanos tu número abajo.','Could not start the call. Leave your number below.'); vreset(); });
  });
  vend.addEventListener('click', function(){ if(vcall){ try{vcall.end();}catch(e){} } vreset(); vst.textContent=t('Llamada terminada.','Call ended.'); });
  $('smp-call-form').addEventListener('submit', function(e){
    e.preventDefault(); if(sent) return;
    var b=$('smp-csend'), msg=$('smp-cmsg');
    var leadId='lead-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
    var data={eventId:leadId,lang:lang,name:$('smp-name').value.trim(),phone:$('smp-phone').value.trim(),when:$('smp-when').value};
    if((data.phone.match(/\d/g)||[]).length<10){ msg.textContent=t('Escribe un teléfono válido (10 dígitos).','Please enter a valid phone (10 digits).'); return; }
    b.disabled=true; msg.textContent='';
    fetch('/api/callback',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)})
      .then(function(r){return r.json();})
      .then(function(d){ if(d&&d.ok){ sent=true; msg.textContent=lang==='es'?'¡Listo! Te llamamos muy pronto.':'Done! We\'ll call you back shortly.'; if(window.fbq) try{fbq('track','Lead',{},{eventID:leadId});}catch(e){} } else { b.disabled=false; msg.textContent=t('No se pudo enviar. Intenta de nuevo.','Could not send. Please try again.'); } })
      .catch(function(){ b.disabled=false; msg.textContent=t('Sin conexión. Intenta de nuevo.','Connection problem. Please try again.'); });
  });
})();
