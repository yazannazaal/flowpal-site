/* Maison Verrel demo store: shared catalog, cart and page chrome (demo data only). */
(function(){
'use strict';
var SHEETS={side:'img/side.webp?v=1',front:'img/front.webp?v=1',back:'img/back.webp?v=1'};
var PROXY='';
function sheetURL(v){return PROXY?PROXY.replace('{src}',encodeURIComponent(SHEETS[v])):SHEETS[v]}
var BRAND={name:'Luxury Fashion',word:'LUXURY FASHION',currency:'₪',freeShipping:0,shippingFee:0,wa:'972523239272',city:'المغار، شارع الجمشة'};
var RAIL=[{"id": "g0", "k": 0, "rail": 1, "cat": "Atelier", "sub": "إطلالات كاجوال", "name": "قميص كاروهات بحزام مع بنطلون كارغو", "price": 0, "desc": "قميص كاروهات أسود وأبيض مشدود بحزام، مع بنطلون كارغو غامق. إطلالة يومية مريحة ومرتبة.", "crop": {"front": [40, 954, 170], "side": [40, 954, 170], "back": [40, 954, 170]}, "sizes": ["M"], "mat": "", "isNew": 1}, {"id": "g1", "k": 1, "rail": 1, "cat": "Atelier", "sub": "جاكيتات", "name": "جاكيت جلد بني بإطلالة كاملة", "price": 0, "desc": "جاكيت جلد بني فوق بلوزة بيضاء، وقميص كاروهات مربوط على الخصر، مع بنطلون بني واسع.", "crop": {"front": [40, 823, 510], "side": [40, 823, 510], "back": [40, 881, 510]}, "sizes": ["M"], "mat": "", "isNew": 1}, {"id": "g2", "k": 2, "rail": 1, "cat": "Atelier", "sub": "إليجانت", "name": "بلوزة موف بحزام مع تنورة ميدي", "price": 0, "desc": "بلوزة موف ناعمة بحزام رفيع، مع تنورة سوداء ميدي. بتنلبس للشغل وللطلعات.", "crop": {"front": [40, 954, 850], "side": [40, 954, 850], "back": [40, 812, 850]}, "sizes": ["M"], "mat": "", "isNew": 0}, {"id": "g3", "k": 3, "rail": 1, "cat": "Atelier", "sub": "معاطف", "name": "معطف أسود طويل", "price": 0, "desc": "معطف أسود طويل بقصة مستقيمة، فوق جمبسوت خمري. قطعة شتوية أساسية بتمشي مع كل شي.", "crop": {"front": [40, 742, 1190], "side": [40, 742, 1190], "back": [40, 787, 1190]}, "sizes": ["M"], "mat": "", "isNew": 0}];
var ESS=[];
var CATALOG=RAIL.concat(ESS);
/* ---- Arabic layer: display strings only; ids and category keys stay English ---- */
var CATAR={All:'الكل',Atelier:'الأتيليه',Knitwear:'تريكو',Shirts:'قمصان',Trousers:'بناطيل',Jackets:'جاكيتات',Basics:'أساسيات',Accessories:'إكسسوارات'};
var AR={};
var COLAR={'Ivory':'عاجي','Oatmeal':'شوفاني','Grey':'رمادي','White':'أبيض','Black':'أسود','Slate':'رمادي أردوازي','Sand':'رملي','Light wash':'غسلة فاتحة','Denim':'دنيم','Clay':'طيني','Camel':'جمَلي','Sage':'مريمية','Tan':'عسلي','Brown':'بني','Gold':'ذهبي'};
CATALOG.forEach(function(p){var a=AR[p.id];if(!a)return;p.name=a[0];
 if(p.rail){p.desc=a[1];p.sub=a[2]}else{p.desc=a[1];p.mat=a[2]}
 (p.colors||[]).forEach(function(c){c[2]=COLAR[c[2]]||c[2]});
});

var BYID={};CATALOG.forEach(function(p){BYID[p.id]=p});
function pid(k){return typeof k==='number'?'g'+k:k}
function prod(k){return BYID[pid(k)]}
function money(n){if(!n)return 'اسألي عن السعر';return BRAND.currency+Number(n).toLocaleString('en-US',{minimumFractionDigits:n%1?2:0,maximumFractionDigits:2})}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
/* painted crop of a hanging garment (CSS background crop of the sheet) */
function face(p,view,w){var c=p.crop[view],s=w/340,h=(c[1]+6)*s;
 return '<div class="gface" style="width:'+w+'px;height:'+h+'px;background-image:url('+sheetURL(view)+');background-size:'+(1360*s)+'px auto;background-position:'+(-(c[2]-170)*s)+'px '+(-c[0]*s)+'px"></div>'}
function faceRatio(p,view){return (p.crop[view][1]+6)/340}
function thumb(p){return p.rail?face(p,'front',200):'<img src="img/'+p.id+'.webp" alt="'+esc(p.name)+'" loading="lazy">'}
/* cart (shared with the rail page through localStorage) */
var KEY='lf_cart_v1';
function load(){try{var v=JSON.parse(localStorage.getItem(KEY));if(Array.isArray(v))return v}catch(e){}return null}
function save(c){try{localStorage.setItem(KEY,JSON.stringify(c))}catch(e){}}
function cart(){var c=load();if(!c){c=[];save(c)}return c}
function count(){return cart().reduce(function(a,c){return a+c.qty},0)}
function subtotal(){return cart().reduce(function(a,c){var p=prod(c.k);return a+(p?p.price*c.qty:0)},0)}
function add(k,size,qty){var c=cart(),i=c.findIndex(function(x){return x.k===k&&x.size===size}),it;
 if(i>=0){it=c.splice(i,1)[0];it.qty+=qty||1}else it={id:Date.now()%1e9,k:k,size:size,qty:qty||1};c.unshift(it);save(c);badge();return it}
function setQty(id,q){var c=cart(),i=c.findIndex(function(x){return x.id===id});if(i<0)return;if(q<=0)c.splice(i,1);else c[i].qty=q;save(c);badge()}
function clear(){save([]);badge()}
function badge(){var n=count();document.querySelectorAll('[data-count]').forEach(function(b){b.textContent=n})}
function shipping(sub){return sub===0||sub>=BRAND.freeShipping?0:BRAND.shippingFee}
/* page chrome */
var ICONS={search:'<svg viewBox="0 0 19 19" aria-hidden="true"><circle cx="8.3" cy="8.3" r="7"/><path d="M13.3 13.3 17.6 17.6"/></svg>',bag:'<svg viewBox="0 0 22 22" aria-hidden="true"><path d="M4 7h14l-1 12.5H5z"/><path d="M7.5 9V6.5a3.5 3.5 0 0 1 7 0V9"/></svg>',acc:'<svg viewBox="0 0 22 22" aria-hidden="true"><circle cx="11" cy="7.5" r="4"/><path d="M3.6 20.2c.9-3.9 3.8-6.1 7.4-6.1s6.5 2.2 7.4 6.1"/></svg>'};
function chrome(active){
 var h=document.getElementById('hd');if(h)h.innerHTML='<div class="util"><nav aria-label="روابط إضافية"><a href="#">أتيليهاتنا</a><a href="#">العناية بالقطع</a><a href="#">المجلة</a><a href="#">تسجيل الدخول</a></nav></div><header class="nav"><a class="wordmark" href="index.html">'+BRAND.word+'</a><nav class="links" aria-label="القائمة الرئيسية"><a href="index.html"'+(active==='home'?' aria-current="page"':'')+'>الرئيسية</a><a href="shop.html"'+(active==='shop'?' aria-current="page"':'')+'>المتجر</a><a href="index.html#rail">العلاقة</a><a href="#contact">تواصل معنا</a></nav><div class="tools"><a class="search" href="shop.html" aria-label="ابحث في المتجر">'+ICONS.search+'<span>بحث</span></a><a class="acc" href="#" aria-label="حسابي">'+ICONS.acc+'</a><a class="bag" href="checkout.html" aria-label="السلة">'+ICONS.bag+'<b data-count>0</b></a></div></header>';
 var f=document.getElementById('ft');if(f)f.innerHTML=footHTML();
 badge()}
function footHTML(){return '<div class="foot" id="contact"><div><div class="wordmark">'+BRAND.word+'</div><p>World of Fashion by Amina · أزياء نسائية في المغار.</p></div><div><h4>الدوام</h4><p>الإثنين - السبت<br>11:00 - 20:00</p></div><div><h4>تواصلي معنا</h4><p><a href="https://wa.me/'+BRAND.wa+'" target="_blank" rel="noopener">واتساب: <span dir="ltr">052-323-9272</span></a></p><p>'+BRAND.city+'</p></div></div><p class="demo">نسخة تجريبية من Flowpal. الصور من حساب المحل، والأسعار عند الطلب.</p>'}
window.MV={BRAND:BRAND,RAIL:RAIL,CATALOG:CATALOG,BYID:BYID,pid:pid,prod:prod,money:money,esc:esc,face:face,faceRatio:faceRatio,thumb:thumb,cart:cart,save:save,count:count,subtotal:subtotal,shipping:shipping,add:add,setQty:setQty,clear:clear,badge:badge,chrome:chrome,footHTML:footHTML,CATAR:CATAR,sheetURL:sheetURL};
})();
