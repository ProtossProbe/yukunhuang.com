/* Client-only explorer for the nominal orbital catalog. */
(() => {
  "use strict";
  const tool=document.getElementById("tno-dynamics-tool");
  if(!tool) return;
  const $=(s)=>tool.querySelector(s);
  const queryError=$("#tno-query-error"), input=$("#tno-query"), cls=$("#tno-class");
  const count=$("#tno-count"), sizeToggle=$("#tno-scale-h"), sizeHint=$("#tno-size-note");
  const guideLayer=$("#tno-guides"), guideStatus=$("#tno-guide-status"), ratio=$("#tno-ratio"),ratioWrap=$("#tno-ratio-wrap"),aHandle=$("#tno-knee-a"),iHandle=$("#tno-knee-i");
  const canvas=$("#tno-plot"), tip=$("#tno-tip"), legend=$("#tno-legend"), selection=$("#tno-selection");
  // OrbitPlotKit palette, with a custom blue for Resonant and purple for Comet.
  const colors={
    "Classical":"#51B9DE",
    "Resonant":"#2A5DC9","Detached":"#FFE026","Scattering":"#E72C2C",
    "Centaur":"#ffb545","Comet":"#8559B5","Cometary Dynamics":"#8559B5","Inner Oort Cloud":"#AEAEAE","":"#585858",
  };
  const major=[[1,1],[3,2],[2,1],[5,2],[3,1],[4,1],[5,1],[4,3],[5,3],[7,4],[7,3],[8,3],[6,1],[7,1],[8,1],[10,1]];
  const gridLimits={p:60,q:12,order:25};
  let guideGrid=[], ratioCounts=new Map();
  const gcd=(a,b)=>b===0?a:gcd(b,a%b);
  function guideEntry(p,q,a=30.07*(p/q)**(2/3)){
    return {p,q,a,id:p+":"+q};
  }
  const state={q:"",query:null,cls:"",ratio:"",ka:100,ki:60,plot:"q",scaleH:false,selected:null};
  const nf=new Intl.NumberFormat("en-US");
  const classGroup=(s)=>["Main Classical","Inner Classical","Outer Classical"].includes(s)?"Classical":s==="Cometary Dynamics"?"Comet":s==="Scattering Disk"?"Scattering":s;
  const displayClass=(s)=>classGroup(s)||"—";
  const normalize=(s)=>String(s||"").toLowerCase().normalize("NFKD").replace(/[^a-z0-9:]/g,"");
  const numeric=(s)=>s!=null&&String(s).trim()!==""&&Number.isFinite(Number(s))?Number(s):null;
  const isTrue=(v)=>String(v).toLowerCase()==="true";
  const esc=(s)=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const ff=(x,n)=>x==null?"—":Number(x).toFixed(n);
  const fmt=(n)=>nf.format(n);
  const hSummary=(r)=>{
    const H="H = "+ff(r.H,2);
    const D=diameter(r);
    return H+(Number.isFinite(D)?" · "+displayDiameter(D):"");
  };
  const orbitSummary=(r)=>"a "+ff(r.a,1)+" au · q "+ff(r.q,1)+" au · i "+ff(r.i,0)+"°";
  function resonanceLabel(r){
    const ratio=r.neptune_resonance_ratio;
    if(r.dynamical_class!=="Resonant"||!ratio)return "";
    const hits=numeric(r.mean_a_pooled_window_hits), total=numeric(r.mean_a_pooled_window_total);
    return esc(ratio)+(hits!=null&&total>0?" ("+Math.round(100*hits/total)+"%)":"");
  }
  let maxDiameter=1;
  let data=[],shown=[],points=[],sizeLabelRects=[],bounds=null,domain={a:[25,3000],q:[0,90]},loadError=false;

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
  function albedoIndex(rows){
    const vetted=new Map(), ids=new Set();
    for(const entry of rows){
      if(!entry||typeof entry.designation!=="string"||!/^\d+$/.test(String(entry.spk_id))||
        !Number.isFinite(entry.p_v)||entry.p_v<=0||typeof entry.source!=="string"||
        !entry.source||typeof entry.url!=="string"||!entry.url.startsWith("https://"))
        throw new Error("Invalid public albedo record");
      if(vetted.has(entry.designation)||ids.has(String(entry.spk_id)))throw new Error("Duplicate public albedo record");
      vetted.set(entry.designation,entry);ids.add(String(entry.spk_id));
    }
    return vetted;
  }
  function parseCsv(s,metaText,albedos) {
    const orbital=readCsv(s,["designation","barycentric_a_au","barycentric_q_au","barycentric_i_deg","dynamical_class","unstable_10myr"]);
    const sidecar=readCsv(metaText,["designation","display_name","search_aliases","sednoid"]);
    const joined=new Map(sidecar.map(r=>[r.designation,r]));
    if(joined.size!==sidecar.length||joined.size!==orbital.length||orbital.some(r=>!joined.has(r.designation)))
      throw new Error("Object-name metadata does not match catalog");
    for(const id of albedos.keys())if(!joined.has(id))throw new Error("Albedo does not match catalog");
    return orbital.map((r,index)=>{
      const m=joined.get(r.designation);
      const name=m.display_name||r.designation;
      // Numbered minor planets have a numeric catalog designation; comet IDs are not numeric.
      const display=/^\d+$/.test(r.designation)&&name!==r.designation?"("+r.designation+") "+name:name;
      const albedo=albedos.get(r.designation)||null;
      const metadataAliases=(m.search_aliases||"").split(";");
      // The curated sidecar supplies a bare “number proper-name” alias only for named minor planets.
      // Numbered but unnamed entries instead have the “number (provisional designation)” alias.
      const properName=/^\d+$/.test(r.designation)&&metadataAliases.includes(r.designation+" "+name);
      const aliases=[r.designation,display,...metadataAliases].map(normalize);
      const cometDesignation=metadataAliases.find(x=>/^[ACPDIX]\/\d{4} [A-Z]{1,2}\d*$/.test(x));
      const provisional=metadataAliases.find(x=>/^\d{4} [A-Z]{2}\d*$/.test(x));
      const sourceId=cometDesignation||provisional||r.designation;

      return Object.assign(r,{
        id:index,display_name:display,label_name:name,proper_name:properName,source_id:sourceId,sednoid:isTrue(m.sednoid),a:numeric(r.barycentric_a_au),q:numeric(r.barycentric_q_au),i:numeric(r.barycentric_i_deg),
        e:numeric(r.barycentric_e),H:numeric(r.H_mag),albedo,resonance_pct:numeric(r.resonance_window_fraction)==null?null:100*numeric(r.resonance_window_fraction),unstable:isTrue(r.unstable_10myr),
        unbound_clone_count_10myr:numeric(r.unbound_clone_count_10myr),
        search:[...aliases,normalize(displayClass(r.dynamical_class)),r.dynamical_class==="Scattering Disk"?"scatteringdisk":"",normalize(r.neptune_resonance_ratio),isTrue(m.sednoid)?"sednoid":"",r.dynamical_class?"":"noclassunclassified"],
      });
    });
  }

  const compare={
    "<":(a,b)=>a<b, ">":(a,b)=>a>b, "<=":(a,b)=>a<=b, ">=":(a,b)=>a>=b
  };
  function parseQuery(text){
    const clauses=[], num=String.raw`[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?`;
    const op=String.raw`[<>]=?`, single=new RegExp("^([aqih])\\s*("+op+")\\s*("+num+")$","i");
    const reverse=new RegExp("^("+num+")\\s*("+op+")\\s*([aqih])$","i");
    const chain=new RegExp("^("+num+")\\s*("+op+")\\s*([aqih])\\s*("+op+")\\s*("+num+")$","i");
    const bad=(message)=>({test:()=>false,hard:true,message});
    if(!text.trim())return {test:()=>true,hard:false,message:""};
    let hard=false;
    for(const raw of text.split(",")){
      const term=raw.trim().replace(/≤/g,"<=").replace(/≥/g,">=");
      if(!term)return bad("Enter a condition after each comma, or remove the extra comma.");
      const ratioTerm=term.match(/^(\d+)\s*:\s*(\d+)$/);
      if(ratioTerm){
        const p=Number(ratioTerm[1]),q=Number(ratioTerm[2]);
        if(!Number.isSafeInteger(p)||!Number.isSafeInteger(q)||p<1||q<1)return bad("Use a positive resonance ratio, for example 3:2.");
        const value=p+":"+q;hard=true;
        clauses.push(r=>r.neptune_resonance_ratio===value);continue;
      }
      if(/[<>=]/.test(term)){
        const m=term.match(chain),one=term.match(single),rev=term.match(reverse);
        let field,left,right;
        if(m){
          field=m[3].toLowerCase();left=[Number(m[1]),m[2]];right=[m[4],Number(m[5])];
          if(m[2][0]!==m[4][0])return bad("Use a range such as 100 < a < 200, with both signs pointing the same way.");
        }else if(one){field=one[1].toLowerCase();right=[one[2],Number(one[3])];}
        else if(rev){field=rev[3].toLowerCase();left=[Number(rev[1]),rev[2]];}
        else return bad("Couldn't read “"+raw.trim()+"”. Use a > 200, q > 50, i > 30, H < 3, or a range like 100 < a < 200.");
        if(left&&!Number.isFinite(left[0])||right&&!Number.isFinite(right[1]))return bad("Enter a finite number for each orbital cut.");
        if(left&&right&&(left[1][0]==="<"&&left[0]>right[1]||left[1][0]===">"&&left[0]<right[1]))return bad("The bounds in this range are reversed.");
        if(field==="h")field="H";
        hard=true;
        clauses.push(r=>r[field]!=null&&(!left||compare[left[1]](left[0],r[field]))&&(!right||compare[right[0]](r[field],right[1])));
        continue;
      }
      if(term.includes(":"))return bad("Use a ratio such as 3:2.");
      const needle=normalize(term);
      if(!needle)return bad("Enter an object name, a ratio such as 3:2, or an orbital cut.");
      clauses.push(r=>r.search.some(x=>x.includes(needle)));
    }
    return {test:r=>clauses.every(fn=>fn(r)),hard,message:""};
  }
  const matchesClass=(r)=>!state.cls||
    (state.cls==="Sednoid"?r.sednoid:state.cls===classGroup(r.dynamical_class));
  function filter(){
    state.query=parseQuery(state.q);
    queryError.textContent=state.query.message;
    input.setAttribute("aria-invalid",String(Boolean(state.query.message)));
    shown=data.filter(r=>matchesClass(r)&&
      (!state.ratio||r.neptune_resonance_ratio===state.ratio)&&state.query.test(r));
    if(state.selected!=null&&!shown.some(r=>r.id===state.selected))state.selected=null;
  }

  function appendObjectSources(r){
    const wrap=document.createElement("span");
    wrap.className="tno-object-sources";
    const mpc=new URL("https://data.minorplanetcenter.net/explorer/");
    mpc.search=new URLSearchParams({tab:"Designated",search:r.source_id,subtab:"Observations"}).toString();
    const jplPluto=r.mean_a_status==="nominal_angle_verified_no_covariance"&&r.designation==="134340";
    const jpl=jplPluto
      ?"https://ssd.jpl.nasa.gov/horizons/app.html"
      :"https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr="+encodeURIComponent(r.source_id);
    for(const [label,href] of [["MPC Explorer",mpc.href],[jplPluto?"JPL Horizons": "JPL Small Body Database",jpl]]){
      const link=document.createElement("a");
      link.textContent=label;
      link.href=href;
      link.target="_blank";
      link.rel="noopener noreferrer";
      if(jplPluto&&label==="JPL Horizons")link.title="Select Pluto system barycenter (9) in Horizons; this orbit is not from SBDB.";
      wrap.append(link);
    }
    selection.querySelector(".tno-selected-fields").append(wrap);
  }
  function renderStatus(){
    count.textContent=loadError?"Catalog unavailable. Try the CSV download.":
      !shown.length?"No matching objects":fmt(shown.length)+(shown.length===data.length?" objects":(shown.length===1?" match":" matches")+" · "+fmt(data.length)+" total");
    const r=state.selected==null?null:data[state.selected];
    selection.hidden=!r;
    selection.innerHTML=r?'<div class="tno-selected-fields"><span><strong>'+esc(r.display_name)+'</strong>'+(r.sednoid?' · Sednoid':'')+' · '+esc(displayClass(r.dynamical_class))+
      (resonanceLabel(r)?" "+resonanceLabel(r):"")+(r.unstable?' · Strict instability':'')+
      '</span><span>'+orbitSummary(r)+'</span><span>'+hSummary(r)+'</span>'+sizeDetails(r,true)+'</div><button type="button" data-clear>Clear selection</button>':"";
    if(r)appendObjectSources(r);
  }

  function renderLegend(){
    const groups=[...new Set(data.map(r=>classGroup(r.dynamical_class)))];
    legend.innerHTML=groups.map(k=>'<span class="tno-legend-item"><i class="tno-swatch'+(state.scaleH?' hollow':'')+'" style="--dot-color:'+ (colors[k]||colors[""])+'"></i>'+esc(k?displayClass(k):"No class assigned")+'</span>').join("")+
      (data.some(r=>r.sednoid)?'<span class="tno-legend-item"><i class="tno-swatch '+(state.scaleH?'hollow':'diamond')+'" style="--dot-color:var(--tno-sednoid)"></i>Sednoid</span>':'')+
      (!state.scaleH?'<span class="tno-legend-item"><span aria-hidden="true" class="tno-cross-key">×</span>&lt;10 Myr Unstable</span>':"");
  }

  const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
  const full=()=>({x0:0,x1:1,y0:0,y1:1});
  const views={q:full(),i:full(),qi:full()};
  const minKnee={a:25,i:0},maxKnee={a:3000,i:180};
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
  const qp=(v)=>(v-domain.q[0])/(domain.q[1]-domain.q[0]);
  const qi=(u)=>domain.q[0]+u*(domain.q[1]-domain.q[0]);
  const isQx=()=>state.plot==="qi";
  const xField=()=>isQx()?"q":"a", yField=()=>state.plot==="q"?"q":"i";
  const xp=(v)=>isQx()?qp(v):ap(v), xi=(u)=>isQx()?qi(u):ai(u);
  const yp=(v)=>yField()==="q"?qp(v):ip(v), yi=(u)=>yField()==="q"?qi(u):ii(u);
  const diameter=(r)=>r.H==null?null:1329*10**(-r.H/5)/Math.sqrt(r.albedo?.p_v??.10);
  function displayDiameter(D){
    const rounded=Math.round(D/100)*100;
    return D>0&&rounded===0?"D &lt; 100 km":"D ≈ "+fmt(rounded)+" km";
  }
  function sizeDetails(r,link=false){
    if(!r.albedo)return "";
    const source=esc(r.albedo.source);
    return "<span>pᵥ = "+String(r.albedo.p_v)+" ("+
      (link?'<a href="'+esc(r.albedo.url)+'">'+source+"</a>":source)+")</span>";
  }
  // Normalize once to the full catalog: radius is exactly proportional to D.
  const sizeRadius=(r)=>{
    const D=diameter(r);
    return D==null||!Number.isFinite(D)?null:28*D/maxDiameter;
  };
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
  function fitMatches(){
    const xf=xField(),yf=yField();
    const candidates=shown.filter(r=>r[xf]!=null&&r[yf]!=null);
    if(!candidates.length)return false;
    const us=candidates.map(r=>xp(r[xf])),vs=candidates.map(r=>yp(r[yf]));
    const x0=Math.min(...us),x1=Math.max(...us),y0=Math.min(...vs),y1=Math.max(...vs);
    const hx=Math.max(.0375,(x1-x0)*.65+.004),hy=Math.max(.11,(y1-y0)*.63+.004);
    setView((x0+x1)/2-hx,(x0+x1)/2+hx,(y0+y1)/2-hy,(y0+y1)/2+hy);
    tip.hidden=true;renderPlot();return true;
  }
  function compactTicks(lo,hi,n){
    if(hi-lo<=1e-10*Math.max(1,Math.abs(lo),Math.abs(hi)))return [];
    const want=(hi-lo)/n,e=Math.floor(Math.log10(want)),d=10**e;
    const step=[1,2,2.5,5,10].map(v=>v*d).find(v=>v>=want);
    const ts=[];
    let x=Math.ceil((lo-step*.000001)/step);
    for(let j=0;j<100&&(x+j)*step<=hi+step*.000001;j++)ts.push(Number(((x+j)*step).toPrecision(10)));
    return ts;
  }
  function positionKnee(btn,ax,p,b){
    const k=ax==="a"?state.ka:state.ki;
    const enabled=ax==="a"?!isQx():yField()==="i";
    p=ax==="a"?clamp(p,b.l,b.r):clamp(p,b.t,b.b);
    btn.hidden=!enabled;
    btn.style.left=(ax==="a"?p:b.l)+"px";
    btn.style.top=(ax==="a"?b.b:p)+"px";
    btn.setAttribute("aria-valuemin",String(minKnee[ax]));
    btn.setAttribute("aria-valuemax",String(maxKnee[ax]));
    btn.setAttribute("aria-valuenow",String(k));
    btn.setAttribute("aria-valuetext",ax==="a"?(k===minKnee.a?"Fully logarithmic":k===maxKnee.a?"Fully linear":k+" astronomical units"):(k===0||k===180?"Uniform inclination scale":k+" degrees"));
  }
  function setKnee(ax,k){
    const key=ax==="a"?"ka":"ki";
    const next=clamp(Math.round(k),minKnee[ax],maxKnee[ax]);
    if(next===state[key])return;
    const old=Object.fromEntries(Object.entries(views).map(([name,v])=>[name,{x0:ai(v.x0),x1:ai(v.x1),y0:ii(v.y0),y1:ii(v.y1)}]));
    state[key]=next;
    for(const name of ["q","i","qi"]){
      const v=views[name], o=old[name];
      if(ax==="a"&&name!=="qi"){const a=v.x0===0?0:ap(o.x0),z=v.x1===1?1:ap(o.x1);v.x0=clamp(a,0,1);v.x1=clamp(z,0,1);}
      else if(ax==="i"&&name!=="q"){v.y0=v.y0===0?0:clamp(ip(o.y0),0,1);v.y1=v.y1===1?1:clamp(ip(o.y1),0,1);}
    }
    tip.hidden=true;renderPlot();
  }

  const labels=new Map();
  function visibleGuides(x,b,dx,narrow,visibleRatios){
    const inset=narrow?18:22;
    const floorWidth=narrow?32:37;
    const capOrder=dx>.35?5:dx>.15?10:dx>.07?25:Infinity;
    const ordered=guideGrid.filter(g=>visibleRatios.has(g.id)).sort((a,z)=>
      Number(z.id===state.ratio)-Number(a.id===state.ratio)||
      majorIndex(a)-majorIndex(z)||Math.abs(a.p-a.q)-Math.abs(z.p-z.q)||a.p+a.q-z.p-z.q);
    const placed=[], rows=Array.from({length:b.t>60?3:2},()=>[]);
    const budget=dx>.68?(narrow?11:16):Infinity;
    for(const g of ordered){
      if(placed.length>=budget)break;
      if(visibleRatios.size>12&&g.id!==state.ratio&&majorIndex(g)===Infinity&&Math.abs(g.p-g.q)>capOrder)continue;
      const px=x(g.a);
      if(px<b.l-.01||px>b.r+.01)continue;
      const width=Math.max(floorWidth,g.id.length*(narrow?6:7)+12), cx=clamp(px,b.l+Math.max(inset,width/2),b.r-Math.max(inset,width/2));
      const row=rows.findIndex(used=>used.every(z=>Math.abs(z.cx-cx)>=(z.width+width)/2+3));
      if(row<0)continue;
      const point={g,px,cx,row,width,members:visibleRatios.get(g.id)};
      rows[row].push(point);placed.push(point);
    }
    return placed;
  }
  function majorIndex(g){
    const p=major.findIndex(([a,b])=>g.p===a&&g.q===b);
    return p<0?Infinity:p;
  }
  function syncGuideLabels(placed){
    const visible=new Set(placed.map(z=>z.g.id));
    for(const [id,button] of labels)if(!visible.has(id)){button.remove();labels.delete(id);}
    for(const {g,cx,row,width,members} of placed.sort((a,z)=>a.px-z.px)){
      let button=labels.get(g.id);
      if(!button){
        button=document.createElement("button");
        button.type="button";button.className="tno-guide";button.dataset.guide=g.id;
        button.textContent=g.id;button.addEventListener("click",()=>chooseRatio(g.id));
        labels.set(g.id,button);guideLayer.append(button);
      }
      button.setAttribute("aria-pressed",String(state.ratio===g.id));
      button.title=g.id+" Neptune resonance · nominal "+g.a.toFixed(2)+" au · "+fmt(members)+(members===1?" plotted object":" plotted objects");
      button.setAttribute("aria-label",button.title);
      button.style.left=cx+"px";button.style.top=(15+row*20)+"px";button.style.width=width+"px";
    }
    canvas.dataset.guideCount=String(placed.length);
  }
  function chooseRatio(id){
    state.ratio=id;
    guideStatus.textContent="";
    if(id){
      state.cls="Resonant";updateClassButtons();ratioWrap.hidden=false;
    }
    ratio.value=id;
    update();
    if(!fitMatches()&&id)guideStatus.textContent="No "+id+" objects match the current filters.";
  }
  // Match frozen table keys, including numbered 2000 CR105, 2008 KV42, and 2012 DR30.
  const pinnedLabels=new Map([["2023 KQ14",0],["2021 RR205",1],["2014 SR349",2],["148209",3],["2013 SY99",4],["528219",5],["668643",6]]);
  function drawSizeLabels(ctx,packed,b,narrow,sednoidGold){
    if(!state.scaleH)return [];
    const fw=narrow?10:11, rowH=fw+5, used=[], inset=3;
    const pinned=p=>pinnedLabels.has(p.r.designation);
    const priority=p=>pinnedLabels.get(p.r.designation)??pinnedLabels.size;
    const ranked=packed.filter(p=>pinned(p)||!p.dim&&p.r.label_name&&(p.r.proper_name||p.r.H!=null&&p.r.H<=4.5))
      .sort((a,z)=>priority(a)-priority(z)||Number(z.r.proper_name)-Number(a.r.proper_name)||z.radius-a.radius||a.r.label_name.localeCompare(z.r.label_name));
    ctx.save();ctx.font="600 "+fw+"px system-ui";ctx.textAlign="left";ctx.textBaseline="middle";
    for(const p of ranked){
      const title=p.r.label_name, width=Math.ceil(ctx.measureText(title).width)+7, gap=p.radius+6;
      if(width>b.r-b.l-2*inset)continue;
      const offsets=[
        [gap,-rowH/2],[-gap-width,-rowH/2],[-width/2,-gap-rowH],[-width/2,gap],
        [gap,-gap-rowH/3],[-gap-width,-gap-rowH/3],[gap,gap-rowH*2/3],[-gap-width,gap-rowH*2/3],
      ];
      if(pinned(p)){
        // Try nearby alternatives, then scan the viewport for a free row if the cluster is crowded.
        for(let r=2;r<=7;r++)for(const [dx,dy] of offsets.slice(0,8))offsets.push([r*dx,r*dy]);
        for(let y=b.t+inset;y+rowH<=b.b-inset;y+=rowH+3){
          for(let x=b.l+inset;x+width<=b.r-inset;x+=width+4)offsets.push([x-p.x,y-p.y]);
        }
      }
      for(const [dx,dy] of offsets){
        const x=pinned(p)?clamp(p.x+dx,b.l+inset,b.r-inset-width):p.x+dx;
        const y=pinned(p)?clamp(p.y+dy,b.t+inset,b.b-inset-rowH):p.y+dy;
        const right=x+width,bottom=y+rowH;
        if(x<b.l+inset||y<b.t+inset||right>b.r-inset||bottom>b.b-inset)continue;
        if(used.some(t=>x<t.right+3&&right>t.x-3&&y<t.bottom+2&&bottom>t.y-2))continue;
        // Non-label-eligible faint rings should not crowd out object names.
        if(!pinned(p)&&ranked.some(z=>{
          if(z===p||!z.radius)return false;
          const xx=clamp(z.x,x,right),yy=clamp(z.y,y,bottom);
          return (z.x-xx)**2+(z.y-yy)**2<(z.radius+2)**2;
        }))continue;
        const baseline=y+rowH/2;
        ctx.fillStyle=p.r.sednoid?sednoidGold:(colors[classGroup(p.r.dynamical_class)]||colors[""]);
        const end=[clamp(p.x,x,right),clamp(p.y,y,bottom)];
        if(pinned(p)&&Math.hypot(end[0]-p.x,end[1]-p.y)>p.radius+18){
          ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=.75;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(...end);ctx.stroke();
        }
        ctx.fillText(title,x+3,baseline);
        used.push({id:p.r.designation,name:title,x,y,right,bottom});
        break;
      }
    }
    ctx.restore();
    return used;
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
    const isQ=state.plot==="q",qOnX=isQx(),xf=xField(),yf=yField(),narrow=w<560;
    const b={l:narrow?47:60,t:qOnX?16:narrow&&state.ka===minKnee.a?79:59,r:w-13,b:h-57};
    const pw=b.r-b.l,ph=b.b-b.t,v=views[state.plot],dx=v.x1-v.x0,dy=v.y1-v.y0;
    bounds={...b,pw,ph};
    const x=(a)=>b.l+pw*(xp(a)-v.x0)/dx;
    const y=(a)=>b.b-ph*(yp(a)-v.y0)/dy;
    const [axisLo,axisHi]=domain[xf];
    const a0=v.x0===0?axisLo:xi(v.x0),a1=v.x1===1?axisHi:xi(v.x1),y0=yi(v.y0),y1=yi(v.y1);
    canvas.dataset.view=[a0,a1,y0,y1].map(v=>v.toFixed(5)).join(",");
    const style=getComputedStyle(tool);
    const theme=(n,f)=>style.getPropertyValue(n).trim()||f;
    const sednoidGold=theme("--tno-sednoid","#A26913");
    const text=theme("--text-muted","#4c556b"),line=theme("--line","#d7deea");
    const heavy=theme("--line-strong","#b4bdc9");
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
        ctx.font=(narrow?"9":"11")+"px system-ui";ctx.fillStyle=text;ctx.textAlign="left";ctx.textBaseline="alphabetic";ctx.fillText("Unphysical",b.l+(narrow?4:10),b.t+(narrow?12:17));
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
      if(!isQ&&state.ki>0&&state.ki<180&&Math.abs(q-y(state.ki))<10)continue;
      seg(b.l,q,b.r,q,line);ctx.fillStyle=text;ctx.fillText(String(t),b.l-8,q);prev=q;
    }
    const aHybrid=!qOnX&&state.ka>minKnee.a&&state.ka<maxKnee.a;
    const iHybrid=state.ki>0&&state.ki<180;
    const roundLinear=compactTicks(a0,qOnX?a1:Math.min(a1,state.ka),narrow?4:7);
    const logTicks=[];
    for(let exp=Math.floor(Math.log10(Math.max(a0,state.ka)));!qOnX&&10**exp<=a1;exp++)
      for(const m of [1,2,3,5,7])if(m*10**exp>=Math.max(a0,state.ka)&&m*10**exp<=a1)logTicks.push(m*10**exp);
    const aBreak=x(state.ka),iBreak=y(state.ki);
    const xticks=[...new Set([a0===axisLo?a0:null,...roundLinear,...logTicks,a1===axisHi?a1:null].filter(v=>v!=null))].sort((a,z)=>a-z);
    prev=-Infinity;
    for(const t of xticks){
      const q=x(t);
      if(q<b.l-1||q>b.r+1||q-prev<(narrow?27:32)||aHybrid&&Math.abs(q-aBreak)<13)continue;
      if(t!==axisHi&&a1===axisHi&&q>b.r-(narrow?38:52))continue;
      seg(q,b.t,q,b.b,line);
      ctx.textAlign=q<b.l+10?"left":q>b.r-18?"right":"center";ctx.textBaseline="top";ctx.fillStyle=text;
      ctx.fillText(narrow&&t>=1000?String(t/1000)+"k":String(t),q,b.b+14);prev=q;
    }
    if(aHybrid&&aBreak>=b.l&&aBreak<=b.r)seg(aBreak,b.t,aBreak,b.b,heavy,[4,3]);
    if(!isQ&&iHybrid&&iBreak>=b.t&&iBreak<=b.b)seg(b.l,iBreak,b.r,iBreak,heavy,[4,3]);
    const matched=new Set(shown.map(r=>r.id));
    const contenders=state.cls&&state.query?data.filter(r=>state.query.test(r)):shown;
    const packed=[];
    for(const r of contenders){
      const value=r[yf];if(r[xf]==null||value==null)continue;
      const px=x(r[xf]),py=y(value);if(px<b.l||px>b.r||py<b.t||py>b.b)continue;
      packed.push({x:px,y:py,r,dim:!matched.has(r.id)});
    }
    const visibleRatios=new Map();
    for(const {r} of packed){
      if(r.dynamical_class!=="Resonant"||!r.neptune_resonance_ratio)continue;
      const id=r.neptune_resonance_ratio;
      visibleRatios.set(id,(visibleRatios.get(id)||0)+1);
    }
    const candidates=qOnX?[]:visibleGuides(x,b,dx,narrow,visibleRatios);
    syncGuideLabels(candidates);
    for(const {g,px} of candidates)seg(px,b.t,px,b.b,state.ratio===g.id?colors.Resonant:colors.Resonant+"8c",[3,4]);
    ctx.font=(narrow?"9":"10")+"px system-ui";ctx.fillStyle=text;ctx.textAlign="left";ctx.textBaseline="top";
    if(!qOnX)ctx.fillText("NEPTUNE RESONANCES",b.l,4);
    seg(b.l,b.t,b.l,b.b,heavy);seg(b.l,b.b,b.r,b.b,heavy);
    ctx.font="12px system-ui";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillStyle=text;
    ctx.fillText(qOnX?"Perihelion q (au)":"Semimajor axis a (au)",b.l+pw/2,h-9);
    ctx.save();ctx.translate(narrow?10:13,b.t+ph/2);ctx.rotate(-Math.PI/2);
    ctx.fillText(isQ?"Perihelion q (au)":"Inclination i (°)",0,0);ctx.restore();
    positionKnee(aHandle,"a",aBreak,b);
    positionKnee(iHandle,"i",iBreak,b);
    guideLayer.hidden=qOnX;guideStatus.hidden=qOnX;
    $("#tno-plot-hint").textContent=(qOnX?"q: linear":aHybrid?"a: linear to "+state.ka+" au, then log":state.ka===minKnee.a?"a: logarithmic":"a: linear")+(isQ?"":iHybrid?" • i: compressed above "+state.ki+"°":" • i: uniform");
    points=[];
    ctx.save();ctx.beginPath();ctx.rect(b.l,b.t,pw,ph);ctx.clip();
    for(const dark of [true,false])for(const p of packed){
      if(p.dim!==dark)continue;
      const {r,x:px,y:py}=p;points.push(p);
      const radius=state.scaleH?sizeRadius(r):r.sednoid?4.4:shown.length<30&&!dark?3.7:r.dynamical_class==="Inner Oort Cloud"?3.5:2.1;
      const color=colors[classGroup(r.dynamical_class)]||colors[""];
      p.radius=radius??0;
      if(radius==null)continue;
      ctx.globalAlpha=dark?.11:state.scaleH?.88:r.sednoid?1:shown.length<30?.94:.74;
      ctx.beginPath();
      if(state.scaleH){
        ctx.strokeStyle=r.sednoid?sednoidGold:color;ctx.lineWidth=.075*radius;ctx.arc(px,py,radius,0,2*Math.PI);ctx.stroke();
      }else{
        ctx.fillStyle=r.sednoid?sednoidGold:color;
        if(r.sednoid){
          ctx.moveTo(px,py-radius);ctx.lineTo(px+radius,py);ctx.lineTo(px,py+radius);ctx.lineTo(px-radius,py);ctx.closePath();
        }else ctx.arc(px,py,radius,0,2*Math.PI);
        ctx.fill();
      }
      ctx.globalAlpha=1;
    }
    let crossCount=0;
    for(const p of packed){
      const active=p.r.id===state.selected;
      ctx.globalAlpha=p.dim?.11:1;
      if(p.r.unstable&&!state.scaleH){
        const offset=state.scaleH?Math.max(6,p.radius+3):6;
        const px=p.x+(p.x>b.r-offset-5?-offset:offset),py=p.y+(p.y<b.t+offset+5?offset:-offset);
        const d=3;
        ctx.lineWidth=1.75;ctx.strokeStyle=colors[classGroup(p.r.dynamical_class)]||colors[""];ctx.beginPath();
        ctx.moveTo(px-d,py-d);ctx.lineTo(px+d,py+d);
        ctx.moveTo(px+d,py-d);ctx.lineTo(px-d,py+d);ctx.stroke();crossCount++;
      }
      if(active){
        ctx.lineWidth=1.5;ctx.strokeStyle=theme("--text","#1a2636");ctx.beginPath();
        for(const dx of [-1,1])for(const dy of [-1,1]){
          ctx.moveTo(p.x+dx*8,p.y+dy*4);ctx.lineTo(p.x+dx*8,p.y+dy*8);ctx.lineTo(p.x+dx*4,p.y+dy*8);
        }
        ctx.stroke();
      }
      ctx.globalAlpha=1;
    }
    sizeLabelRects=drawSizeLabels(ctx,packed,b,narrow,sednoidGold);
    canvas.dataset.sizeLabels=JSON.stringify(sizeLabelRects);
    canvas.dataset.markerMode=state.scaleH?"H-outline":"standard";
    canvas.dataset.instabilityMarks=String(crossCount);
    canvas.dataset.visiblePoints=String(packed.length);
    canvas.dataset.dimmedPoints=String(packed.filter(r=>r.dim).length);
    ctx.restore();
  }

  function nearest(ev){
    const o=canvas.getBoundingClientRect(),x=ev.clientX-o.left,y=ev.clientY-o.top;
    const label=sizeLabelRects.find(t=>x>=t.x&&x<=t.right&&y>=t.y&&y<=t.bottom);
    if(label)return points.find(p=>p.r.designation===label.id)||null;
    let best=null,dmin=ev.pointerType==="touch"?18*18:10*10;
    for(const p of points){
      const d=(p.x-x)**2+(p.y-y)**2;
      if(d+(p.dim?30:0)<dmin){dmin=d+(p.dim?30:0);best=p;}
    }
    return best;
  }
  function pick(id){
    if(!shown.some(r=>r.id===id))return;
    state.selected=id;renderStatus();renderPlot();
  }
  function update(){tip.hidden=true;filter();renderStatus();renderPlot();}
  input.addEventListener("input",()=>{state.q=input.value;update();});
  input.addEventListener("keydown",ev=>{if(ev.key==="Enter"&&shown.length===1){ev.preventDefault();pick(shown[0].id);}});
  function updateClassButtons(){
    for(const button of cls.querySelectorAll("button[data-class]"))
      button.setAttribute("aria-pressed",String(button.dataset.class===state.cls));
  }
  function chooseClass(value){
    const requested=state.cls===value?"":value;
    state.cls=requested;state.ratio="";ratio.value="";ratioWrap.hidden=requested!=="Resonant";guideStatus.textContent="";
    if(!requested){views.q=full();views.i=full();views.qi=full();}
    updateClassButtons();update();
    if(requested&&fitMatches()){
      for(const name of Object.keys(views))if(name!==state.plot)views[name]=full();
    }
  }
  cls.addEventListener("click",ev=>{
    const button=ev.target.closest("button[data-class]");
    if(button&&cls.contains(button))chooseClass(button.dataset.class);
  });
  cls.addEventListener("keydown",ev=>{
    if(!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Home","End"].includes(ev.key))return;
    const buttons=[...cls.querySelectorAll("button[data-class]")], index=buttons.indexOf(ev.target);
    if(index<0)return;
    const step=ev.key==="ArrowLeft"||ev.key==="ArrowUp"?-1:1;
    const next=ev.key==="Home"?0:ev.key==="End"?buttons.length-1:(index+step+buttons.length)%buttons.length;
    ev.preventDefault();buttons[next].focus();
  });
  ratio.addEventListener("change",()=>chooseRatio(ratio.value));
  sizeToggle.addEventListener("change",()=>{state.scaleH=sizeToggle.checked;sizeHint.hidden=!state.scaleH;renderLegend();update();});
  selection.addEventListener("click",ev=>{if(ev.target.closest("[data-clear]")){state.selected=null;renderStatus();renderPlot();}});
  tool.querySelectorAll("[data-plot]").forEach(btn=>btn.addEventListener("click",()=>{
    state.plot=btn.dataset.plot;
    tool.querySelectorAll("[data-plot]").forEach(b=>b.setAttribute("aria-pressed",String(b===btn)));

    canvas.setAttribute("aria-label",state.plot==="q"?"Scatter plot of nominal barycentric perihelion against semimajor axis":isQx()?"Scatter plot of nominal barycentric inclination against perihelion":"Scatter plot of nominal barycentric inclination against semimajor axis");
    tip.hidden=true;if(!state.cls||views[state.plot].x0!==0||views[state.plot].x1!==1||!fitMatches())renderPlot();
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
      (resonanceLabel(r)?" "+resonanceLabel(r):"")+(r.sednoid?" · Sednoid":"")+(r.unstable?" · Strict instability":"")+"</span>"+
      "<span>"+orbitSummary(r)+"</span><span>"+hSummary(r)+"</span>"+sizeDetails(r);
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
    let drag=null,dragView=null,dragBounds=null;
    btn.addEventListener("pointerdown",ev=>{
      if(!bounds||(ev.pointerType!=="touch"&&ev.button!==0))return;
      ev.preventDefault();btn.focus({preventScroll:true});btn.setPointerCapture(ev.pointerId);drag=ev.pointerId;dragView={...views[state.plot]};
      const re=canvas.getBoundingClientRect();dragBounds={...bounds,left:re.left,top:re.top};
    });
    btn.addEventListener("pointermove",ev=>{
      if(ev.pointerId!==drag)return;
      const v=dragView,b=dragBounds;
      const c=ax==="a"?(ev.clientX-b.left-b.l)/b.pw:(b.b-(ev.clientY-b.top))/b.ph;
      const pixel=ax==="a"?b.pw:b.ph;
      const u=ax==="a"?v.x0+c*(v.x1-v.x0):v.y0+c*(v.y1-v.y0);
      setKnee(ax,c<=1.5/pixel?minKnee[ax]:c>=1-1.5/pixel?maxKnee[ax]:kneeFromPosition(ax,u));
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

  const figure=$("#tno-figure"), fullscreen=$("#tno-fullscreen"), fullscreenDialog=$("#tno-fullscreen-dialog");
  let fullscreenSession=null;
  function fullscreenResize(){requestAnimationFrame(()=>renderPlot());}
  function syncFullscreen(isOpen){
    figure.classList.toggle("tno-expanded",isOpen);
    fullscreen.setAttribute("aria-pressed",String(isOpen));
    fullscreen.textContent=isOpen?"Exit Fullscreen":"Fullscreen";
    fullscreen.focus({preventScroll:true});
    fullscreenResize();
  }
  function restoreFullscreen(){
    const s=fullscreenSession;if(!s)return;
    fullscreenSession=null;
    if(figure.parentNode!==s.parent)s.parent.insertBefore(figure,s.next);
    if(fullscreenDialog.open)fullscreenDialog.close();
    figure.classList.remove("tno-fullscreen-fixed");
    if(s.bodyOverflow!=null)document.body.style.overflow=s.bodyOverflow;
    for(const el of s.hiddenBackground||[])el.inert=false;
    syncFullscreen(false);
    window.scrollTo({left:s.x,top:s.y,behavior:"instant"});
  }
  function fixedFullscreen(s){
    s.mode="fixed";
    figure.classList.add("tno-fullscreen-fixed");
    s.hiddenBackground=[];
    for(let node=figure;node.parentElement&&node!==document.body;node=node.parentElement){
      for(const sibling of node.parentElement.children){
        if(sibling!==node&&!sibling.inert){sibling.inert=true;s.hiddenBackground.push(sibling);}
      }
    }
  }
  function fallbackFullscreen(s){
    if(fullscreenSession!==s)return;
    s.bodyOverflow=document.body.style.overflow;
    document.body.style.overflow="hidden";
    if(typeof fullscreenDialog.showModal==="function"){
      fullscreenDialog.append(figure);
      try{fullscreenDialog.showModal();s.mode="dialog";}
      catch{s.parent.insertBefore(figure,s.next);fixedFullscreen(s);}
    }else{fixedFullscreen(s);}
    syncFullscreen(true);
  }
  fullscreen.addEventListener("click",async()=>{
    if(fullscreenSession){
      if(document.fullscreenElement===figure){await document.exitFullscreen();return;}
      restoreFullscreen();return;
    }
    const s={parent:figure.parentNode,next:figure.nextSibling,x:window.scrollX,y:window.scrollY,mode:"pending"};
    fullscreenSession=s;
    if(document.fullscreenEnabled&&typeof figure.requestFullscreen==="function"){
      try{await figure.requestFullscreen();if(fullscreenSession===s){s.mode="native";syncFullscreen(true);}return;}
      catch{/* Older mobile browsers and restrictive embeddings use the modal. */}
    }
    fallbackFullscreen(s);
  });
  document.addEventListener("fullscreenchange",()=>{
    if(document.fullscreenElement===figure&&fullscreenSession){fullscreenSession.mode="native";syncFullscreen(true);}
    else if(fullscreenSession?.mode==="native")restoreFullscreen();
  });
  fullscreenDialog.addEventListener("cancel",ev=>{ev.preventDefault();restoreFullscreen();});
  fullscreenDialog.addEventListener("close",()=>{if(fullscreenSession?.mode==="dialog")restoreFullscreen();});
  document.addEventListener("keydown",ev=>{
    if(!fullscreenSession)return;
    if(ev.key==="Escape"&&fullscreenSession.mode!=="native"){ev.preventDefault();restoreFullscreen();return;}
    if(ev.key==="Tab"&&fullscreenSession.mode!=="dialog"){
      const nodes=[...figure.querySelectorAll("button,input,select,a[href]")].filter(n=>!n.disabled&&n.getClientRects().length&&n.tabIndex>=0);
      const end=ev.shiftKey?nodes[0]:nodes.at(-1);
      if(nodes.length&&(document.activeElement===end||!figure.contains(document.activeElement))){
        ev.preventDefault();(ev.shiftKey?nodes.at(-1):nodes[0]).focus();
      }
    }
  });
  document.addEventListener("keydown",ev=>{
    if(fullscreenSession||ev.key!=="/"||ev.defaultPrevented||ev.metaKey||ev.ctrlKey||ev.altKey||ev.target.closest("input,textarea,select,[contenteditable]"))return;
    ev.preventDefault();input.focus();
  });
  new ResizeObserver(()=>renderPlot()).observe(canvas);
  new MutationObserver(()=>renderPlot()).observe(document.documentElement,{attributes:true,attributeFilter:["class","data-theme"]});
  const read=(uri)=>fetch(uri).then(r=>{if(!r.ok)throw new Error("HTTP "+r.status);return r.text();});
  const readAlbedos=read(tool.dataset.albedos).then(text=>albedoIndex(JSON.parse(text))).catch(e=>{
    sizeHint.textContent="Published albedo references could not load. Sizes here use 10% albedo; objects without H have no size circle.";
    console.warn(e);return new Map();
  });
  Promise.all([read(tool.dataset.src),read(tool.dataset.names),readAlbedos]).then(([s,names,albedos])=>{
    data=parseCsv(s,names,albedos);
    maxDiameter=Math.max(1,...data.map(diameter).filter(Number.isFinite));
    domain={a:[Math.min(25,...data.filter(r=>r.a!=null).map(r=>Math.floor(r.a))),Math.max(3000,...data.filter(r=>r.a!=null).map(r=>Math.ceil(r.a/100)*100))],
      q:[0,Math.max(90,...data.filter(r=>r.q!=null).map(r=>Math.ceil(r.q/10)*10))]};
    const pills=[["Classical","Cla."],["Resonant","Res."],["Detached","Det."],["Scattering","Sca."],["Sednoid","Sed."]];
    cls.innerHTML=pills.map(([key,short])=>'<button type="button" data-class="'+esc(key)+'" aria-label="'+esc(key)+'" title="'+esc(key)+'" aria-pressed="false">'+
      '<span class="tno-class-full">'+esc(key)+'</span><span class="tno-class-short" aria-hidden="true">'+esc(short)+'</span></button>').join("");
    updateClassButtons();
    minKnee.a=domain.a[0];maxKnee.a=domain.a[1];
    const rc=ratioCounts;
    for(const r of data)if(r.dynamical_class==="Resonant"&&r.neptune_resonance_ratio)rc.set(r.neptune_resonance_ratio,(rc.get(r.neptune_resonance_ratio)||0)+1);
    const value=(r)=>{const [a,b]=r.split(":").map(Number);return a/b;};
    const order=[...rc.keys()].sort((a,b)=>value(a)-value(b)||a.localeCompare(b));
    ratio.innerHTML='<option value="">All ratios</option>'+order.map(r=>'<option value="'+esc(r)+'">'+esc(r)+' ('+fmt(rc.get(r))+')</option>').join("");
    guideGrid=[];
    for(let p=1;p<=gridLimits.p;p++) for(let q=1;q<=gridLimits.q;q++)
      if(gcd(p,q)===1&&Math.abs(p-q)<=gridLimits.order)guideGrid.push(guideEntry(p,q));
    canvas.dataset.guideUniverse=String(guideGrid.length);
    renderLegend();update();
  }).catch(e=>{loadError=true;renderStatus();console.error(e);});
})();
