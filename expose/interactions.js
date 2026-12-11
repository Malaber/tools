export function attachGallery(root){
 const dialog=root.querySelector('.lightbox');
 if(!dialog||typeof dialog.showModal!=='function')return;
 const links=[...root.querySelectorAll('[data-photo]')];
 const image=dialog.querySelector('img');
 const caption=dialog.querySelector('p');
 const count=dialog.querySelector('[data-photo-count]');
 let current=0;
 function show(index){
  current=(index+links.length)%links.length;
  const link=links[current];
  image.src=link.href;
  image.alt=link.querySelector('img').alt;
  caption.textContent=image.alt;
  count.textContent=(current+1)+' / '+links.length;
 }
 for(const [index,link] of links.entries()){
  link.addEventListener('click',event=>{
   if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
   event.preventDefault();
   show(index);
   dialog.showModal();
  });
 }
 dialog.querySelector('[data-previous]').onclick=()=>show(current-1);
 dialog.querySelector('[data-next]').onclick=()=>show(current+1);
 dialog.addEventListener('keydown',event=>{
  if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight')return;
  event.preventDefault();
  show(current+(event.key==='ArrowRight'?1:-1));
 });
}

export function attachPublishedPage(root){
 const print=root.querySelector('[data-print]');
 print.addEventListener('click',async()=>{
  await Promise.allSettled([...root.querySelectorAll('.summary img')].map(photo=>photo.decode()));
  window.print();
 });
 const cover=root.querySelector('.online .cover');
 if(!cover?.querySelector('.photo'))return;

 const motion=window.matchMedia('(prefers-reduced-motion: no-preference)');
 let frame=0;
 function update(){
  frame=0;
  if(!motion.matches)return;
  const rect=cover.getBoundingClientRect();
  const offset=Math.min(16,Math.max(0,-rect.top*.08));
  cover.style.setProperty('--parallax-offset',offset+'px');
 }
 function requestUpdate(){
  if(!frame)frame=requestAnimationFrame(update);
 }
 function sync(){
  if(motion.matches){
   window.addEventListener('scroll',requestUpdate,{passive:true});
   window.addEventListener('resize',requestUpdate);
   requestUpdate();
  }else{
   window.removeEventListener('scroll',requestUpdate);
   window.removeEventListener('resize',requestUpdate);
   cover.style.removeProperty('--parallax-offset');
  }
 }
 motion.addEventListener('change',sync);
 sync();
}
