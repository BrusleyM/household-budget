const ls={v:{},getItem(k){return this.v[k]??null},setItem(k,x){this.v[k]=String(x)}};
const vm=require("vm"),fs=require("fs"),assert=require("assert");
const src=fs.readFileSync(require("path").join(__dirname,"../site/index.html"),"utf8").match(/<script>([\s\S]*?)<\/script>/)[1];
const store=new Map(), subs=[];
const copy=o=>JSON.parse(JSON.stringify(o));
const kids=p=>[...store.keys()].filter(k=>k.startsWith(p+"/")&&!k.slice(p.length+1).includes("/")).sort();
const snap=p=>({docs:kids(p).map(k=>({id:k.split("/").pop(),data:()=>copy(store.get(k))})),metadata:{fromCache:false}});
const emit=()=>queueMicrotask(()=>subs.filter(s=>s.live).forEach(s=>s.cb(snap(s.p))));
let auto=0;
const doc=p=>({id:p.split("/").pop(),
 set:async d=>{store.set(p,copy(d));emit()},
 update:async d=>{assert(store.has(p),"update missing "+p);store.set(p,{...store.get(p),...copy(d)});emit()},
 delete:async()=>{store.delete(p);emit()},
 collection:c=>coll(p+"/"+c)});
const coll=p=>({doc:id=>doc(p+"/"+(id||"a"+(++auto))),add:async d=>doc(p+"/a"+(++auto)).set(d),get:async()=>snap(p),
 onSnapshot(cb){const s={p,cb,live:true};subs.push(s);queueMicrotask(()=>cb(snap(p)));return()=>s.live=false}});
