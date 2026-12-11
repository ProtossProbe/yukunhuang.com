/* Nominal orbital catalog; follows the free-inclination tool's client-only pattern. */
(() => {
  "use strict";
  const tool=document.getElementById("tno-dynamics-tool");
  if(!tool) return;
  const $=(s)=>tool.querySelector(s);
  const input=$("#tno-query"), cls=$("#tno-class"), limit=$("#tno-limit"), strict=$("#tno-unstable"),rings=$("#tno-rings");
  const thead=$("#tno-table thead"), tbody=$("#tno-table tbody"), count=$("#tno-count"), pager=$("#tno-pager");
  const ratio=$("#tno-ratio"),ratioWrap=$("#tno-ratio-wrap"),aHandle=$("#tno-knee-a"),iHandle=$("#tno-knee-i");
  const canvas=$("#tno-plot"), tip=$("#tno-tip"), legend=$("#tno-legend"), selection=$("#tno-selection");
  const columns=[
    ["display_name","Object"],["dynamical_class","Class","class"],["neptune_resonance_ratio","Resonance"],["resonance_pct","Mean-a match (%)",1],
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
  const state={q:"",cls:"",ratio:"",strict:false,rings:true,ka:100,ki:60,plot:"q",sort:"a",ascending:true,page:0,limit:25,selected:null};
  const nf=new Intl.NumberFormat("en-US");
  const displayClass=(s)=>s==="Cometary Dynamics"?"Comet":s||"—";
  const normalize=(s)=>String(s||"").toLowerCase().normalize("NFKD").replace(/[^a-z0-9:]/g,"");
  const numeric=(s)=>s!=null&&String(s).trim()!==""&&Number.isFinite(Number(s))?Number(s):null;
  const isTrue=(v)=>String(v).toLowerCase()==="true";
  const esc=(s)=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const ff=(x,n)=>x==null?"—":Number(x).toFixed(n);
  const fmt=(n)=>nf.format(n);
  const pooled=(r)=>r.dynamical_class==="Resonant"&&r.mean_a_pooled_window_hits&&r.mean_a_pooled_window_total?esc(r.mean_a_pooled_window_hits+"/"+r.mean_a_pooled_window_total)+" matched windows":"";
  let data=[],shown=[],points=[],bounds=null,domain={a:[25,3000],q:[0,90]},loadError=false;

  function readCsv(s,required) {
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
    for(const key of required)
      if(!keys.includes(key)) throw new Error("Missing "+key);
    return lines.map((vs,index)=>{
      if(vs.length!==keys.length)throw new Error("Malformed CSV row "+(index+2));
      return Object.fromEntries(keys.map((k,j)=>[k,vs[j]]));
    });
  }
  function parseCsv(s,metaText) {
    const orbital=readCsv(s,["designation","barycentric_a_au","barycentric_q_au","barycentric_i_deg","dynamical_class","unstable_10myr"]);
    const sidecar=readCsv(metaText,["designation","display_name","search_aliases","sednoid"]);
    const joined=new Map(sidecar.map(r=>[r.designation,r]));
    if(joined.size!==sidecar.length||joined.size!==orbital.length||orbital.some(r=>!joined.has(r.designation)))
      throw new Error("Object-name metadata does not match catalog");
    return orbital.map((r,index)=>{
      const m=joined.get(r.designation);
      const display=m.display_name||r.designation;
      const aliases=[r.designation,display,...(m.search_aliases||"").split(";")].map(normalize);

      return Object.assign(r,{
        id:index,display_name:display,sednoid:isTrue(m.sednoid),a:numeric(r.barycentric_a_au),q:numeric(r.barycentric_q_au),i:numeric(r.barycentric_i_deg),
        e:numeric(r.barycentric_e),H:numeric(r.H_mag),resonance_pct:numeric(r.resonance_window_fraction)==null?null:100*numeric(r.resonance_window_fraction),unstable:isTrue(r.unstable_10myr),
        unbound_clone_count_10myr:numeric(r.unbound_clone_count_10myr),
        search:[...aliases,normalize(r.dynamical_class),normalize(displayClass(r.dynamical_class)),normalize(r.neptune_resonance_ratio),isTrue(m.sednoid)?"sednoid":"",r.dynamical_class?"":"noclassunclassified"],
      });
    });
  }

  function filter(){
    const q=normalize(state.q);
    shown=data.filter(r=>(!state.cls||(state.cls==="__none__"?!r.dynamical_class:state.cls===r.dynamical_class))&&
      (!state.ratio||r.neptune_resonance_ratio===state.ratio)&&(!state.strict||r.unstable)&&(!q||r.search.some(x=>x.includes(q))));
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
    selection.innerHTML=r?'<span><strong>'+esc(r.display_name)+'</strong>'+(r.sednoid?' · Sednoid':'')+' · '+esc(displayClass(r.dynamical_class))+
      (r.neptune_resonance_ratio?" "+esc(r.neptune_resonance_ratio):"")+(pooled(r)?" · "+pooled(r):"")+' · a '+ff(r.a,3)+' AU · q '+ff(r.q,3)+' AU · i '+ff(r.i,2)+'°</span><button type="button" data-clear>Clear selection</button>':"";
  }

  function renderLegend(){
    const groups=[...new Set(data.map(r=>r.dynamical_class))];
    legend.innerHTML=groups.map(k=>'<span class="tno-legend-item"><i class="tno-swatch" style="--dot-color:'+ (colors[k]||colors[""])+'"></i>'+esc(k?displayClass(k):"No class assigned")+'</span>').join("")+
      (data.some(r=>r.sednoid)?'<span class="tno-legend-item"><i class="tno-swatch diamond" style="--dot-color:#e7b945"></i>Sednoid</span>':'')+
      (state.rings?'<span class="tno-legend-item"><i class="tno-swatch ring" style="--dot-color:#df7b30"></i>strict instability</span>':'');
  }

  const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
  const full=()=>({x0:0,x1:1,y0:0,y1:1});
  const views={q:full(),i:full()};
  const minKnee={a:35,i:20},maxKnee={a:400,i:150};
  const aKneeWeight=()=>((100-domain.a[0])*.35)/(.65*Math.log(domain.a[1]/100));
  const iKneeWeight=(60/.82-60)/120;
  const ap=(v,k=state.ka)=>{
    const [a0,a1]=domain.a, L=aKneeWeight(), Z=k-a0+L*Math.log(a1/k);
    return ((Math.min(v,k)-a0)+L*Math.log(Math.max(v,k)/k))/Z;
  };
  const ai=(u)=>{
    const [a0,a1]=domain.a,k=state.ka,L=aKneeWeight(), n=u*(k-a0+L*Math.log(a1/k));
    return n<=k-a0?a0+n:k*Math.exp((n-(k-a0))/L);
  };
  const ip=(v,k=state.ki)=>(Math.min(v,k)+iKneeWeight*Math.max(0,v-k))/(k+iKneeWeight*(180-k));
  const ii=(u)=>{
    const k=state.ki,n=u*(k+iKneeWeight*(180-k));return n<=k?n:k+(n-k)/iKneeWeight;
  };
  const yp=(v)=>state.plot==="q"?(v-domain.q[0])/(domain.q[1]-domain.q[0]):ip(v);
  const yi=(u)=>state.plot==="q"?domain.q[0]+u*(domain.q[1]-domain.q[0]):ii(u);
  function kneeFromPosition(ax,u){
    let l=minKnee[ax],h=maxKnee[ax];
    for(let j=0;j<22;j++){
      const k=(l+h)/2, kpos=ax==="a"?ap(k,k):ip(k,k);
      if(kpos>u)h=k;else l=k;
    }
    return Math.round((l+h)/2);
  }
  function fitBounds(center,half){
    const d=clamp(half*2,.018,1), a=clamp(center-d/2,0,1-d);
    return [a,a+d];
  }
  function setView(x0,x1,y0,y1){
    const xx=fitBounds((x0+x1)/2,(x1-x0)/2), yy=fitBounds((y0+y1)/2,(y1-y0)/2);
    views[state.plot]={x0:xx[0],x1:xx[1],y0:yy[0],y1:yy[1]};
  }
  function zoom(scale,origin,rel=origin,initial=views[state.plot]){
    const dx=clamp((initial.x1-initial.x0)*scale,.018,1);
    const dy=clamp((initial.y1-initial.y0)*scale,.018,1);
    const x=initial.x0+origin.x*(initial.x1-initial.x0)-rel.x*dx;
    const y=initial.y0+origin.y*(initial.y1-initial.y0)-rel.y*dy;
    setView(x,x+dx,y,y+dy);tip.hidden=true;renderPlot();
  }
  function resetZoom(){views[state.plot]=full();tip.hidden=true;renderPlot();}
  function fitRatio(){
    const candidates=shown.filter(r=>r.a!=null&&r[state.plot]!=null);
    if(!state.ratio||!candidates.length){resetZoom();return;}
    const us=candidates.map(r=>ap(r.a)),vs=candidates.map(r=>yp(r[state.plot]));
    const x0=Math.min(...us),x1=Math.max(...us),y0=Math.min(...vs),y1=Math.max(...vs);
    const hx=Math.max(.0375,(x1-x0)*.65+.004),hy=Math.max(.11,(y1-y0)*.63+.004);
    setView((x0+x1)/2-hx,(x0+x1)/2+hx,(y0+y1)/2-hy,(y0+y1)/2+hy);renderPlot();
  }
  function compactTicks(lo,hi,n){
    if(hi<=lo)return [];
    const want=(hi-lo)/n,e=Math.floor(Math.log10(want)),d=10**e;
    const step=[1,2,2.5,5,10].map(v=>v*d).find(v=>v>=want);
    const ts=[];
    for(let x=Math.ceil((lo-step*.000001)/step)*step;x<=hi+step*.000001;x+=step)ts.push(Number(x.toPrecision(10)));
    return ts;
  }
  function positionKnee(btn,ax,p,b){
    const k=ax==="a"?state.ka:state.ki;
    const enabled=ax==="a"?p>=b.l&&p<=b.r:state.plot==="i"&&p>=b.t&&p<=b.b;
    btn.hidden=!enabled;
    btn.style.left=(ax==="a"?p:b.l)+"px";
    btn.style.top=(ax==="a"?b.b:p)+"px";
    btn.setAttribute("aria-valuenow",String(k));
    btn.setAttribute("aria-valuetext",k+(ax==="a"?" astronomical units":" degrees"));
  }
  function setKnee(ax,k){
    state[ax==="a"?"ka":"ki"]=clamp(Math.round(k),minKnee[ax],maxKnee[ax]);
    tip.hidden=true;renderPlot();
  }

  function renderPlot(){
    const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(2,window.devicePixelRatio||1);
    if(w<10||h<10)return;
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
      canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    }
    const ctx=canvas.getContext("2d");
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,w,h);
    const isQ=state.plot==="q",narrow=w<560;
    const b={l:narrow?47:60,t:42,r:w-13,b:h-57};
    const pw=b.r-b.l,ph=b.b-b.t,v=views[state.plot],dx=v.x1-v.x0,dy=v.y1-v.y0;
    bounds={...b,pw,ph};
    const x=(a)=>b.l+pw*(ap(a)-v.x0)/dx;
    const y=(a)=>b.b-ph*(yp(a)-v.y0)/dy;
    const a0=ai(v.x0),a1=ai(v.x1),y0=yi(v.y0),y1=yi(v.y1);
    canvas.dataset.view=[a0,a1,y0,y1].map(v=>v.toFixed(5)).join(",");
    const style=getComputedStyle(tool);
    const theme=(n,f)=>style.getPropertyValue(n).trim()||f;
    const text=theme("--text-muted","#4c556b"),line=theme("--line","#d7deea");
    const accent=theme("--accent","#325fa6"),heavy=theme("--line-strong","#b4bdc9");
    function seg(a,c,d,e,color,dash=[]){
      ctx.strokeStyle=color;ctx.lineWidth=1;ctx.setLineDash(dash);ctx.beginPath();ctx.moveTo(a,c);ctx.lineTo(d,e);ctx.stroke();ctx.setLineDash([]);
    }
    if(isQ&&y1>a0){
      const minA=a0,maxA=Math.min(y1,a1);
      ctx.save();ctx.beginPath();ctx.rect(b.l,b.t,pw,ph);ctx.clip();
      ctx.fillStyle="#80828b29";ctx.beginPath();ctx.moveTo(x(minA),b.t);ctx.lineTo(x(maxA),b.t);
      for(let j=60;j>=0;j--){const a=minA+(maxA-minA)*j/60;ctx.lineTo(x(a),y(a));}
      ctx.closePath();ctx.fill();
      ctx.strokeStyle=heavy;ctx.setLineDash([3,3]);ctx.beginPath();
      for(let j=0;j<=40;j++){const a=minA+(maxA-minA)*j/40;ctx[j?"lineTo":"moveTo"](x(a),y(a));}
      ctx.stroke();ctx.setLineDash([]);
      if(y1>a0+(y1-y0)*.07){
        ctx.font=(narrow?"9":"11")+"px system-ui";ctx.fillStyle=text;ctx.textAlign="left";ctx.textBaseline="alphabetic";ctx.fillText("q > a",b.l+(narrow?4:10),b.t+(narrow?12:17));
      }
      ctx.restore();
    }
    ctx.font=(narrow?"10":"11")+"px system-ui";
    ctx.textAlign="right";ctx.textBaseline="middle";
    const zoomY=dy<.98;
    const ys=zoomY?compactTicks(y0,y1,5):isQ?(narrow?[0,20,40,60,80]:[0,15,30,45,60,75,90]):[0,20,40,60,120,180];
    let prev=Infinity;
    for(const t of ys){
      const q=y(t);
      if(q<b.t-1||q>b.b+1||prev-q<14)continue;
      if(!isQ&&Math.abs(q-y(state.ki))<10)continue;
      seg(b.l,q,b.r,q,line);ctx.fillStyle=text;ctx.fillText(String(t),b.l-8,q);prev=q;
    }
    const xticks=dx>=.98?(narrow?[25,50,75,100,300,1000,3000]:[25,40,60,80,100,200,500,1000,3000]):
      (a1/a0>4?[25,30,40,50,60,80,100,150,200,300,500,750,1000,1500,2000,3000]:compactTicks(a0,a1,narrow?4:6));
    prev=-Infinity;
    for(const t of xticks){
      const q=x(t);
      if(q<b.l-1||q>b.r+1||q-prev<(narrow?27:32)||Math.abs(q-x(state.ka))<13)continue;
      seg(q,b.t,q,b.b,line);
      ctx.textAlign=q<b.l+10?"left":q>b.r-18?"right":"center";ctx.textBaseline="top";ctx.fillStyle=text;
      ctx.fillText(narrow&&t>=1000?String(t/1000)+"k":String(t),q,b.b+14);prev=q;
    }
    const aBreak=x(state.ka),iBreak=y(state.ki);
    if(aBreak>=b.l&&aBreak<=b.r)seg(aBreak,b.t,aBreak,b.b,heavy,[4,3]);
    if(!isQ&&iBreak>=b.t&&iBreak<=b.b)seg(b.l,iBreak,b.r,iBreak,heavy,[4,3]);
    prev=-Infinity;
    for(const [p,q] of guides){
      const xx=x(30.07*Math.pow(p/q,2/3));
      if(xx<b.l||xx>b.r)continue;
      seg(xx,b.t,xx,b.b,accent,[3,4]);
      if(xx-prev<(narrow?15:20))continue;
      ctx.font=(narrow?"9":"11")+"px system-ui";ctx.textAlign="center";ctx.textBaseline="bottom";ctx.fillStyle=accent;
      ctx.fillText(p+":"+q,xx,b.t-5);prev=xx;
    }
    ctx.font=(narrow?"9":"10")+"px system-ui";ctx.fillStyle=text;ctx.textAlign="left";ctx.textBaseline="top";
    ctx.fillText("NEPTUNE RESONANCES",b.l,4);
    seg(b.l,b.t,b.l,b.b,heavy);seg(b.l,b.b,b.r,b.b,heavy);
    ctx.font="12px system-ui";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillStyle=text;
    ctx.fillText("Semimajor axis a (AU)",b.l+pw/2,h-9);
    ctx.save();ctx.translate(narrow?10:13,b.t+ph/2);ctx.rotate(-Math.PI/2);
    ctx.fillText(isQ?"Perihelion q (AU)":"Inclination i (°)",0,0);ctx.restore();
    positionKnee(aHandle,"a",aBreak,b);
    positionKnee(iHandle,"i",iBreak,b);
    $("#tno-plot-hint").textContent="a break: "+state.ka+" AU"+(isQ?" • linear → log":" • i break: "+state.ki+"°");
    points=[];
    ctx.save();ctx.beginPath();ctx.rect(b.l,b.t,pw,ph);ctx.clip();
    const matched=new Set(shown.map(r=>r.id));
    const needle=normalize(state.q);
    const contenders=state.cls?data.filter(r=>(!state.strict||r.unstable)&&(!needle||r.search.some(x=>x.includes(needle)))):shown;
    const packed=[];
    for(const r of contenders){
      const value=r[state.plot];if(r.a==null||value==null)continue;
      const px=x(r.a),py=y(value);if(px<b.l||px>b.r||py<b.t||py>b.b)continue;
      packed.push({x:px,y:py,r,dim:!matched.has(r.id)});
    }
    for(const dark of [true,false])for(const p of packed){
      if(p.dim!==dark)continue;
      const {r,x:px,y:py}=p;points.push(p);
      const radius=r.sednoid?4.4:shown.length<30&&!dark?3.7:r.dynamical_class==="Inner Oort Cloud"?3.5:2.1;
      ctx.fillStyle=r.sednoid?"#e7b945":colors[r.dynamical_class]||colors[""];
      ctx.globalAlpha=dark?.11:shown.length<30?.94:.68;
      ctx.beginPath();
      if(r.sednoid){
        ctx.moveTo(px,py-radius);ctx.lineTo(px+radius,py);ctx.lineTo(px,py+radius);ctx.lineTo(px-radius,py);ctx.closePath();
      }else ctx.arc(px,py,radius,0,2*Math.PI);
      ctx.fill();ctx.globalAlpha=1;
      if(r.sednoid){ctx.strokeStyle=colors[r.dynamical_class]||colors[""];ctx.lineWidth=1.3;ctx.globalAlpha=dark?.16:.9;ctx.stroke();ctx.globalAlpha=1;}
    }
    for(const p of packed){
      const active=p.r.id===state.selected;
      if(!active&&(!state.rings||!p.r.unstable))continue;
      ctx.lineWidth=active?2.3:1.45;ctx.strokeStyle=active?theme("--text","#1a2636"):"#e48029";
      ctx.globalAlpha=p.dim?.17:1;
      ctx.beginPath();ctx.arc(p.x,p.y,active?7:4.3,0,2*Math.PI);ctx.stroke();ctx.globalAlpha=1;
    }
    canvas.dataset.visiblePoints=String(packed.length);
    canvas.dataset.dimmedPoints=String(packed.filter(r=>r.dim).length);
    ctx.restore();
  }

  function nearest(ev){
    const o=canvas.getBoundingClientRect(),x=ev.clientX-o.left,y=ev.clientY-o.top;
    let best=null,dmin=ev.pointerType==="touch"?18*18:10*10;
    for(const p of points){
      const d=(p.x-x)**2+(p.y-y)**2;
      if(d+(p.dim?30:0)<dmin){dmin=d+(p.dim?30:0);best=p;}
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
  cls.addEventListener("change",()=>{
    const oldRatio=state.ratio;
    state.cls=cls.value;state.ratio="";ratio.value="";ratioWrap.hidden=state.cls!=="Resonant";
    if(oldRatio){views.q=full();views.i=full();}
    reset();
  });
  ratio.addEventListener("change",()=>{state.ratio=ratio.value;reset();fitRatio();});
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

    canvas.setAttribute("aria-label",state.plot==="q"?"Scatter plot of nominal barycentric perihelion against semimajor axis":"Scatter plot of nominal barycentric inclination against semimajor axis");
    tip.hidden=true;if(state.ratio&&views[state.plot].x0===0&&views[state.plot].x1===1)fitRatio();else renderPlot();
  }));
  function relative(ev){
    const p=canvas.getBoundingClientRect(),b=bounds;
    return {x:(ev.clientX-p.left-b.l)/b.pw,y:(b.b-(ev.clientY-p.top))/b.ph};
  }
  const inPlot=(p)=>p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1;
  const activePointers=new Map();
  let gesture=null,releaseGuard=0;
  function gestureState(){
    const a=[...activePointers.values()];
    if(!a.length){gesture=null;return;}
    const center=a.length===1?a[0]:{x:(a[0].x+a[1].x)/2,y:(a[0].y+a[1].y)/2};
    gesture={center,dist:a.length===1?null:Math.max(1,Math.hypot((a[0].x-a[1].x)*bounds.pw,(a[0].y-a[1].y)*bounds.ph)),view:{...views[state.plot]}};
  }
  function hover(ev){
    const p=nearest(ev);if(!p){tip.hidden=true;return;}
    const r=p.r;
    tip.innerHTML="<strong>"+esc(r.display_name)+"</strong><span>"+esc(displayClass(r.dynamical_class))+
      (r.neptune_resonance_ratio?" "+esc(r.neptune_resonance_ratio):"")+(r.sednoid?" · Sednoid":"")+"</span>"+
      (pooled(r)?"<span>"+pooled(r)+"</span>":"")+"<span>a "+ff(r.a,3)+" AU · "+
      (state.plot==="q"?"q "+ff(r.q,3)+" AU":"i "+ff(r.i,2)+"°")+"</span>";
    tip.hidden=false;tip.style.transform="translate("+Math.max(0,Math.min(p.x+11,canvas.clientWidth-tip.offsetWidth-4))+"px,"+Math.max(0,p.y-tip.offsetHeight-9)+"px)";
  }
  canvas.addEventListener("wheel",ev=>{
    if(!bounds||!inPlot(relative(ev)))return;
    ev.preventDefault();
    const q=relative(ev),unit=ev.deltaMode===1?16:ev.deltaMode===2?canvas.clientHeight:1;
    zoom(Math.exp(clamp(ev.deltaY*unit*.0018,-.38,.38)),q);
  },{passive:false});
  canvas.addEventListener("pointerdown",ev=>{
    if(!bounds||(ev.pointerType!=="touch"&&ev.button!==0)||activePointers.size>=2)return;
    const p=relative(ev);if(!inPlot(p))return;
    activePointers.set(ev.pointerId,p);
    canvas.setPointerCapture(ev.pointerId);
    gestureState();canvas.classList.add("is-panning");
  });
  canvas.addEventListener("pointermove",ev=>{
    if(!activePointers.has(ev.pointerId)){if(!activePointers.size)hover(ev);return;}
    activePointers.set(ev.pointerId,relative(ev));
    const a=[...activePointers.values()];
    if(!gesture)return;
    const p=a.length===1?a[0]:{x:(a[0].x+a[1].x)/2,y:(a[0].y+a[1].y)/2};
    const dd=gesture.dist&&a.length===2?Math.max(1,Math.hypot((a[0].x-a[1].x)*bounds.pw,(a[0].y-a[1].y)*bounds.ph)):null;
    if(Math.hypot((p.x-gesture.center.x)*bounds.pw,(p.y-gesture.center.y)*bounds.ph)>4||dd&&Math.abs(dd-gesture.dist)>4){
      releaseGuard=performance.now()+350;
    }
    if(releaseGuard>performance.now()){
      zoom(dd?gesture.dist/dd:1,gesture.center,p,gesture.view);
    }
  });
  function endPointer(ev){
    if(!activePointers.delete(ev.pointerId))return;
    if(!activePointers.size)canvas.classList.remove("is-panning");
    gestureState();
  }
  ["pointerup","pointercancel","lostpointercapture"].forEach(t=>canvas.addEventListener(t,endPointer));
  canvas.addEventListener("pointerleave",()=>{tip.hidden=true;});
  canvas.addEventListener("click",ev=>{
    if(performance.now()<releaseGuard)return;
    const p=nearest(ev);if(p&&!p.dim)pick(p.r.id);
    if(p&&ev.pointerType==="touch")hover(ev);
  });
  canvas.addEventListener("dblclick",ev=>{if(bounds&&inPlot(relative(ev)))resetZoom();});
  document.querySelectorAll("#tno-dynamics-tool [data-zoom]").forEach(btn=>btn.addEventListener("click",()=>{
    if(btn.dataset.zoom==="reset")resetZoom();else zoom(btn.dataset.zoom==="in"?.67:1.49,{x:.5,y:.5});
  }));
  for(const [ax,btn] of [["a",aHandle],["i",iHandle]]){
    let drag=null;
    btn.addEventListener("pointerdown",ev=>{
      if(!bounds||(ev.pointerType!=="touch"&&ev.button!==0))return;
      ev.preventDefault();btn.focus({preventScroll:true});btn.setPointerCapture(ev.pointerId);drag=ev.pointerId;
    });
    btn.addEventListener("pointermove",ev=>{
      if(ev.pointerId!==drag)return;
      const p=relative(ev),v=views[state.plot];
      const u=ax==="a"?v.x0+p.x*(v.x1-v.x0):v.y0+p.y*(v.y1-v.y0);
      setKnee(ax,kneeFromPosition(ax,u));
    });
    ["pointerup","pointercancel","lostpointercapture"].forEach(t=>btn.addEventListener(t,ev=>{if(ev.pointerId===drag)drag=null;}));
    btn.addEventListener("keydown",ev=>{
      const current=ax==="a"?state.ka:state.ki;
      const step=ev.shiftKey?10:1;
      const d={ArrowLeft:-step,ArrowDown:-step,ArrowRight:step,ArrowUp:step,PageDown:-10,PageUp:10};
      if(ev.key==="Home"){setKnee(ax,minKnee[ax]);ev.preventDefault();}
      else if(ev.key==="End"){setKnee(ax,maxKnee[ax]);ev.preventDefault();}
      else if(ev.key in d){setKnee(ax,current+d[ev.key]);ev.preventDefault();}
    });
  }

  document.addEventListener("keydown",ev=>{
    if(ev.key!=="/"||ev.defaultPrevented||ev.metaKey||ev.ctrlKey||ev.altKey||ev.target.closest("input,textarea,select,[contenteditable]"))return;
    ev.preventDefault();input.focus();
  });
  new ResizeObserver(()=>renderPlot()).observe(canvas);
  new MutationObserver(()=>renderPlot()).observe(document.documentElement,{attributes:true,attributeFilter:["class","data-theme"]});
  const read=(uri)=>fetch(uri).then(r=>{if(!r.ok)throw new Error("HTTP "+r.status);return r.text();});
  Promise.all([read(tool.dataset.src),read(tool.dataset.names)]).then(([s,names])=>{
    data=parseCsv(s,names);
    domain={a:[Math.min(25,...data.filter(r=>r.a!=null).map(r=>Math.floor(r.a))),Math.max(3000,...data.filter(r=>r.a!=null).map(r=>Math.ceil(r.a/100)*100))],
      q:[0,Math.max(90,...data.filter(r=>r.q!=null).map(r=>Math.ceil(r.q/10)*10))]};
    const present=[...new Set(data.map(r=>r.dynamical_class))].sort();
    cls.innerHTML='<option value="">All classes</option>'+present.filter(Boolean).map(k=>'<option value="'+esc(k)+'">'+esc(displayClass(k))+'</option>').join("")+
      (present.includes("")?'<option value="__none__">No class assigned</option>':"");
    const rc=new Map();
    for(const r of data)if(r.dynamical_class==="Resonant"&&r.neptune_resonance_ratio)rc.set(r.neptune_resonance_ratio,(rc.get(r.neptune_resonance_ratio)||0)+1);
    const value=(r)=>{const [a,b]=r.split(":").map(Number);return a/b;};
    const order=[...rc.keys()].sort((a,b)=>value(a)-value(b)||a.localeCompare(b));
    ratio.innerHTML='<option value="">All ratios</option>'+order.map(r=>'<option value="'+esc(r)+'">'+esc(r)+' ('+fmt(rc.get(r))+')</option>').join("");
    renderLegend();update();
  }).catch(e=>{loadError=true;count.textContent="Catalog unavailable";renderTable();console.error(e);});
})();
