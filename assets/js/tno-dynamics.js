/* Nominal orbital catalog; follows the free-inclination tool's client-only pattern. */
(() => {
  "use strict";
  const tool=document.getElementById("tno-dynamics-tool");
  if(!tool) return;
  const $=(s)=>tool.querySelector(s);
  const input=$("#tno-query"), cls=$("#tno-class"), limit=$("#tno-limit"), strict=$("#tno-unstable"),rings=$("#tno-rings");
  const thead=$("#tno-table thead"), tbody=$("#tno-table tbody"), count=$("#tno-count"), pager=$("#tno-pager");
  const canvas=$("#tno-plot"), tip=$("#tno-tip"), legend=$("#tno-legend"), selection=$("#tno-selection");
  const columns=[
    ["designation","Designation"],["dynamical_class","Class","class"],["neptune_resonance_ratio","Resonance"],["resonance_pct","Mean-a match (%)",1],
    ["a","a (AU)",3],["q","q (AU)",3],["i","i (°)",2],["e","e",4],["H","H (mag)",2],
    ["unstable","Strict instability","flag"],["unbound_clone_count_10myr","Unbound clones",0],
    ["sbdb_solution_date","JPL solution date"],["classification_basis","Classification basis"]
  ];
  const colors={
    "Main Classical":"#378dc6","Inner Classical":"#1aab94","Outer Classical":"#38a6c2",
    "Resonant":"#9555cc","Detached":"#299258","Scattering Disk":"#d46545",
    "Centaur":"#c49122","Comet":"#c672ab","Cometary Dynamics":"#c672ab","Inner Oort Cloud":"#6fb89e","":"#858993",
  };
  const guides=[[1,1],[3,2],[2,1],[5,2],[3,1],[4,1]];
  const state={q:"",cls:"",strict:false,rings:true,plot:"q",sort:"a",ascending:true,page:0,limit:25,selected:null};
  const nf=new Intl.NumberFormat("en-US");
  const displayClass=(s)=>s==="Resonant"?"Resonance candidate":s==="Cometary Dynamics"?"Comet":s||"—";
  const normalize=(s)=>String(s||"").toLowerCase().normalize("NFKD").replace(/[^a-z0-9:]/g,"");
  const numeric=(s)=>s!=null&&String(s).trim()!==""&&Number.isFinite(Number(s))?Number(s):null;
  const isTrue=(v)=>String(v).toLowerCase()==="true";
  const esc=(s)=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const ff=(x,n)=>x==null?"—":Number(x).toFixed(n);
  const fmt=(n)=>nf.format(n);
  const pooled=(r)=>r.dynamical_class==="Resonant"&&r.mean_a_pooled_window_hits&&r.mean_a_pooled_window_total?esc(r.mean_a_pooled_window_hits+"/"+r.mean_a_pooled_window_total)+" matched windows":"";
  let data=[],shown=[],points=[],domain={a:[25,3000],q:[0,90]},loadError=false;

  function parseCsv(s) {
    let lines=[],cells=[],field="",quoted=false;
    s=s.replace(/^\ufeff/,"");
    for(let k=0;k<s.length;k++){
      const ch=s[k];
      if(quoted){
        if(ch==='"'&&s[k+1]==='"'){field+='"';k++;}
        else if(ch==='"')quoted=false;
        else field+=ch;
      }else if(ch==='"'&&field==="")quoted=true;
      else if(ch===","){cells.push(field);field="";}
      else if(ch==="\n"||ch==="\r"){
        if(ch==="\r"&&s[k+1]==="\n")k++;
        cells.push(field);if(cells.some(Boolean))lines.push(cells);cells=[];field="";
      }else field+=ch;
    }
    if(quoted)throw new Error("Unclosed CSV field");
    if(cells.length||field){cells.push(field);lines.push(cells);}
    const keys=lines.shift()||[];
    for(const key of ["designation","barycentric_a_au","barycentric_q_au","barycentric_i_deg","dynamical_class","unstable_10myr"])
      if(!keys.includes(key)) throw new Error("Missing "+key);
    return lines.map((vs,index)=>{
      if(vs.length!==keys.length)throw new Error("Malformed CSV row "+(index+2));
      const r=Object.fromEntries(keys.map((k,j)=>[k,vs[j]]));
      return Object.assign(r,{
        id:index,a:numeric(r.barycentric_a_au),q:numeric(r.barycentric_q_au),i:numeric(r.barycentric_i_deg),
        e:numeric(r.barycentric_e),H:numeric(r.H_mag),resonance_pct:numeric(r.resonance_window_fraction)==null?null:100*numeric(r.resonance_window_fraction),unstable:isTrue(r.unstable_10myr),
        unbound_clone_count_10myr:numeric(r.unbound_clone_count_10myr),
        search:normalize([r.designation,r.dynamical_class,displayClass(r.dynamical_class),r.neptune_resonance_ratio,
          r.dynamical_class?"":"no class unclassified"].join(" ")),
      });
    });
  }

  function filter(){
    const q=normalize(state.q);
    shown=data.filter(r=>(!state.cls||(state.cls==="__none__"?!r.dynamical_class:state.cls===r.dynamical_class))&&
      (!state.strict||r.unstable)&&(!q||r.search.includes(q)));
    const key=state.sort, direction=state.ascending?1:-1;
    shown.sort((a,b)=>{
      const x=a[key],y=b[key];
      if(x===y)return a.id-b.id;
      if(x==null||x==="")return 1;
      if(y==null||y==="")return -1;
      if(typeof x==="number"||typeof x==="boolean")return (Number(x)-Number(y))*direction;
      return String(x).localeCompare(String(y),"en",{numeric:true})*direction;
    });
    if(state.selected!=null&&!shown.some(r=>r.id===state.selected))state.selected=null;
    state.page=Math.max(0,Math.min(state.page,Math.ceil(shown.length/state.limit)-1));
  }

  function renderTable(){
    thead.innerHTML="<tr>"+columns.map(([k,label,type],n)=>{
      const sorted=k===state.sort, number=typeof type==="number";
      return '<th scope="col" class="'+(n===0?'sticky':number?'num':'')+'" aria-sort="'+
        (sorted?(state.ascending?"ascending":"descending"):"none")+'"><button type="button" data-sort="'+k+'">'+esc(label)+
        '<span class="sort-ind" aria-hidden="true">'+(sorted?(state.ascending?"↑":"↓"):"↕")+'</span></button></th>';
    }).join("")+"</tr>";
    const start=state.page*state.limit, c=shown.slice(start,start+state.limit);
    if(loadError){tbody.innerHTML='<tr class="empty"><td colspan="'+columns.length+'">The catalog could not be loaded. Try the CSV download.</td></tr>';return;}
    tbody.innerHTML=c.length?c.map(r=>'<tr data-row="'+r.id+'" class="'+(r.id===state.selected?"tno-selected":"")+'">'+columns.map(([k,label,type],n)=>{
      const v=r[k];
      if(n===0)return '<td class="sticky name"><button type="button" class="tno-name" data-select="'+r.id+'" aria-pressed="'+(r.id===state.selected)+'">'+esc(v)+'</button></td>';
      if(type==="class")return '<td>'+esc(displayClass(v))+'</td>';
      if(type==="flag")return '<td><span class="'+(v?"tno-yes":"")+'">'+(v?"Flagged":"—")+'</span></td>';
      if(typeof type==="number")return '<td class="num">'+ff(v,type)+'</td>';
      return '<td>'+esc(v||"—")+'</td>';
    }).join("")+"</tr>").join(""):'<tr class="empty"><td colspan="'+columns.length+'">No matches. Try a different designation or reset the filters.</td></tr>';
    count.textContent=c.length?"Showing "+fmt(start+1)+"–"+fmt(start+c.length)+" of "+fmt(shown.length)+(shown.length===data.length?" objects":" matches · "+fmt(data.length)+" total"):"No matching objects";
    const np=Math.ceil(shown.length/state.limit);
    pager.innerHTML=np<=1?"":'<button type="button" data-page="0"'+(state.page===0?" disabled":"")+' aria-label="First page">«</button>'+
      '<button type="button" data-page="'+(state.page-1)+'"'+(state.page===0?" disabled":"")+' aria-label="Previous page">‹</button>'+
      '<span class="gap" aria-live="polite">'+(state.page+1)+" / "+np+'</span>'+
      '<button type="button" data-page="'+(state.page+1)+'"'+(state.page===np-1?" disabled":"")+' aria-label="Next page">›</button>'+
      '<button type="button" data-page="'+(np-1)+'"'+(state.page===np-1?" disabled":"")+' aria-label="Last page">»</button>';
    const r=state.selected==null?null:data[state.selected];
    selection.hidden=!r;
    selection.innerHTML=r?'<span><strong>'+esc(r.designation)+'</strong> · '+esc(displayClass(r.dynamical_class))+
      (r.neptune_resonance_ratio?" "+esc(r.neptune_resonance_ratio):"")+(pooled(r)?" · "+pooled(r):"")+' · a '+ff(r.a,3)+' AU · q '+ff(r.q,3)+' AU · i '+ff(r.i,2)+'°</span><button type="button" data-clear>Clear selection</button>':"";
  }

  function renderLegend(){
    const groups=[...new Set(data.map(r=>r.dynamical_class))];
    legend.innerHTML=groups.map(k=>'<span class="tno-legend-item"><i class="tno-swatch" style="--dot-color:'+ (colors[k]||colors[""])+'"></i>'+esc(k?displayClass(k):"No class assigned")+'</span>').join("")+
      (state.rings?'<span class="tno-legend-item"><i class="tno-swatch ring" style="--dot-color:#df7b30"></i>strict instability</span>':'');
  }

  function renderPlot(){
    const w=canvas.clientWidth,h=canvas.clientHeight,dpr=window.devicePixelRatio||1;
    if(w<10||h<10)return;
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    const ctx=canvas.getContext("2d");ctx.setTransform(dpr,0,0,dpr,0,0);
    const isQ=state.plot==="q", narrow=w<560;
    const b={l:narrow?46:60,t:41,r:w-13,b:h-50};
    const pw=b.r-b.l,ph=b.b-b.t,ax=domain.a,ay=domain.q;
    const style=getComputedStyle(tool);
    const theme=(n,f)=>style.getPropertyValue(n).trim()||f;
    const text=theme("--text-muted","#4c556b"),line=theme("--line","#d7deea");
    const light="#9398a54a", lineAccent=theme("--accent","#325fa6"), heavy=theme("--line-strong","#b4bdc9");
    const leftFrac=narrow?.61:.65;
    function x(a){
      if(a<=100)return b.l+pw*leftFrac*(a-ax[0])/(100-ax[0]);
      return b.l+pw*(leftFrac+(1-leftFrac)*Math.log(a/100)/Math.log(ax[1]/100));
    }
    function y(v){
      const z=isQ?(v-ay[0])/(ay[1]-ay[0]):v<=60?.82*v/60:.82+.18*(v-60)/120;
      return b.b-ph*z;
    }
    function seg(a,c,d,e,color,dash=[]){
      ctx.strokeStyle=color;ctx.lineWidth=1;ctx.setLineDash(dash);ctx.beginPath();ctx.moveTo(a,c);ctx.lineTo(d,e);ctx.stroke();ctx.setLineDash([]);
    }
    if(isQ&&ay[1]>ax[0]){
      const aEnd=Math.min(ay[1],ax[1]);
      ctx.fillStyle="#80828b29";ctx.beginPath();ctx.moveTo(b.l,b.t);
      ctx.lineTo(x(aEnd),b.t);
      if(aEnd<ay[1])ctx.lineTo(x(aEnd),y(aEnd));
      for(let j=60;j>=0;j--){const v=ax[0]+(aEnd-ax[0])*j/60;ctx.lineTo(x(v),y(v));}
      ctx.closePath();ctx.fill();
      seg(x(ax[0]),y(ax[0]),x(aEnd),y(aEnd),heavy,[3,3]);
      ctx.font=(narrow?"9":"11")+"px system-ui";ctx.fillStyle=text;ctx.textAlign="left";ctx.textBaseline="alphabetic";ctx.fillText("q > a",b.l+(narrow?4:10),b.t+(narrow?12:17));
    }
    ctx.font=(narrow?"10":"11")+"px system-ui";
    ctx.textAlign="right";ctx.textBaseline="middle";
    const qstep=narrow?20:15, ys=isQ?Array.from({length:1+Math.floor(ay[1]/qstep)},(_,j)=>j*qstep):[0,20,40,60,120,180];
    for(const v of ys){if(v>(isQ?ay[1]:180))continue;
      seg(b.l,y(v),b.r,y(v),v===60&&!isQ?heavy:line,v===60&&!isQ?[3,3]:[]);
      ctx.fillStyle=text;ctx.fillText(String(v),b.l-8,y(v));
    }
    const xticks=narrow?[25,50,75,100,300,1000,3000]:[25,40,60,80,100,200,500,1000,3000];
    for(const v of xticks.filter(v=>v>=ax[0]&&v<=ax[1])){
      seg(x(v),b.t,x(v),b.b,v===100?heavy:line,v===100?[4,3]:[]);
      ctx.textAlign=v===ax[0]?"left":v===ax[1]?"right":"center";ctx.textBaseline="top";ctx.fillStyle=text;
      ctx.fillText(narrow&&v>=1000?String(v/1000)+"k":String(v),x(v),b.b+8);
    }
    const x0=30.07;
    for(const [p,q] of guides){
      const xx=x(x0*Math.pow(p/q,2/3));
      if(xx<b.l||xx>b.r)continue;
      seg(xx,b.t,xx,b.b,lineAccent,[3,4]);
      ctx.font=(narrow?"9":"11")+"px system-ui";ctx.textAlign="center";ctx.textBaseline="bottom";ctx.fillStyle=lineAccent;
      ctx.fillText(p+":"+q,xx,b.t-5);
    }
    ctx.font=(narrow?"9":"10")+"px system-ui";ctx.fillStyle=text;ctx.textAlign="left";ctx.textBaseline="top";
    ctx.fillText("NEPTUNE RESONANCES",b.l,3);
    seg(b.l,b.t,b.l,b.b,heavy);seg(b.l,b.b,b.r,b.b,heavy);
    ctx.font="12px system-ui";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillStyle=text;
    ctx.fillText("Semimajor axis a (AU)",b.l+pw/2,h-10);
    ctx.save();ctx.translate(narrow?10:13,b.t+ph/2);ctx.rotate(-Math.PI/2);
    ctx.fillText(isQ?"Perihelion q (AU)":"Inclination i (°)",0,0);ctx.restore();

    points=[];
    ctx.save();ctx.beginPath();ctx.rect(b.l,b.t,pw,ph);ctx.clip();
    const highlight=[];
    for(const r of shown){
      const v=r[state.plot];
      if(r.a==null||v==null)continue;
      const px=x(r.a),py=y(v);if(px<b.l||px>b.r||py<b.t||py>b.b)continue;
      const pos={x:px,y:py,r};points.push(pos);
      const dot=(shown.length<30?4.2:r.dynamical_class==="Inner Oort Cloud"?3.8:2.1);
      ctx.fillStyle=colors[r.dynamical_class]||colors[""];ctx.globalAlpha=shown.length<30?.94:.62;
      ctx.beginPath();ctx.arc(px,py,dot,0,2*Math.PI);ctx.fill();ctx.globalAlpha=1;
      if((state.rings&&r.unstable)||r.id===state.selected)highlight.push(pos);
    }
    for(const dot of highlight){
      const active=dot.r.id===state.selected;
      ctx.lineWidth=active?2.3:1.45;ctx.strokeStyle=active?theme("--text","#1a2636"):"#e48029";
      ctx.beginPath();ctx.arc(dot.x,dot.y,active?7:4.3,0,2*Math.PI);ctx.stroke();
    }
    ctx.restore();
  }
  function nearest(ev){
    const o=canvas.getBoundingClientRect(),x=ev.clientX-o.left,y=ev.clientY-o.top;
    let best=null,dmin=ev.pointerType==="touch"?18*18:10*10;
    for(const p of points){
      const d=(p.x-x)**2+(p.y-y)**2;
      if(d<dmin){dmin=d;best=p;}
    }
    return best;
  }
  function pick(id){
    const row=shown.findIndex(r=>r.id===id);
    if(row<0)return;
    state.selected=id;state.page=Math.floor(row/state.limit);
    renderTable();renderPlot();
  }
  function update(){tip.hidden=true;filter();renderTable();renderPlot();}
  function reset(){state.page=0;update();}
  input.addEventListener("input",()=>{state.q=input.value;reset();});
  cls.addEventListener("change",()=>{state.cls=cls.value;reset();});
  strict.addEventListener("change",()=>{state.strict=strict.checked;reset();});
  rings.addEventListener("change",()=>{state.rings=rings.checked;renderLegend();renderPlot();});
  limit.addEventListener("change",()=>{state.limit=Number(limit.value);reset();});
  $("#tno-table").addEventListener("click",ev=>{
    const btn=ev.target.closest("button");if(!btn)return;
    if(btn.dataset.sort){
      const k=btn.dataset.sort;state.ascending=k===state.sort?!state.ascending:true;state.sort=k;reset();
      thead.querySelector('button[data-sort="'+k+'"]')?.focus({preventScroll:true});
    }else if(btn.dataset.select!=null)pick(Number(btn.dataset.select));
  });
  pager.addEventListener("click",ev=>{const btn=ev.target.closest("[data-page]");if(btn&&!btn.disabled){
    state.page=Number(btn.dataset.page);renderTable();pager.querySelector("button:not([disabled])")?.focus({preventScroll:true});
    $(".tno-table-wrap").scrollTop=0;
  }});
  selection.addEventListener("click",ev=>{if(ev.target.closest("[data-clear]")){state.selected=null;renderTable();renderPlot();}});
  tool.querySelectorAll("[data-plot]").forEach(btn=>btn.addEventListener("click",()=>{
    state.plot=btn.dataset.plot;
    tool.querySelectorAll("[data-plot]").forEach(b=>b.setAttribute("aria-pressed",String(b===btn)));
    $("#tno-plot-hint").textContent=state.plot==="q"?"Linear to 100 AU; logarithmic thereafter.":"Linear to 100 AU; logarithmic thereafter. 60–180° compressed.";
    canvas.setAttribute("aria-label",state.plot==="q"?"Scatter plot of nominal barycentric perihelion against semimajor axis":"Scatter plot of nominal barycentric inclination against semimajor axis");
    tip.hidden=true;renderPlot();
  }));
  canvas.addEventListener("pointermove",ev=>{
    const p=nearest(ev);if(!p){tip.hidden=true;return;}
    const r=p.r;
    tip.innerHTML="<strong>"+esc(r.designation)+"</strong><span>"+esc(displayClass(r.dynamical_class))+
      (r.neptune_resonance_ratio?" "+esc(r.neptune_resonance_ratio):"")+"</span>"+(pooled(r)?"<span>"+pooled(r)+"</span>":"")+"<span>a "+ff(r.a,3)+" AU · "+
      (state.plot==="q"?"q "+ff(r.q,3)+" AU":"i "+ff(r.i,2)+"°")+"</span>";
    tip.hidden=false;tip.style.transform="translate("+Math.max(0,Math.min(p.x+11,canvas.clientWidth-tip.offsetWidth-4))+"px,"+Math.max(0,p.y-tip.offsetHeight-9)+"px)";
  });
  canvas.addEventListener("pointerleave",()=>{tip.hidden=true;});
  canvas.addEventListener("click",ev=>{const p=nearest(ev);if(p)pick(p.r.id);});
  document.addEventListener("keydown",ev=>{
    if(ev.key!=="/"||ev.defaultPrevented||ev.metaKey||ev.ctrlKey||ev.altKey||ev.target.closest("input,textarea,select,[contenteditable]"))return;
    ev.preventDefault();input.focus();
  });
  new ResizeObserver(()=>renderPlot()).observe(canvas);
  new MutationObserver(()=>renderPlot()).observe(document.documentElement,{attributes:true,attributeFilter:["class","data-theme"]});
  fetch(tool.dataset.src).then(r=>{if(!r.ok)throw new Error("HTTP "+r.status);return r.text();}).then(s=>{
    data=parseCsv(s);
    domain={a:[Math.min(25,...data.filter(r=>r.a!=null).map(r=>Math.floor(r.a))),Math.max(3000,...data.filter(r=>r.a!=null).map(r=>Math.ceil(r.a/100)*100))],
      q:[0,Math.max(90,...data.filter(r=>r.q!=null).map(r=>Math.ceil(r.q/10)*10))]};
    const present=[...new Set(data.map(r=>r.dynamical_class))].sort();
    cls.innerHTML='<option value="">All classes</option>'+present.filter(Boolean).map(k=>'<option value="'+esc(k)+'">'+esc(displayClass(k))+'</option>').join("")+
      (present.includes("")?'<option value="__none__">No class assigned</option>':"");
    renderLegend();update();
  }).catch(e=>{loadError=true;count.textContent="Catalog unavailable";renderTable();console.error(e);});
})();