function page(){
 subs.length=0;
 const make=()=>{const e={children:[],parent:null,textContent:"",value:"",hidden:false,disabled:false,checked:false,style:{},className:"",classList:{toggle(){}},
  append(...n){n.forEach(c=>e.insertBefore(c,null))},replaceChildren(...n){e.children=[];e.append(...n)},
  insertBefore(c,ref){c.remove&&c.remove();const k=ref?e.children.indexOf(ref):e.children.length;e.children.splice(k,0,c);c.parent=e},
  remove(){if(e.parent){e.parent.children.splice(e.parent.children.indexOf(e),1);e.parent=null}},
  contains:x=>!!x&&flat(e).includes(x),setAttribute(){},focus(){},blur(){},scrollIntoView(){}};return e};
 const els={}; const $=id=>els[id]||(els[id]=make());
 const ctx={localStorage:ls,JSON,Object,Array,Promise,Math,document:{getElementById:$,createElement:make,addEventListener(){},activeElement:null},addEventListener(){},location:{hash:""},history:{replaceState(a,b,h){ctx.location.hash=h}},
  Option:function(t,v){return{text:t,value:v}},Date,Math,Number,String,Map,Set,setTimeout,clearTimeout,queueMicrotask};
 vm.runInNewContext(src,ctx);
 $.ctx=ctx; return $;
}
const tick=()=>new Promise(r=>setTimeout(r,20));
const flat=n=>[n,...(n.children||[]).flatMap(flat)];
const n=s=>s.replace(/\u00a0/g," ");
(async()=>{
 let $=page(); await tick();
 assert.equal(ls.v.householdBudget,undefined,"nothing written on first load");
 const fig=()=>["leftNow","leftAfter","sIncome","sPaid","sOwing"].map(i=>n($(i).textContent));
 const show=l=>console.log(l,fig().join(" | "),$("alert").hidden?"":"ALERT: "+n($("alert").textContent));
 show("empty   ");
 $("income").value="10 000"; await $("incomeForm").onsubmit({preventDefault(){}}); await tick();
 const add=async(a,b,c)=>{$("name").value=a;$("amount").value=b;$("due").value=c;await $("expenseForm").onsubmit({preventDefault(){}});await tick()};
 await add("Test rent","4500","1"); await add("Test power","1 200,50","25"); await add("Test food","3000","");
 show("added   ");
 const row=(list,name)=>$(list).children.find(l=>flat(l).some(x=>x.textContent===name||x.value===name));
 const inputs=name=>flat(row("list",name)).filter(x=>x.onchange);
 const tickbox=async(name,v)=>{const b=flat(row("payList",name)).find(x=>x.type==="checkbox");b.checked=v;b.onchange();await tick()};
 const edit=async(name,k,v)=>{const x=inputs(name)[k];x.value=v;x.onchange();await tick()};
 assert.equal($("total").textContent.replace(/\u00a0/g," "),"R 8 700.50");
 await tickbox("Test rent",true); await tickbox("Test power",true); show("ticked 2");
 await tickbox("Test power",false); show("unticked");
 await edit("Test food",1,"7000"); show("inline  ");
 await edit("Test food",1,"abc"); assert(!$("listError").hidden); assert.equal(inputs("Test food")[1].value,"7000.00"); show("bad edit");
 await edit("Test food",2,"40"); assert(!$("listError").hidden);
 await tickbox("Test food",true); await tickbox("Test power",true); show("overpaid");
 const press=async(name,label,nth)=>{flat(row("list",name)).filter(x=>x.textContent===label&&x.onclick)[nth].onclick();await tick()};
 await press("Test food","Delete",0); await press("Test food","Delete",1); show("deleted ");
 assert.equal($("list").children.length,2); assert.equal($("payList").children.length,2);
 $("tabPayments").onclick(); assert($("expensesPanel").hidden&&!$("paymentsPanel").hidden); $("tabExpenses").onclick(); assert($("paymentsPanel").hidden); console.log("tabs switch");
 await add("","5",""); assert(!$("formError").hidden); await add("x","abc",""); assert(!$("formError").hidden); await add("x","5","32"); assert(!$("formError").hidden);
 ls.v.householdBudget=ls.v.householdBudget.replaceAll("months/2026-12","months/2026-11");
 $=page(); await tick();
 show("new month");
 console.log("status:",$("status").textContent);
 console.log("payments rows:",$("payList").children.map(l=>flat(l).map(x=>x.textContent).filter(Boolean).join("/")));
 $("month").onchange({target:{value:"2026-11"}}); await tick(); show("past nov");
 console.log("past read-only:",$("expenseForm").hidden,[...flat($("list")),...flat($("payList"))].filter(x=>x.onchange).every(x=>x.disabled));
 const before=ls.v.householdBudget; $=page(); await tick(); assert.equal(ls.v.householdBudget,before); console.log("reload keeps data, no second copy");
 const pick=async text=>{$("file").files=[{text:async()=>text}];await $("file").onchange()};
 await pick("nonsense"); assert($("restoreAsk").hidden===true && ls.v.householdBudget===before);
 await pick('{"months/2026-12":{"incomeCents":"x"}}'); assert.equal(ls.v.householdBudget,before);
 await pick(before); assert.equal($("restoreAsk").hidden,false); console.log("restore rejects bad files, asks before replacing");
 const sent=[], downloads=[];
 let failure=null;
 Object.assign($.ctx,{File:class{constructor(parts,name,o){this.name=name;this.type=o.type;this.text=async()=>parts.join("")}},URL:{createObjectURL:()=>"blob:test"},matchMedia:()=>({matches:true}),
  navigator:{canShare:()=>true,share:async({files})=>{if(failure)throw{name:failure};sent.push(files[0])}}});
 $.ctx.document.body={append(){}};
 $.ctx.document.createElement=()=>({remove(){},click(){downloads.push(this.download)}});
 await $("backup").onclick(); assert.equal(sent[0].type,"text/plain"); assert(sent[0].name.endsWith(".txt"));
 failure="AbortError"; await $("backup").onclick(); assert.equal(downloads.length,0);
 failure="NotAllowedError"; await $("backup").onclick(); assert.equal(downloads.length,1);
 await pick(await sent[0].text()); assert.equal($("restoreAsk").hidden,false,"a saved backup can be restored");
 console.log("backup shares a text file, respects cancel, downloads when sharing is refused");
 ls.v.householdBudget="{broken"; $=page(); await tick(); assert.equal(ls.v.householdBudget,"{broken"); console.log("damaged data left untouched:",$("status").textContent);
})().catch(e=>{console.error(e);process.exit(1)});
