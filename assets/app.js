'use strict';
const KEY='recepto_proofs_v2',OLD='recepto_proofs_v1';
const $=s=>document.querySelector(s);
let proofs=[];try{proofs=JSON.parse(localStorage.getItem(KEY)||localStorage.getItem(OLD)||'[]')}catch(e){proofs=[]}
proofs=proofs.map(normalize);
let failedFiles=[];
function normalize(p){return{id:p.id||uid(),fileName:p.fileName||'Screenshot',amount:(p.amount==null||p.amount==='')?null:Number(p.amount),currency:p.currency||'',date:p.date||'',txn:p.txn||'',name:p.name||'',type:mapType(p.type),text:p.text||'',img:p.img||'',hash:p.hash||'',sample:!!p.sample,added:p.added||new Date().toISOString()}}
function mapType(t){if(!t)return'Other';if(/jazz|easypaisa|wallet/i.test(t))return'Digital Wallet';if(/bank/i.test(t))return'Bank Transfer';if(/invoice/i.test(t))return'Invoice';if(/booking|ticket/i.test(t))return'Booking';if(/receipt/i.test(t))return'Receipt';return['Bank Transfer','Digital Wallet','Invoice','Receipt','Booking','Other'].includes(t)?t:'Other'}
function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,8)}
function save(){try{localStorage.setItem(KEY,JSON.stringify(proofs));return true}catch(e){setStatus('Storage is full. Export your cards, then delete some proofs and try again.');return false}}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function setStatus(m){const el=$('#status');if(el)el.textContent=m}
const CUR={PKR:'PKR',RS:'PKR',USD:'USD','$':'USD',EUR:'EUR','€':'EUR',GBP:'GBP','£':'GBP',INR:'INR','₹':'INR',AED:'AED',SAR:'SAR',CAD:'CAD',AUD:'AUD'};
function parseProof(text,fileName){
  const raw=String(text||''),t=raw.replace(/\s+/g,' ').trim();
  // amount: prefer labelled amounts, else largest plausible
  let amount=null,currency='';
  const labelled=[...t.matchAll(/(?:total|amount|paid|payment|sent|received|balance paid)[:\s]*(PKR|Rs\.?|USD|EUR|GBP|INR|AED|SAR|CAD|AUD|\$|€|£|₹)?\s?([0-9]{1,3}(?:,[0-9]{3})+(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?)/gi)];
  const all=[...t.matchAll(/(PKR|Rs\.?|USD|EUR|GBP|INR|AED|SAR|CAD|AUD|\$|€|£|₹)\s?([0-9]{1,3}(?:,[0-9]{3})+(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?)|([0-9]{1,3}(?:,[0-9]{3})+(?:\.[0-9]{1,2})?)/gi)];
  const pick=labelled.length?labelled[0]:null;
  if(pick){amount=parseFloat(pick[2].replace(/,/g,''));currency=CUR[(pick[1]||'').toUpperCase().replace('.','')]||''}
  else if(all.length){const sorted=all.map(m=>({v:parseFloat((m[2]||m[3]).replace(/,/g,'')),c:m[1]||''})).filter(x=>x.v>0&&x.v<1e9).sort((a,b)=>b.v-a.v);if(sorted.length){amount=sorted[0].v;currency=CUR[sorted[0].c.toUpperCase().replace('.','')]||''}}
  if(!currency){const cm=t.match(/\b(PKR|USD|EUR|GBP|INR|AED|SAR|CAD|AUD)\b/i);if(cm)currency=cm[1].toUpperCase()}
  const dateM=t.match(/\b(\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|\d{1,2}\s(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s\d{4}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s\d{1,2},?\s\d{4})\b/i);
  const txnM=t.match(/(?:txn|transaction(?:\s?id)?|reference|ref(?:erence)?\s?(?:no\.?|number)?|tid|booking\s?(?:id|code|ref))[:\s#]*([A-Z0-9][A-Z0-9\-]{5,})/i);
  let name='';const nameM=t.match(/(?:paid to|sent to|received from|receiver|sender|beneficiary|name)[:\s]+([A-Za-z][A-Za-z .]{2,34})/i);
  if(nameM)name=nameM[1].replace(/\b(amount|date|transaction|reference|total|on|via)\b.*$/i,'').trim();
  let type='Other';
  if(/jazzcash|easypaisa|wallet|mobile money/i.test(t))type='Digital Wallet';
  else if(/invoice|bill no|amount due/i.test(t))type='Invoice';
  else if(/booking|ticket|reservation|flight|hotel/i.test(t))type='Booking';
  else if(/bank|transfer|iban|account/i.test(t))type='Bank Transfer';
  else if(/receipt|paid|payment successful|transaction successful/i.test(t))type='Receipt';
  return{id:uid(),fileName,amount:(amount!=null&&isFinite(amount))?amount:null,currency,date:dateM?dateM[1]:'',txn:txnM?txnM[1]:'',name,type,text:t.slice(0,3000),img:'',hash:'',sample:false,added:new Date().toISOString()};
}
function hashText(s){let h=0;for(let i=0;i<s.length;i++){h=((h<<5)-h+s.charCodeAt(i))|0}return String(h)}
function loadImage(file){return new Promise((res,rej)=>{const img=new Image();const url=URL.createObjectURL(file);img.onload=()=>{URL.revokeObjectURL(url);res(img)};img.onerror=()=>{URL.revokeObjectURL(url);rej(new Error('unreadable'))};img.src=url})}
async function thumb(file){try{const img=await loadImage(file);const c=document.createElement('canvas');const s=Math.min(1,360/img.width);c.width=Math.max(1,img.width*s);c.height=Math.max(1,img.height*s);c.getContext('2d').drawImage(img,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.72)}catch(e){return''}}
async function ocrSource(file){ // upscale + grayscale/contrast for small or faint screenshots
  try{const img=await loadImage(file);if(img.width>=900)return file;
    const scale=Math.min(2.5,1400/Math.max(1,img.width));const c=document.createElement('canvas');c.width=img.width*scale;c.height=img.height*scale;
    const x=c.getContext('2d');x.filter='grayscale(1) contrast(1.25)';x.drawImage(img,0,0,c.width,c.height);return c;
  }catch(e){return file}}
async function processFiles(files){
  const bar=$('#progress'),fill=$('#progressFill');
  const images=[],bad=[];
  for(const f of files){if(f.type&&f.type.startsWith('image/'))images.push(f);else bad.push(f.name)}
  if(bad.length)showErrors(bad.map(n=>n+': not an image file — skipped.'),[]);
  if(!images.length){if(!bad.length)setStatus('Choose at least one image screenshot.');return}
  if(typeof Tesseract==='undefined'){setStatus('The OCR reader could not load. Check your connection, then retry — screenshots are still not uploaded.');showErrors(['OCR library did not load (it downloads once from a CDN).'],images);return}
  bar.style.display='block';let added=0,dupes=0;const errs=[],retry=[];
  for(let i=0;i<images.length;i++){const f=images[i];setStatus('Reading '+(i+1)+' of '+images.length+': '+f.name+' …');
    try{const src=await ocrSource(f);
      const [result,img]=await Promise.all([Tesseract.recognize(src,'eng',{logger:m=>{if(m.status==='recognizing text'&&fill)fill.style.width=Math.round(((i+m.progress)/images.length)*100)+'%'}}),thumb(f)]);
      const text=(result&&result.data&&result.data.text)||'';
      const p=parseProof(text,f.name);p.img=img;p.hash=hashText(f.name+'|'+f.size+'|'+text.slice(0,500));
      if(proofs.some(x=>x.hash&&x.hash===p.hash)){dupes++;continue}
      proofs.unshift(p);added++;save();render();
    }catch(e){errs.push(f.name+': could not be read. Try a clearer, larger screenshot.');retry.push(f)}
  }
  if(fill)fill.style.width='100%';
  setStatus('Done. '+added+' proof card'+(added===1?'':'s')+' added'+(dupes?', '+dupes+' duplicate'+(dupes===1?'':'s')+' skipped':'')+'. Saved in this browser only.');
  if(errs.length)showErrors(errs,retry);
  setTimeout(()=>{bar.style.display='none';if(fill)fill.style.width='0'},1400);
}
function showErrors(msgs,retry){failedFiles=retry||[];const box=$('#errors');if(!box)return;
  box.innerHTML='<strong>Some files need attention</strong><ul>'+msgs.map(m=>'<li>'+esc(m)+'</li>').join('')+'</ul>'+(failedFiles.length?'<button class="btn small" id="retryBtn" type="button">Retry failed files</button>':'');
  box.classList.add('show');const rb=$('#retryBtn');if(rb)rb.onclick=()=>{box.classList.remove('show');processFiles(failedFiles)}}
function sampleProof(){
  const c=document.createElement('canvas');c.width=420;c.height=560;const x=c.getContext('2d');
  x.fillStyle='#ffffff';x.fillRect(0,0,420,560);x.fillStyle='#0E1E42';x.fillRect(0,0,420,86);
  x.fillStyle='#F97316';x.font='bold 26px Arial';x.fillText('SAMPLE RECEIPT',28,52);
  x.fillStyle='#1B2432';x.font='20px Arial';
  const rows=[['Digital Wallet',''],['Paid to','Demo Customer'],['Amount','USD 125.00'],['Date','12 Jan 2026'],['Reference','DEMO-2026-001'],['Status','Successful (demo)']];
  rows.forEach((r,i)=>{x.fillStyle='#556173';x.font='16px Arial';x.fillText(r[0],28,140+i*62);x.fillStyle='#0E1E42';x.font='bold 21px Arial';x.fillText(r[1],28,168+i*62)});
  const p=parseProof('Digital Wallet Paid to Demo Customer Amount USD 125.00 Date 12 Jan 2026 Reference DEMO-2026-001','sample-receipt-demo.png');
  p.img=c.toDataURL('image/png');p.sample=true;p.hash='sample-'+Date.now();
  proofs.unshift(p);save();render();setStatus('Sample receipt added (demo data). Search “125” or “Demo” to see it found.');
}
function needsReview(p){return p.amount==null||!p.date||!p.name}
function fmtAmount(p){if(p.amount==null)return'Amount not detected — review';return(p.currency?p.currency+' ':'')+Number(p.amount).toLocaleString(undefined,{maximumFractionDigits:2})}
function filtered(){
  const q=($('#search')?.value||'').trim().toLowerCase(),type=$('#filterType')?.value||'All',cur=$('#filterCurrency')?.value||'All',sort=$('#sortBy')?.value||'new';
  let list=proofs.filter(p=>(type==='All'||p.type===type)&&(cur==='All'||(p.currency||'Unknown')===cur)&&(!q||[p.name,p.amount,p.currency,p.date,p.txn,p.type,p.fileName,p.text].join(' ').toLowerCase().includes(q.replace(/,/g,''))||[p.name,p.amount,p.date,p.txn].join(' ').toLowerCase().includes(q)));
  list=[...list];
  if(sort==='amount-desc')list.sort((a,b)=>(b.amount||0)-(a.amount||0));
  else if(sort==='amount-asc')list.sort((a,b)=>(a.amount??Infinity)-(b.amount??Infinity));
  else if(sort==='old')list.sort((a,b)=>new Date(a.added)-new Date(b.added));
  else if(sort==='date-desc')list.sort((a,b)=>(Date.parse(b.date)||0)-(Date.parse(a.date)||0));
  else list.sort((a,b)=>new Date(b.added)-new Date(a.added));
  return list;
}
function render(){
  const box=$('#proofs');if(!box)return;const list=filtered();
  $('#statCount').textContent=proofs.length;
  const totals={};proofs.forEach(p=>{if(p.amount!=null){const k=p.currency||'Unknown currency';totals[k]=(totals[k]||0)+p.amount}});
  const t=Object.entries(totals);
  $('#statTotal').textContent=t.length?t.map(([k,v])=>k+' '+v.toLocaleString(undefined,{maximumFractionDigits:2})).join(' · '):'—';
  $('#statReview').textContent=proofs.filter(needsReview).length;
  const curSel=$('#filterCurrency');if(curSel){const cur=curSel.value;const opts=['All',...new Set(proofs.map(p=>p.currency||'Unknown'))];
    curSel.innerHTML=opts.map(o=>'<option'+(o===cur?' selected':'')+'>'+esc(o)+'</option>').join('')}
  if(!proofs.length){box.innerHTML='<div class="empty"><h3>No proof cards yet</h3><p>Drop payment or receipt screenshots above, or try the sample receipt. Reading happens in your browser — screenshots are not uploaded.</p></div>';return}
  if(!list.length){box.innerHTML='<div class="empty"><h3>No cards match</h3><p>Try a different search, type or currency filter.</p></div>';return}
  box.innerHTML=list.map(p=>'<article class="card proof">'+(p.img?'<img class="shot-img" loading="lazy" src="'+p.img+'" alt="Original screenshot for '+esc(p.fileName)+'">':'<div class="thumb" aria-hidden="true">R</div>')
    +'<div style="flex:1;min-width:0"><span class="tag">'+esc(p.type)+'</span> '+(p.sample?'<span class="tag">Demo sample</span> ':'')+(needsReview(p)?'<span class="tag review">Needs review</span>':'<span class="tag ok">Complete</span>')
    +'<div class="amount">'+esc(fmtAmount(p))+'</div><div class="meta">'
    +(p.name?'Name: '+esc(p.name)+'<br>':'Name: <em>not detected</em><br>')
    +(p.date?'Date: '+esc(p.date)+'<br>':'Date: <em>not detected</em><br>')
    +(p.txn?'Reference: '+esc(p.txn)+'<br>':'')
    +'File: '+esc(p.fileName)+' · Added '+new Date(p.added).toLocaleDateString()+'</div>'
    +'<div class="actions no-print"><button class="btn ghost small" type="button" data-act="view" data-id="'+p.id+'">View / Edit</button>'
    +'<button class="btn danger small" type="button" data-act="del" data-id="'+p.id+'">Delete</button></div></div></article>').join('');
  box.querySelectorAll('button[data-act]').forEach(b=>b.onclick=()=>{if(b.dataset.act==='del')deleteProof(b.dataset.id);else openDetail(b.dataset.id)});
}
function deleteProof(id){const p=proofs.find(x=>x.id===id);if(p&&confirm('Delete this proof card ('+fmtAmount(p)+')? This cannot be undone.')){proofs=proofs.filter(x=>x.id!==id);save();render();setStatus('Proof card deleted.')}}
function openDetail(id){const p=proofs.find(x=>x.id===id);const d=$('#detail');if(!p||!d)return;
  $('#dTitle').textContent=p.sample?'Demo sample proof':'Proof card';
  const img=$('#dImg');if(p.img){img.src=p.img;img.style.display='block';img.alt='Original screenshot for '+p.fileName}else img.style.display='none';
  $('#dType').value=p.type;$('#dAmount').value=p.amount??'';$('#dCurrency').value=p.currency||'';$('#dName').value=p.name||'';$('#dDate').value=p.date||'';$('#dTxn').value=p.txn||'';
  $('#dText').textContent=p.text||'No text was detected in this screenshot.';
  d.dataset.id=id;if(typeof d.showModal==='function')d.showModal();else d.setAttribute('open','');
}
document.addEventListener('DOMContentLoaded',()=>{
  const drop=$('#drop'),input=$('#files');
  if(drop&&input){const open=()=>input.click();drop.addEventListener('click',e=>{if(e.target.closest('button'))return;open()});
    drop.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open()}});
    ['dragover','dragenter'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.add('over')}));
    ['dragleave','drop'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.remove('over')}));
    drop.addEventListener('drop',e=>processFiles([...e.dataTransfer.files]));
    input.addEventListener('change',()=>{processFiles([...input.files]);input.value=''})}
  const sample=$('#sampleBtn');if(sample)sample.onclick=e=>{e.stopPropagation();sampleProof()};
  ['search','filterType','filterCurrency','sortBy'].forEach(id=>{const el=document.getElementById(id);if(el){el.addEventListener('input',render);el.addEventListener('change',render)}});
  const ex=$('#exportBtn');if(ex)ex.onclick=()=>window.print();
  const cl=$('#clearBtn');if(cl)cl.onclick=()=>{if(proofs.length&&confirm('Delete all '+proofs.length+' proof cards from this browser? Export first if you need records.')){proofs=[];save();render();setStatus('All proof cards deleted from this browser.')}};
  const form=$('#detailForm');if(form)form.addEventListener('submit',e=>{e.preventDefault();const d=$('#detail');const p=proofs.find(x=>x.id===d.dataset.id);if(!p)return;
    p.type=$('#dType').value;const a=$('#dAmount').value.trim();p.amount=a===''?null:Number(a.replace(/,/g,''));if(p.amount!=null&&!isFinite(p.amount))p.amount=null;
    p.currency=$('#dCurrency').value.trim().toUpperCase().slice(0,8);p.name=$('#dName').value.trim();p.date=$('#dDate').value.trim();p.txn=$('#dTxn').value.trim();
    save();render();d.close();setStatus('Proof card updated.')});
  const dc=$('#detailClose');if(dc)dc.onclick=()=>$('#detail').close();
  render();
});
if(typeof module!=='undefined')module.exports={parseProof,mapType,needsReview};
