(()=>{
const I=window.LaSCII18n,btn=document.querySelector('.copy-email'),fb=document.querySelector('.copy-feedback');if(!btn||!fb)return;
const status=(success)=>{fb.textContent=success?I.t('E-mail copiado.','Email address copied.'):I.t('Não foi possível copiar. Selecione o endereço de e-mail acima.','Copy unavailable. Select the email address above.')};
btn.addEventListener('click',async()=>{try{if(!navigator.clipboard?.writeText)throw Error('clipboard unavailable');await navigator.clipboard.writeText(btn.dataset.email);status(true)}catch(e){status(false)}});
window.addEventListener('lasci-language',()=>{fb.textContent=''});
})();
