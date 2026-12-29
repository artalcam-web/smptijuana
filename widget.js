/* SMP Tijuana: floating buttons, all three the same size.
   WhatsApp: +1 858 242 4580. Calls: +1 619 775 3133 (Sofía answers calls).
   Text message (SMS): +1 (619) 775-3133, answered by the assistant (functions/api/telnyx/sms.js).
   No button opens the text assistant (the chat stays only as the WhatsApp bot behind 858). */
(function(){
  if (window.__smpWidget) return; window.__smpWidget = true;
  var ES = /^es/i.test(navigator.language || '');
  function t(es, en){ return ES ? es : en; }
  var msg = encodeURIComponent(t('Hola, quiero información sobre micropigmentación capilar (SMP).', "Hi! I'd like info about scalp micropigmentation (SMP)."));
  var WA = 'https://wa.me/18582424580?text=' + msg;
  var SMS = 'sms:+16197753133?&body=' + msg;
  var TEL = 'tel:+16197753133';

  var css = ''
  + '#smp-fabs{position:fixed;right:16px;bottom:calc(16px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:12px;z-index:9990;}'
  + '#smp-fabs a{width:56px;height:56px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#fff;text-decoration:none;box-shadow:0 6px 18px rgba(0,0,0,.3);}'
  + '#smp-fabs svg{width:28px;height:28px;}'
  + '#smp-fabs .f-wa{background:#25D366;}#smp-fabs .f-sms{background:#007AFF;}#smp-fabs .f-tel{background:#C9A84C;}'
  + '.wa-float{display:none!important;}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var I_WA = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M17.5 14.4c-.3-.1-1.8-.9-2-1-.3-.1-.5-.1-.7.1-.2.3-.8 1-.9 1.2-.2.2-.3.2-.6.1-.3-.1-1.3-.5-2.4-1.5-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.5.1-.6l.4-.5c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.1.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.8-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.1-.3-.2-.6-.3zM12 21.8c-1.8 0-3.5-.5-5-1.4l-.4-.2-3.7 1 1-3.6-.2-.4A9.8 9.8 0 1 1 12 21.8zm8.4-18.2A11.8 11.8 0 0 0 1.7 17.8L0 24l6.3-1.7A11.8 11.8 0 0 0 23.8 12c0-3.2-1.2-6.1-3.4-8.4z"/></svg>';
  var I_SMS = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M20 2H4a2 2 0 0 0-2 2v18l4-4h14a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2zM8 11.2a1.2 1.2 0 1 1 0-2.4 1.2 1.2 0 0 1 0 2.4zm4 0a1.2 1.2 0 1 1 0-2.4 1.2 1.2 0 0 1 0 2.4zm4 0a1.2 1.2 0 1 1 0-2.4 1.2 1.2 0 0 1 0 2.4z"/></svg>';
  var I_TEL = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1l-2.3 2.2z"/></svg>';

  var fabs = document.createElement('div'); fabs.id = 'smp-fabs';
  fabs.innerHTML = ''
  + '<a class="f-wa" href="' + WA + '" target="_blank" rel="noopener" aria-label="WhatsApp">' + I_WA + '</a>'
  + '<a class="f-sms" href="' + SMS + '" aria-label="' + t('Mensaje de texto','Text message') + '">' + I_SMS + '</a>'
  + '<a class="f-tel" href="' + TEL + '" aria-label="' + t('Llamar','Call') + '">' + I_TEL + '</a>';
  document.body.appendChild(fabs);

  // Meta "Contact" + Google Ads conversion on every WhatsApp, text or call click (floating or in the page).
  function track(method){
    try { if (window.fbq) fbq('track','Contact',{method:method}); } catch(e){}
    try { if (window.gtag) { gtag('event','conversion',{send_to:'AW-18258110551/YiQwCNey8MIcENfQkoJE',value:1.0,currency:'MXN'}); gtag('event', method+'_click'); } } catch(e){}
  }
  document.addEventListener('click', function(e){
    var a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
    var h = a.getAttribute('href') || '';
    if (/^https:\/\/wa\.me\//.test(h)) track('whatsapp');
    else if (/^sms:/.test(h)) track('sms');
    else if (/^tel:/.test(h)) track('call');
  }, true);
})();
