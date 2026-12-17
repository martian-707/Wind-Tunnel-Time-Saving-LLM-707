// Oblique schematic of a contraction, test section and diffuser. No flow solution.
export function rigDiagram() {
  const view=(x,y,z)=>[81+x+0.67*y,144-0.18*x+0.31*y-0.94*z].map(n=>n.toFixed(2)).join(',');
  const poly=(pts,attr)=>`<polygon points="${pts.map(p=>view(...p)).join(' ')}" ${attr}/>`;
  const line=(pts,attr='')=>`<polyline points="${pts.map(p=>view(...p)).join(' ')}" fill="none" ${attr}/>`;
  const frames=[[0,89,54],[20,89,54],[38,86,52],[62,74,45],[98,49,33],[116,44,30],[128,44,30],
    [148,44,30],[258,44,30],[275,44,30],[365,74,45],[384,74,45]];
  const ring=([x,w,h])=>[[x,-w,-h],[x,w,-h],[x,w,h],[x,-w,h]];
  const rail=(ix,iy,a,b)=>frames.slice(a,b).map(([x,w,h])=>[x,w*ix,h*iy]);
  const face=(u,v,a,b)=>[...rail(...u,a,b),...rail(...v,a,b).reverse()];
  const grid=(f)=>{
    const [x,w,h]=f;
    return Array.from({length:15},(_,i)=>line([[x,(i-7)*w/8,h],[x,(i-7)*w/8,-h]])+
      line([[x,-w,(i-7)*h/8],[x,w,(i-7)*h/8]])).join('');
  };
  let art=`<svg class="rig" viewBox="0 0 535 250" aria-label="Illustration of a wind tunnel with a wing model in the working section" role="img">
    <defs>
      <linearGradient id="roof" x1="0" y1="1" x2="1" y2="0"><stop stop-color="#478891" stop-opacity=".44"/><stop offset="1" stop-color="#64c4bd" stop-opacity=".13"/></linearGradient>
      <linearGradient id="side"><stop stop-color="#3d7f85" stop-opacity=".6"/><stop offset="1" stop-color="#193d48" stop-opacity=".35"/></linearGradient>
      <linearGradient id="flow"><stop stop-color="#58edd3" stop-opacity="0"/><stop offset=".39" stop-color="#7ff5df" stop-opacity=".85"/><stop offset="1" stop-color="#5eeacd" stop-opacity=".02"/></linearGradient>
      <linearGradient id="foil" x1="0" y1="0" x2=".9" y2=".5"><stop stop-color="#ffe69c"/><stop offset="1" stop-color="#ff9251"/></linearGradient>
    </defs>
    <g stroke="#8fcbc9" stroke-width="0.85" stroke-linejoin="round">`;
  for(const [a,b] of [[0,8],[7,9],[8,12]]) {
    art+=poly(face([-1,1],[1,1],a,b),'fill="url(#roof)"');
    art+=poly(face([-1,-1],[1,-1],a,b),'fill="#173f49" fill-opacity=".45"');
    art+=poly(face([1,1],[1,-1],a,b),'fill="url(#side)"');
    art+=poly(face([-1,1],[-1,-1],a,b),'fill="#335a68" fill-opacity=".18" stroke-dasharray="3 3"');
    for(let i=-4;i<=4;i++) art+=line(rail(i/5,1,a,b),'opacity=".31" stroke-width=".55"')+line(rail(1,i/5,a,b),'opacity=".23" stroke-width=".5"');
  }
  art+=poly(ring(frames[0]),'fill="#0f3642"')+'<g opacity=".26" stroke-width=".6">'+grid(frames[0])+grid(frames.at(-1))+'</g>';
  for(const i of [0,1,6,7,8,9,10,11]) {
    const [x,w,h]=frames[i];
    art+=poly(ring([x,w+2,h+2]),'fill="none" stroke-width="1.2"')+poly(ring([x+3,w+2,h+2]),'fill="none" opacity=".75"');
    art+=poly(ring([x,w-4,h-4]),'fill="none" opacity=".5"');
    for(const a of [-1,1]) for(const b of [-1,1]) {
      const [cx,cy]=view(x,w*a,h*b).split(',');
      art+=`<circle cx="${cx}" cy="${cy}" r="1.3" fill="#aed6d1" stroke="none"/>`;
    }
  }
  for(let i=-5;i<=5;i++) {
    const k=i/7;
    art+=line([[-60,0,k*54],...rail(0,k,0,7),[172,0,k*30],[191,0,k*30+(i>=0?6:-5)],[224,0,k*30+(i>=0?1:-4)],[244,0,k*30],...rail(0,k,8,12),[450,0,k*45]],'stroke="url(#flow)" stroke-width="1.3"');
  }
  art+=line([[201,0,-30],[201,0,0]],'stroke-width="4" stroke="#95b9be"');
  art+=poly([[182,-39,4],[230,-39,-3],[230,39,-3],[182,39,4]],'fill="url(#foil)" stroke="#ffcc95"');
  art+=poly([[182,39,4],[198,39,5],[230,39,-3],[192,39,-1]],'fill="#e57741" stroke="#ffc898"');
  return art+`</g><g font-family="Mono, monospace" font-size="9" fill="#a0d4d3" letter-spacing="1.5">
    <path d="M86 67 L99 36 H154 M324 155 L352 188 H434" fill="none" stroke="#75b0b6" stroke-width=".8"/>
    <circle cx="86" cy="67" r="2" fill="#c2f5e9"/><circle cx="324" cy="155" r="2" fill="#c2f5e9"/>
    <text x="101" y="29">INLET</text><text x="354" y="202">TEST SECTION</text>
    </g></svg>`;
}
