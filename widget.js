/* SMP Tijuana: WhatsApp (botón verde), chat con IA (botón azul marino) y llamada (botón azul).
   Número del SMP: +1 858 242 4580 (llamadas con Sofía y WhatsApp). */
(function(){
  if (window.__smpWidget) return; window.__smpWidget = true;
  var ES = /^es/i.test(navigator.language || '');
  var SMP_NUM = '18582424580';
  var MOBILE = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') || (window.matchMedia && matchMedia('(pointer:coarse)').matches);
  function t(es, en){ return ES ? es : en; }

  var css = ''
  + '.smp-fab{position:fixed;right:20px;width:58px;height:58px;border-radius:50%;border:none;cursor:pointer;color:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 8px 20px rgba(0,0,0,.3);z-index:9990;}'
  + '.smp-fab svg{width:1.6rem;height:1.6rem;}'
  + '#smp-wa-fab{bottom:20px;background:#25D366;text-decoration:none;}#smp-chat-fab{bottom:90px;background:#0F1B2D;color:#C9A84C;}'
  + '#smp-call-fab{bottom:160px;background:#1e88e5;}'
  + '.smp-box{position:fixed;display:none;flex-direction:column;overflow:hidden;background:#fff;font:15px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:#1a1a1a;z-index:9995;}'
  + '.smp-box.open{display:flex;}'
  + '#smp-chat{inset:0;width:100%;height:100vh;height:100dvh;z-index:10000;}'
  + '#smp-call{bottom:230px;right:20px;width:min(360px,calc(100vw - 32px));max-height:calc(100vh - 190px);border-radius:16px;box-shadow:0 20px 50px rgba(0,0,0,.3);}'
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
  + 'body.smp-full{overflow:hidden;}body.smp-full .smp-fab,body.smp-full #smp-ctoast{display:none;}'
  + '#smp-fabs{position:fixed;inset:0;width:100vw;height:100vh;height:100dvh;margin:0;padding:0;border:0;background:transparent;overflow:visible;pointer-events:none;z-index:9989;color-scheme:light;}'
  + '#smp-fabs .smp-fab,#smp-fabs #smp-ctoast{pointer-events:auto;}'
  + '.smp-fab{bottom:calc(20px + env(safe-area-inset-bottom));}#smp-chat-fab{bottom:calc(90px + env(safe-area-inset-bottom));}#smp-call-fab{bottom:calc(160px + env(safe-area-inset-bottom));}'
  + '#smp-chat[popover]{margin:0;padding:0;border:0;max-width:none;max-height:none;}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var chatIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>';
  var phoneIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 4h3l1.5 4-2 1.3a12 12 0 0 0 5.7 5.7l1.3-2 4 1.5v3a2 2 0 0 1-2.2 2A17 17 0 0 1 4.5 6.2 2 2 0 0 1 6.5 4z"/></svg>';
  var waIcon = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M17.5 14.4c-.3-.1-1.8-.9-2-1-.3-.1-.5-.1-.7.1-.2.3-.8 1-.9 1.2-.2.2-.3.2-.6.1-.3-.1-1.3-.5-2.4-1.5-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.5.1-.6l.4-.5c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.1.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.8-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.1-.3-.2-.6-.3zM12 21.8c-1.8 0-3.5-.5-5-1.4l-.4-.2-3.7 1 1-3.6-.2-.4A9.8 9.8 0 1 1 12 21.8zm8.4-18.2A11.8 11.8 0 0 0 1.7 17.8L0 24l6.3-1.7A11.8 11.8 0 0 0 23.8 12c0-3.2-1.2-6.1-3.4-8.4z"/></svg>';
  var waText = encodeURIComponent(t('Hola, quiero informaci\u00f3n sobre micropigmentaci\u00f3n capilar (SMP).','Hi, I would like information about scalp micropigmentation (SMP).'));
  var wrap = document.createElement('div');
  wrap.innerHTML = ''
  + '<button class="smp-fab" id="smp-call-fab" aria-label="Call">' + phoneIcon + '</button>'
  + '<button class="smp-fab" id="smp-chat-fab" aria-label="Chat">' + chatIcon + '</button>'
  + '<a class="smp-fab" id="smp-wa-fab" href="https://wa.me/' + SMP_NUM + '?text=' + waText + '" target="_blank" rel="noopener" aria-label="WhatsApp">' + waIcon + '</a>'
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
  /* Capa superior (popover): los botones flotan aunque el iPhone o una extensión de modo oscuro apliquen filtros a la página */
  var canTop = typeof HTMLElement!=='undefined' && HTMLElement.prototype.hasOwnProperty('showPopover');
  function toTop(el){ if(!canTop) return; try{ el.setAttribute('popover','manual'); el.showPopover(); }catch(e){} }
  function offTop(el){ if(!canTop) return; try{ el.hidePopover(); }catch(e){} }
  var fabs=document.createElement('div'); fabs.id='smp-fabs';
  fabs.appendChild($('smp-call-fab')); fabs.appendChild($('smp-chat-fab')); fabs.appendChild($('smp-wa-fab'));
  document.body.appendChild(fabs);
  toTop(fabs);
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
    box.classList.add('open'); document.body.classList.add('smp-full'); offTop(fabs); toTop(box);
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
  $('smp-wa-fab').addEventListener('click', function(){ track('whatsapp'); });
  $('smp-chat-close').addEventListener('click', function(){ offTop(box); box.classList.remove('open'); document.body.classList.remove('smp-full'); toTop(fabs); });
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
  var lang=ES?'es':'en';
  /* Botón azul: inicia la llamada directo (solo pide permiso de micrófono si hace falta) */
  var fab=$('smp-call-fab'), vcall=null, calling=false;
  var toast=document.createElement('div'); toast.id='smp-ctoast';
  toast.style.cssText='position:fixed;right:88px;bottom:166px;background:#1e88e5;color:#fff;padding:8px 14px;border-radius:999px;font:600 14px/1.3 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;box-shadow:0 6px 16px rgba(0,0,0,.25);z-index:9991;display:none;max-width:calc(100vw - 120px);';
  fabs.appendChild(toast);
  var hangIcon='<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 9c-1.6 0-3.15.25-4.6.72v3.1c0 .39-.23.74-.56.9-.98.49-1.87 1.12-2.66 1.85-.18.18-.43.28-.7.28-.28 0-.53-.11-.71-.29L.29 13.08a.996.996 0 0 1 0-1.41C3.34 8.78 7.46 7 12 7s8.66 1.78 11.71 4.67c.18.18.29.43.29.71 0 .28-.11.53-.29.71l-2.48 2.48c-.18.18-.43.29-.71.29-.27 0-.52-.11-.7-.28a11.3 11.3 0 0 0-2.67-1.85.996.996 0 0 1-.56-.9v-3.1A15.4 15.4 0 0 0 12 9z"/></svg>';
  function say(txt, ms){ toast.textContent=txt; toast.style.display=txt?'':'none'; if(ms) setTimeout(function(){ if(toast.textContent===txt) toast.style.display='none'; }, ms); }
  function setLive(on){ calling=on; fab.innerHTML=on?hangIcon:phoneIcon; fab.style.background=on?'#e53935':''; fab.setAttribute('aria-label', on?'Hang up':'Call'); }
  function endCall(msg){ if(vcall){ try{vcall.end();}catch(e){} } vcall=null; setLive(false); say(msg||'', 4000); }
  /* Sonido de teléfono: timbre mexicano (425 Hz) y filtro de auricular (300–3400 Hz) */
  var actx=null, ringing=false, ringTimer=null, fxNodes=[];
  function ac(){ if(!actx){ var C=window.AudioContext||window.webkitAudioContext; if(C) actx=new C(); } if(actx&&actx.state==='suspended') actx.resume(); return actx; }
  function ringOnce(){
    var c=ac(); if(!c) return;
    var o=c.createOscillator(), g=c.createGain(), now=c.currentTime;
    o.frequency.value=425; o.type='sine'; o.connect(g); g.connect(c.destination);
    g.gain.setValueAtTime(0,now); g.gain.linearRampToValueAtTime(0.18,now+0.03);
    g.gain.setValueAtTime(0.18,now+1.1); g.gain.linearRampToValueAtTime(0,now+1.15);
    o.start(now); o.stop(now+1.2);
  }
  function click(){ var c=ac(); if(!c) return; var n=c.createBufferSource(), b=c.createBuffer(1,c.sampleRate*0.04,c.sampleRate), d=b.getChannelData(0); for(var i=0;i<d.length;i++) d[i]=(Math.random()*2-1)*(1-i/d.length)*0.5; n.buffer=b; n.connect(c.destination); n.start(); }
  function startRing(){ ringing=true; ringOnce(); ringTimer=setInterval(function(){ if(ringing) ringOnce(); }, 3200); }
  function stopRing(){ ringing=false; clearInterval(ringTimer); }
  // Pasa el audio de la asistente por un filtro de línea telefónica.
  var srcDesc=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'srcObject');
  if(srcDesc&&srcDesc.set){
    Object.defineProperty(HTMLMediaElement.prototype,'srcObject',{configurable:true,enumerable:srcDesc.enumerable,
      get:function(){ return srcDesc.get.call(this); },
      set:function(v){ srcDesc.set.call(this,v); try{ if(calling&&v&&v.getAudioTracks&&v.getAudioTracks().length) phoneFx(this,v); }catch(e){} }});
  }
  function phoneFx(el, stream){
    var c=ac(); if(!c) return;
    var src=c.createMediaStreamSource(stream);
    var hp=c.createBiquadFilter(); hp.type='highpass'; hp.frequency.value=320; hp.Q.value=0.8;
    var lp=c.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=3300; lp.Q.value=0.9;
    var pk=c.createBiquadFilter(); pk.type='peaking'; pk.frequency.value=1500; pk.gain.value=4; pk.Q.value=1;
    var comp=c.createDynamicsCompressor(); comp.threshold.value=-24; comp.ratio.value=4;
    var g=c.createGain(); g.gain.value=1.4;
    src.connect(hp); hp.connect(lp); lp.connect(pk); pk.connect(comp); comp.connect(g); g.connect(c.destination);
    fxNodes.push(src,g);
    // El elemento sigue reproduciendo (necesario para WebRTC) pero en silencio; si el filtro no arranca, se deja el audio normal.
    setTimeout(function(){ if(c.state==='running'){ el.muted=true; } else { try{ g.disconnect(); }catch(e){} } }, 150);
  }
  function clearFx(){ fxNodes.forEach(function(n){ try{ n.disconnect(); }catch(e){} }); fxNodes=[]; }

  fab.addEventListener('click', function(){
    // En celular, el botón azul marca directo al número del SMP (contesta Sofía), sin pedir micrófono.
    if(MOBILE && !calling){ track('call'); location.href='tel:+' + SMP_NUM; return; }
    if(calling){ stopRing(); clearFx(); endCall(t('Llamada terminada. ¡Gracias!','Call ended. Thank you!')); return; }
    track('call'); setLive(true); ac(); say(t('Llamando…','Calling…'));
    var sdk=import('https://cdn.jsdelivr.net/npm/retell-client-js-sdk@3.0.4/+esm');
    var mic=(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia)?navigator.mediaDevices.getUserMedia({audio:true}):Promise.resolve(null);
    mic.then(function(st){
      if(st) st.getTracks().forEach(function(x){ x.stop(); });
      if(!calling) return;
      startRing();
      var started=Date.now();
      // Conectar después del primer timbre; la asistente contesta al terminar el segundo o tercero.
      setTimeout(function(){
        if(!calling) return;
        sdk.then(function(m){
          if(!calling) return;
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
            onStatus:function(st){ if(st==='live'){ var wait=0; setTimeout(function(){ stopRing(); click(); say(t('En llamada · toca el botón rojo para colgar','On the call · tap the red button to hang up')); }, wait); } },
            onEnd:function(){ stopRing(); clearFx(); endCall(t('Llamada terminada. ¡Gracias!','Call ended. Thank you!')); },
            onError:function(){ stopRing(); clearFx(); endCall(t('No se pudo conectar. Intenta de nuevo o usa el chat.','Could not connect. Try again or use the chat.')); }
          }});
        }).catch(function(){ stopRing(); endCall(t('No se pudo iniciar la llamada. Usa el chat.','Could not start the call. Please use the chat.')); });
      }, 2600);
    }).catch(function(){ endCall(t('Necesitamos permiso del micrófono para la llamada.','We need microphone permission for the call.')); });
  });

})();
