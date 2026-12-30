const KEY='recepto_proofs_v1';
const $=s=>document.querySelector(s);
let proofs=[];try{proofs=JSON.parse(localStorage.getItem(KEY)||'[]')}catch(e){proofs=[]}
function save(){try{localStorage.setItem(KEY,JSON.stringify(proofs))}catch(e){alert('Storage full. Delete some proofs or export first.')}}
function esc(s){return String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function parseProof(text,fileName){
  const t=text.replace(/\s+/g,' ');
  const amounts=[...t.matchAll(/(?:PKR|Rs\.?|USD|\$|€|£)?\s?([0-9]{1,3}(?:,[0-9]{3})+(?:\.[0-9]{1,2})?|[0-9]+\.[0-9]{2}|[0-9]{3,})/gi)].map(m=>parseFloat(m[1].replace(/,/g,''))).filter(n=>n>0&&n<100000000);
  const amount=amounts.length?Math.max(...amounts):null;
  const dateM=t.match(/\b(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2}|\d{1,2}\s(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s\d{4})\b/i);
  const txnM=t.match(/(?:txn|transaction|reference|ref|id|tid)[:\s#]*([A-Z0-9\-]{6,})/i);
  const nameM=t.match(/(?:to|from|name|receiver|sender)[:\s]+([A-Z][A-Za-z ]{2,30})/);
  let type='Receipt';
  if(/jazzcash/i.test(t))type='JazzCash';else if(/easypaisa/i.test(t))type='Easypaisa';
  else if(/bank|transfer|iban/i.test(t))type='Bank Transfer';else if(/booking|ticket/i.test(t))type='Booking';
  else if(/invoice/i.test(t))type='Invoice';
  return{id:Date.now()+Math.random().toString(36).slice(2,7),fileName,amount,date:dateM?dateM[1]:'',txn:txnM?txnM[1]:'',name:nameM?nameM[1].trim():'',type,text:t.slice(0,2000),added:new Date().toISOString()};
}
function thumb(file){return new Promise(res=>{const img=new Image();img.onload=()=>{const c=document.createElement('canvas');const s=Math.min(1,320/img.width);c.width=img.width*s;c.height=img.height*s;c.getContext('2d').drawImage(img,0,0,c.width,c.height);res(c.toDataURL('image/jpeg',.72))};img.onerror=()=>res('');img.src=URL.createObjectURL(file)})}
async function processFiles(files){
  const bar=$('#progress'),fill=$('#progressFill'),status=$('#status');
  if(!files.length)return;
  bar.style.display='block';
  for(let i=0;i<files.length;i++){
    const f=files[i];status.textContent=`Reading ${i+1} of ${files.length}: ${f.name} …`;
    try{
      const [result,img]=await Promise.all([Tesseract.recognize(f,'eng',{logger:m=>{if(m.status==='recognizing text')fill.style.width=Math.round(((i+m.progress)/files.length)*100)+'%'}}),thumb(f)]);
      const p=parseProof(result.data.text||'',f.name);p.img=img;proofs.unshift(p);save();render();
    }catch(e){status.textContent='Could not read '+f.name+'. Try a clearer screenshot.'}
  }
  fill.style.width='100%';status.textContent='Done. Your proof cards are saved in this browser.';
  setTimeout(()=>{bar.style.display='none';fill.style.width='0'},1200);
}
function filtered(){
  const q=($('#search')?.value||'').toLowerCase(),type=$('#filterType')?.value||'All',sort=$('#sortBy')?.value||'new';
  let list=proofs.filter(p=>(type==='All'||p.type===type)&&(!q||JSON.stringify(p).toLowerCase().includes(q)));
  if(sort==='amount-desc')list.sort((a,b)=>(b.amount||0)-(a.amount||0));
  if(sort==='amount-asc')list.sort((a,b)=>(a.amount||0)-(b.amount||0));
  if(sort==='old')list.reverse();
  return list;
}
function render(){
  const box=$('#proofs');if(!box)return;
  const list=filtered();
  $('#statCount').textContent=proofs.length;
  $('#statTotal').textContent=proofs.reduce((s,p)=>s+(p.amount||0),0).toLocaleString();
  $('#statTypes').textContent=new Set(proofs.map(p=>p.type)).size;
  if(!list.length){box.innerHTML='<div class="empty"><div class="big-icon">▤</div><h3>No proof cards yet</h3><p>Drop payment or receipt screenshots above. Recepto reads them in your browser — nothing is uploaded.</p></div>';return}
  box.innerHTML=list.map(p=>`<article class="card proof">
    ${p.img?`<img src="${p.img}" alt="Receipt screenshot">`:''}
    <div style="flex:1"><span class="tag">${esc(p.type)}</span>
    <div class="amount">${p.amount!=null?p.amount.toLocaleString():'Amount not detected'}</div>
    <div class="meta">${p.name?'Name: '+esc(p.name)+'<br>':''}${p.date?'Date: '+esc(p.date)+'<br>':''}${p.txn?'Transaction: '+esc(p.txn)+'<br>':''}File: ${esc(p.fileName)} · Added ${new Date(p.added).toLocaleDateString()}</div>
    <details><summary>Text read from screenshot</summary><p class="meta">${esc(p.text)||'No text detected.'}</p></details>
    <p><button class="btn ghost small" onclick="editProof('${p.id}')">Edit amount/name</button>
    <button class="btn ghost small" onclick="deleteProof('${p.id}')">Delete</button></p></div></article>`).join('');
}
window.deleteProof=id=>{if(confirm('Delete this proof card?')){proofs=proofs.filter(p=>p.id!==id);save();render()}};
window.editProof=id=>{const p=proofs.find(x=>x.id===id);if(!p)return;const a=prompt('Amount',p.amount??'');if(a!==null)p.amount=parseFloat(a.replace(/,/g,''))||null;const n=prompt('Name',p.name||'');if(n!==null)p.name=n;save();render()};
document.addEventListener('DOMContentLoaded',()=>{
  const drop=$('#drop'),input=$('#files');
  if(drop){drop.onclick=()=>input.click();drop.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();input.click()}};
    drop.ondragover=e=>{e.preventDefault();drop.classList.add('over')};
    drop.ondragleave=()=>drop.classList.remove('over');
    drop.ondrop=e=>{e.preventDefault();drop.classList.remove('over');processFiles([...e.dataTransfer.files].filter(f=>f.type.startsWith('image/')))};
    input.onchange=()=>processFiles([...input.files]);}
  ['search','filterType','sortBy'].forEach(id=>{const el=document.getElementById(id);if(el)el.addEventListener('input',render)});
  const ex=$('#exportBtn');if(ex)ex.onclick=()=>window.print();
  const cl=$('#clearBtn');if(cl)cl.onclick=()=>{if(confirm('Delete all proof cards from this browser?')){proofs=[];save();render()}};
  render();
});
