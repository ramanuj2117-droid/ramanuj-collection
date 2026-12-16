export function initBilling({db,isAdmin,products}) {
 const $=id=>document.getElementById(id);
 const form=$('billForm'), rows=$('billRows'), status=$('billStatus');
 let current=null, busy=false;
 const money=n=>'₹'+Number(n).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
 function field(label,type,attrs={}){const l=document.createElement('label');l.textContent=label;const i=document.createElement('input');i.type=type;Object.assign(i,attrs);l.append(i);return [l,i]}
 function addRow(){if(rows.children.length>=50)return;const r=document.createElement('div');r.className='billRow';
 const pick=document.createElement('select');pick.setAttribute('aria-label','Catalogue product');pick.append(new Option('Manual item',''));
 for(const p of products().filter(p=>p.active))pick.append(new Option('RC-'+p.id+' · '+p.gender+' · '+money(p.price),String(p.id)));
 const [nl,n]=field('Item','text',{required:true,maxLength:100,placeholder:'e.g. Shirt'});
 const [ql,q]=field('Qty','number',{required:true,min:'1',max:'999',step:'1',value:'1'});
 const [pl,p]=field('Price ₹','number',{required:true,min:'0.01',max:'1000000',step:'0.01'});
 n.className='billItem';q.className='billQty';p.className='billPrice';
 pick.onchange=()=>{const item=products().find(x=>String(x.id)===pick.value);if(item){n.value='RC-'+item.id+' '+item.gender;p.value=item.price;calculate()}};
 const remove=document.createElement('button');remove.type='button';remove.textContent='Remove';remove.onclick=()=>{if(rows.children.length>1)r.remove();calculate()};
 r.append(pick,nl,ql,pl,remove);rows.append(r);calculate();}
 function calculate(){let subtotal=0;for(const r of rows.children)subtotal+=Math.round(Number(r.querySelector('.billPrice').value)*100)*Number(r.querySelector('.billQty').value);const discount=Math.round(Number($('billDiscount').value)*100);$('billTotal').textContent='Total: '+money(Math.max(0,subtotal-discount)/100);return {subtotal,discount}}
 function receipt(b){return ['RAMANUJ COLLECTION','Ashwi BK, Sangamner','SALES RECEIPT #RC-B'+b.id,new Date(b.created_at).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'}),b.customer_name?'Customer: '+b.customer_name:'',...b.items.map(i=>i.name+' × '+i.qty+' @ '+money(i.price)+' = '+money(i.amount)),'Subtotal: '+money(b.subtotal),'Discount: '+money(b.discount),'TOTAL: '+money(b.total),'Payment: '+b.payment,'Thank you for shopping with us!'].filter(Boolean).join('\n')}
 function show(b){current=b;$('billText').textContent=receipt(b);$('billReceipt').hidden=false;$('billSend').disabled=false;form.hidden=true}
 function reset(){current=null;form.reset();rows.replaceChildren();addRow();form.hidden=false;$('billReceipt').hidden=true;$('billText').textContent='';status.textContent=''}
 async function history(){if(!db||!isAdmin())return;const out=$('billHistory');out.replaceChildren();const r=await db.from('bills').select('*').order('id',{ascending:false}).limit(30);if(r.error){status.textContent=r.error.message;return}if(!r.data.length){out.textContent='No bills yet.';return}for(const b of r.data){const el=document.createElement('div');el.className='billHistoryRow';const label=document.createElement('span');label.textContent='RC-B'+b.id+' · '+money(b.total)+' · '+new Date(b.created_at).toLocaleDateString('en-IN');const button=document.createElement('button');button.type='button';button.textContent='View receipt';button.onclick=()=>show(b);el.append(label,button);out.append(el)}}
 form.addEventListener('input',calculate);
 $('billAdd').onclick=addRow;
 $('billRefresh').onclick=history;
 $('billNew').onclick=reset;
 $('billSend').onclick=()=>{if(!isAdmin()||!current)return;window.open('https://wa.me/91'+current.customer_phone+'?text='+encodeURIComponent(receipt(current)),'_blank','noopener,noreferrer')};
 $('billPrint').onclick=()=>{if(!current||!isAdmin())return;document.body.classList.add('printBill');window.print();document.body.classList.remove('printBill')};
 form.onsubmit=async e=>{e.preventDefault();if(!db||!isAdmin()||busy)return;const {subtotal,discount}=calculate();const phone=$('billPhone').value.trim();if(!/^[6-9]\d{9}$/.test(phone)||!Number.isSafeInteger(subtotal)||subtotal<=0||discount<0||discount>subtotal)return status.textContent='Check mobile, prices, quantities and discount.';
 const items=[...rows.children].map(r=>{const name=r.querySelector('.billItem').value.trim(),qty=Number(r.querySelector('.billQty').value),cents=Math.round(Number(r.querySelector('.billPrice').value)*100);return {name,qty,price:cents/100,amount:cents*qty/100}});
 if(items.some(i=>!i.name||!Number.isInteger(i.qty)||i.qty<1||i.qty>999||i.price<=0||i.price>1000000))return status.textContent='Check item details.';
 busy=true;$('billSave').disabled=true;try{const r=await db.from('bills').insert({customer_name:$('billName').value.trim(),customer_phone:phone,items,subtotal:subtotal/100,discount:discount/100,payment:$('billPayment').value}).select().single();if(r.error)throw r.error;show(r.data);status.textContent='Receipt saved. Open WhatsApp and press Send.';await history()}catch(e){status.textContent=e.message||'Unable to save bill'}finally{busy=false;$('billSave').disabled=false}};
 reset();
 return {refresh:history,reset};
}
