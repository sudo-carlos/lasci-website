(()=>{
const btn=document.querySelector('.copy-email'),fb=document.querySelector('.copy-feedback');if(!btn||!fb)return;
const status=(success)=>{let en=document.documentElement.lang==='en';fb.textContent=success?(en?'Email address copied.':'E-mail copiado.'):(en?'Copy unavailable. Select the email address above.':'Não foi possível copiar. Selecione o endereço de e-mail acima.')};
btn.addEventListener('click',async()=>{try{if(!navigator.clipboard?.writeText)throw Error('clipboard unavailable');await navigator.clipboard.writeText(btn.dataset.email);status(true)}catch(e){status(false)}});
window.addEventListener('lasci-language',()=>{fb.textContent=''});
})();
