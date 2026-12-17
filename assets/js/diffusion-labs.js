const slider=document.querySelector('#observation');
function refresh(){
 const x=Number(slider.value), p=1/(1+Math.exp(-2*.8*x/.36)), clean=2*p-1;
 const signed=(n,k)=>Math.abs(n)<.5*Math.pow(10,-k)?(0).toFixed(k):(n>0?'+':'−')+Math.abs(n).toFixed(k);
 document.querySelector('#value-x').textContent=signed(x,2);
 document.querySelector('#prob-black').textContent=((1-p)*100).toFixed(1)+'%';
 document.querySelector('#prob-white').textContent=(p*100).toFixed(1)+'%';
 document.querySelector('#black-mass').style.width=((1-p)*100)+'%';
 document.querySelector('#noise-est').textContent=signed((x-.8*clean)/.6,3);
 document.querySelector('#clean-est').textContent=signed(clean,3);
}
slider.addEventListener('input',refresh);refresh();
(()=>{
 const get=id=>document.getElementById(id);
 const endBox=get('end-time'), countBox=get('step-count'), canvas=get('solver-plot');
 // Approximate the normal CDF, then invert the mixture CDF by bisection.
 function normal(x){
  const a=Math.abs(x)/Math.sqrt(2), t=1/(1+.3275911*a);
  const poly=(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-.284496736)*t+.254829592)*t;
  const erf=1-poly*Math.exp(-a*a);
  return (1+Math.sign(x)*erf)/2;
 }
 const start=.35, percentile=normal(start);
 function position(s){
  let lo=-4,hi=4;
  for(let k=0;k<46;k++){
   const mid=(lo+hi)/2;
   const cumulative=.5*(normal((mid-s)/(1-s))+normal((mid+s)/(1-s)));
   if(cumulative<percentile)lo=mid;else hi=mid;
  }
  return (lo+hi)/2;
 }
 function speed(x,s){return (Math.tanh(s*x/((1-s)*(1-s)))-x)/(1-s)}
 function solve(n,end,heun){
  let x=start;const h=end/n, points=[[0,x]];
  for(let i=0;i<n;i++){
   const s=i*h, first=speed(x,s);
   x+=h*(heun?.5*(first+speed(x+h*first,s+h)):first);
   points.push([s+h,x]);
  }
  return points;
 }
 function paint(){
  const palette = getComputedStyle(canvas);
  const color = name => palette.getPropertyValue('--'+name).trim();
  const end=Number(endBox.value), n=Number(countBox.value);
  const euler=solve(n,end,false), heun=solve(n,end,true);
  const curve=Array.from({length:101},(_,i)=>{const s=end*i/100;return [s,position(s)]});
  get('solver-end-label').textContent=end.toFixed(2);get('solver-step-label').textContent=n;
  for(const [id,array] of [['reference-out',curve],['euler-out',euler],['heun-out',heun]])get(id).textContent=array.at(-1)[1].toFixed(4);
  get('euler-nfe').textContent=n+' 次调用';get('heun-nfe').textContent=2*n+' 次调用';
  const w=Math.max(230,canvas.clientWidth), h=230, ratio=window.devicePixelRatio||1;
  canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
  const c=canvas.getContext('2d');c.scale(ratio,ratio);
  const all=[...curve,...euler,...heun].map(p=>p[1]);
  const ymax=Math.max(1,Math.ceil(Math.max(...all)*2)/2),ymin=Math.min(0,Math.floor(Math.min(...all)*2)/2);
  const xl=45,xr=w-15,yt=23,yb=h-34;
  const X=s=>xl+s/end*(xr-xl),Y=v=>yb-(v-ymin)/(ymax-ymin)*(yb-yt);
  c.font='12px sans-serif';c.textBaseline='middle';
  for(let j=0;j<=4;j++){const y=ymin+(ymax-ymin)*j/4;c.strokeStyle=color('line');c.beginPath();c.moveTo(xl,Y(y));c.lineTo(xr,Y(y));c.stroke();c.textAlign='right';c.fillStyle=color('muted');c.fillText(y.toFixed(2),xl-7,Y(y))}
  c.textAlign='left';c.fillText('像素值',3,10);c.fillText('0',xl,yb+16);c.textAlign='center';c.fillText('生成时间 s',(xl+xr)/2,yb+19);c.textAlign='right';c.fillText(end.toFixed(2),xr,yb+16);
  for(const [pts,col,dash] of [[curve,color('ink'),[]],[euler,color('euler'),[7,4]],[heun,color('heun'),[2,3]]]){
   c.strokeStyle=col;c.lineWidth=2.4;c.setLineDash(dash);c.beginPath();
   pts.forEach((p,i)=>{if(i===0)c.moveTo(X(p[0]),Y(p[1]));else c.lineTo(X(p[0]),Y(p[1]))});c.stroke();c.setLineDash([]);
   const last=pts.at(-1);c.beginPath();c.arc(X(end),Y(last[1]),3.5,0,Math.PI*2);c.fillStyle=col;c.fill();
  }
 }
 endBox.addEventListener('input',paint);countBox.addEventListener('input',paint);
 new MutationObserver(paint).observe(document.documentElement, {attributes:true, attributeFilter:['data-theme']});
 new ResizeObserver(paint).observe(canvas.parentElement);paint();
})();
