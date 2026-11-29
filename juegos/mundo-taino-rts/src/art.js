// Arte de Yucayeque v2 (autor: FManuel Art), copiado tal cual de su archivo y adaptado
// para hornearlo en texturas. Dibuja con Canvas 2D en coordenadas isométricas.
/* eslint-disable */
const TW=64,TH=32;
let ctx=null;
const T0=()=>0;
const P=(gx,gy)=>({x:(gx-gy)*TW/2,y:(gx+gy)*TH/2});
const up=(p,d)=>({x:p.x,y:p.y-d});
const lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const dia=(gx,gy,s,i=0)=>[P(gx+i,gy+i),P(gx+s-i,gy+i),P(gx+s-i,gy+s-i),P(gx+i,gy+s-i)];
function poly(pts,fill,stroke,lw=1){ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=lw;ctx.stroke()}}
function ell(x,y,rx,ry,fill){ctx.beginPath();ctx.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill()}
function ln(a,b){ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke()}
function ln2(x1,y1,x2,y2){ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke()}
const rnd=k=>{const x=Math.sin(k*127.1+311.7)*43758.5453;return x-Math.floor(x)};
function cone(cx,cy,R,h){const ry=R*.5,g=ctx.createLinearGradient(cx-R,0,cx+R,0);g.addColorStop(0,'#ecc172');g.addColorStop(.5,'#c8913f');g.addColorStop(1,'#8a5a20');
 ctx.beginPath();ctx.moveTo(cx-R,cy);ctx.lineTo(cx,cy-h);ctx.lineTo(cx+R,cy);ctx.ellipse(cx,cy,R,ry,0,0,Math.PI,false);ctx.closePath();ctx.fillStyle=g;ctx.fill();
 ctx.strokeStyle='rgba(90,55,15,.45)';ctx.lineWidth=1;for(let i=1;i<12;i++){const a=Math.PI*i/12;ln2(cx,cy-h,cx+Math.cos(a)*R,cy+Math.sin(a)*ry)}
 ctx.strokeStyle='#6e4416';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(cx,cy,R,ry,0,0,Math.PI,false);ctx.stroke();ctx.lineWidth=1;ell(cx,cy-h,2.6,2,'#5e3a14')}
function hut(cx,cy,r,wh,rh){const ry=r*.5;ell(cx+7,cy+3,r*1.35,ry*1.35,'rgba(0,0,0,.28)');
 const g=ctx.createLinearGradient(cx-r,0,cx+r,0);g.addColorStop(0,'#a06a38');g.addColorStop(1,'#552f13');
 ctx.beginPath();ctx.moveTo(cx-r,cy-wh);ctx.lineTo(cx-r,cy);ctx.ellipse(cx,cy,r,ry,0,Math.PI,0,true);ctx.lineTo(cx+r,cy-wh);ctx.ellipse(cx,cy-wh,r,ry,0,0,Math.PI,false);ctx.closePath();ctx.fillStyle=g;ctx.fill();
 ctx.strokeStyle='rgba(40,20,8,.45)';for(let i=-5;i<=5;i++){const f=i/6,x=cx+r*f,dy=ry*Math.sqrt(1-f*f);ln2(x,cy-wh+dy,x,cy+dy)}
 const dw=r*.34,dh=wh*.78;ctx.fillStyle='#24120a';ctx.fillRect(cx-dw/2,cy+ry-dh,dw,dh);
 cone(cx,cy-wh,r*1.24,rh)}
const BD={
 bohio(gx,gy,s,L,c){hut(c.x,c.y,s*TW*.2+L*1.5,13+L*2,22+L*3);if(L>=3){ctx.strokeStyle='#cf9f4e';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(c.x,c.y-13-L*2,s*TW*.2+L*1.5,(s*TW*.2+L*1.5)*.5,0,.3,Math.PI-.3);ctx.stroke();ctx.lineWidth=1}},
 caney(gx,gy,s,L){const i=.32,h=20+L*4,rh=26+L*5,e=.24;
  const T=P(gx+i,gy+i),R=P(gx+s-i,gy+i),B=P(gx+s-i,gy+s-i),Lf=P(gx+i,gy+s-i),E=(x,y,dz)=>up(P(x,y),dz);
  poly([T,R,B,Lf].map(p=>({x:p.x+14,y:p.y+6})),'rgba(0,0,0,.28)');
  const Te=E(gx+i-e,gy+i-e,h-2),Re=E(gx+s-i+e,gy+i-e,h-2),Be=E(gx+s-i+e,gy+s-i+e,h-2),Le=E(gx+i-e,gy+s-i+e,h-2),P1=E(gx+i-e,gy+s/2,h+rh),P2=E(gx+s-i+e,gy+s/2,h+rh);
  poly([Te,Re,P2,P1],'#8a5a22');
  poly([Lf,B,up(B,h),up(Lf,h)],'#8a552b');poly([B,R,up(R,h),up(B,h)],'#5a3217');
  ctx.strokeStyle='rgba(40,20,8,.4)';for(let k=1;k<14;k++){const a=lerp(Lf,B,k/14);ln(a,up(a,h));const b=lerp(B,R,k/14);ln(b,up(b,h))}
  poly([lerp(Lf,B,.42),lerp(Lf,B,.58),up(lerp(Lf,B,.58),h*.72),up(lerp(Lf,B,.42),h*.72)],'#22110a');
  poly([up(R,h),up(B,h),E(gx+s-i,gy+s/2,h+rh-5)],'#6a3c1c');
  const g=ctx.createLinearGradient(0,P1.y,0,Le.y);g.addColorStop(0,'#f0c271');g.addColorStop(1,'#a06a2c');poly([Le,Be,P2,P1],g);
  ctx.strokeStyle='rgba(100,60,18,.5)';for(let k=1;k<16;k++)ln(lerp(P1,P2,k/16),lerp(Le,Be,k/16));
  for(let i=0;i<4;i++){const u=.19+i*.21;ctx.strokeStyle='#74502f6b';ctx.lineWidth=1.3;ln(lerp(P1,Le,u),lerp(P2,Be,u))}
  for(let i=0;i<130;i++){const v=rnd(i+31),u=rnd(i+40),a=lerp(P1,P2,v),b=lerp(Le,Be,v);ctx.strokeStyle=i%3?'#f6d08777':'#81542d77';ctx.lineWidth=.7;ln(lerp(a,b,u),lerp(a,b,Math.min(1,u+.06+rnd(i+50)*.09)))}
  ctx.strokeStyle='#5a3410';ctx.lineWidth=3;ln(P1,P2);ctx.lineWidth=1;
  if(L>=2){const m=up(lerp(Lf,B,.5),h*.9);ell(m.x,m.y,4.5,4.5,'#c8923e');ctx.strokeStyle='#6a3e0e';ctx.beginPath();ctx.arc(m.x,m.y,2,0,6.3);ctx.stroke()}
  if(L>=3){const p=P(gx+s-.15,gy+s-.15);ctx.strokeStyle='#3f2410';ctx.lineWidth=3;ln(p,up(p,62));ctx.lineWidth=1;ell(p.x,p.y-64,7,7,'#d29b3e');ctx.strokeStyle='#6a3e0e';ctx.beginPath();ctx.arc(p.x,p.y-64,3.5,0,6.3);ctx.stroke()}},
 conuco(gx,gy,s,L){poly(dia(gx,gy,s,.08),'#6a4224');const n=4,lf=3+L*1.3;
  for(let k=0;k<n*2-1;k++)for(let i=0;i<n;i++){const j=k-i;if(j<0||j>=n)continue;const p=P(gx+(i+.5)*s/n,gy+(j+.5)*s/n);
   ell(p.x,p.y,7,3.6,'#7d5230');ell(p.x-1,p.y-1,5,2.4,'#93643c');ctx.strokeStyle='#3d6a2a';ctx.lineWidth=1.3;ln2(p.x,p.y-1,p.x,p.y-6-L*2);
   for(let a=0;a<5;a++){const an=-Math.PI/2+(a-2)*.6;ctx.save();ctx.translate(p.x+Math.cos(an)*lf*.6,p.y-6-L*2+Math.sin(an)*lf*.6);ctx.rotate(an);ctx.fillStyle=a%2?'#5fa040':'#4b8a33';ctx.beginPath();ctx.ellipse(0,0,lf*.65,1.4,0,0,7);ctx.fill();ctx.restore()}}
  ctx.lineWidth=1},
 batea(gx,gy,s,L){const t=T0();poly(dia(gx,gy,s,.06),'#8a7356');const w=dia(gx,gy,s,.28);
  const g=ctx.createLinearGradient(w[0].x,w[0].y,w[2].x,w[2].y);g.addColorStop(0,'#4aa3c2');g.addColorStop(1,'#256984');poly(w,g,'#d9c9a4',2);
  ctx.strokeStyle='rgba(255,255,255,.35)';for(let k=0;k<3;k++){const f=((t*.3+k/3)%1);const a=lerp(w[0],w[3],f),b=lerp(w[1],w[2],f);ln(lerp(a,b,.2),lerp(a,b,.5))}
  for(let k=0;k<4+L*2;k++){const p=lerp(lerp(w[0],w[1],rnd(k+gx)),lerp(w[3],w[2],rnd(k+gy)),rnd(k*3));ctx.globalAlpha=.5+.5*Math.sin(t*4+k);ell(p.x,p.y,1.6,1.6,'#ffe27a');ctx.globalAlpha=1}
  for(let k=0;k<L;k++){const p=lerp(dia(gx,gy,s,.1)[3],dia(gx,gy,s,.1)[2],.25+k*.25);ell(p.x,p.y,9,4,'#6b3f1e');ell(p.x,p.y-1,7,2.8,'#9a6434');ell(p.x,p.y-1,2,1,'#ffd65a')}
  dia(gx,gy,s,.18).forEach((p,k)=>{ell(p.x,p.y,4,2.4,'#7d6b5a');ell(p.x-.5,p.y-.8,3,1.6,'#9a8875')})},
 batey(gx,gy,s,L){poly(dia(gx,gy,s,.05),'#cda36b');const c=P(gx+s/2,gy+s/2);ctx.strokeStyle='rgba(90,60,25,.35)';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(c.x,c.y,22,11,0,0,7);ctx.stroke();ctx.lineWidth=1;
  const d=dia(gx,gy,s,.12),n=7;const stone=(p,h)=>{ctx.fillStyle='#6f5e4d';ctx.fillRect(p.x-2.5,p.y-h,5,h);ctx.fillStyle='#8f7c68';ctx.fillRect(p.x-2.5,p.y-h,2.5,h);ell(p.x,p.y-h,2.5,1.2,'#a8957f')};
  [[0,1],[1,2],[2,3],[3,0]].forEach(([a,b])=>{for(let k=0;k<=n;k++)stone(lerp(d[a],d[b],k/n),5+L)});
  if(L>=2)[d[0],d[1],d[3]].forEach(p=>{ctx.fillStyle='#6a5a4a';ctx.fillRect(p.x-4,p.y-20,8,20);ell(p.x,p.y-20,4,2,'#9a8875');ctx.strokeStyle='#3d3025';ctx.beginPath();ctx.arc(p.x-1.5,p.y-14,1.3,0,7);ctx.arc(p.x+1.5,p.y-14,1.3,0,7);ctx.stroke();ln2(p.x-2,p.y-9,p.x+2,p.y-9)});
  ell(c.x,c.y,3.5,3.5,'#3a2210')},
 atalaya(gx,gy,s,L,c){const H=30+L*6,i=.45,pts=dia(gx,gy,s,i);ell(c.x+12,c.y+5,s*TW*.3,s*TH*.3,'rgba(0,0,0,.25)');
  ctx.strokeStyle='#4a2a12';ctx.lineWidth=4;[pts[0],pts[1],pts[3],pts[2]].forEach(p=>ln(p,up(p,H)));
  ctx.lineWidth=2;ctx.strokeStyle='#6b4020';ln(pts[3],up(pts[2],H*.6));ln(pts[2],up(pts[1],H*.6));
  const pl=dia(gx,gy,s,i-.12).map(p=>up(p,H));poly([pl[3],pl[2],up(pl[2],-5),up(pl[3],-5)],'#5e3818');poly([pl[2],pl[1],up(pl[1],-5),up(pl[2],-5)],'#462810');poly(pl,'#93623a');
  ctx.strokeStyle='#4a2a12';ctx.lineWidth=2;ln(pl[0],up(pl[0],24));ln(pl[1],up(pl[1],22));ln(pl[3],up(pl[3],22));ctx.lineWidth=1;
  cone(c.x,c.y-H-22,s*TW*.25,13+L*2)},
 cemi(gx,gy,s,L,c){const t=T0();ctx.globalAlpha=.22+.14*Math.sin(t*2.4);ell(c.x,c.y,22+L*3,11+L*1.5,'#7dff8c');ctx.globalAlpha=1;
  ell(c.x+5,c.y+2,15,6.5,'rgba(0,0,0,.3)');ell(c.x,c.y,13,6.5,'#5d4f42');ctx.fillStyle='#5d4f42';ctx.fillRect(c.x-13,c.y-6,26,6);ell(c.x,c.y-6,13,6.5,'#8a7865');
  const by=c.y-7,hh=20+L*4,g=ctx.createLinearGradient(c.x-16,0,c.x+16,0);g.addColorStop(0,'#b7a48c');g.addColorStop(1,'#6a5848');
  ctx.beginPath();ctx.moveTo(c.x-17,by);ctx.quadraticCurveTo(c.x-8,by-hh*.45,c.x+1,by-hh);ctx.quadraticCurveTo(c.x+8,by-hh*.45,c.x+17,by);ctx.quadraticCurveTo(c.x,by+5,c.x-17,by);ctx.fillStyle=g;ctx.fill();
  ctx.strokeStyle='#3e3126';ctx.lineWidth=1.3;ctx.beginPath();ctx.arc(c.x-8,by-5,2.6,0,7);ctx.stroke();ctx.beginPath();ctx.arc(c.x-1,by-5,2.6,0,7);ctx.stroke();ctx.beginPath();ctx.arc(c.x-4.5,by-1,2.5,.2,Math.PI-.2);ctx.stroke();ctx.lineWidth=1;
  for(let k=0;k<3;k++){const f=(t*.5+k/3)%1;ctx.globalAlpha=1-f;ell(c.x-14+k*14,c.y-10-f*30,1.8,1.8,'#a6ffa0');ctx.globalAlpha=1}}};
function scaffold(gx,gy,s){const p=dia(gx,gy,s,.3),h=16+s*6;ctx.strokeStyle='#7a4a22';ctx.lineWidth=3;p.forEach(q=>ln(q,up(q,h)));ctx.lineWidth=2;for(let k=0;k<4;k++)ln(up(p[k],h),up(p[(k+1)%4],h));ln(up(p[3],h*.5),up(p[2],h*.5));ln(up(p[2],h*.5),up(p[1],h*.5));ctx.lineWidth=1;
 const c=P(gx+s/2,gy+s/2);for(let k=0;k<3;k++){ell(c.x-6+k*6,c.y+2-k*2,7,2.5,'#6b3f1e');ell(c.x-12+k*6,c.y+2-k*2,2,2,'#c79a5a')}}
function rubble(b){const s=DEF[b.t].s;poly(dia(b.gx,b.gy,s,.1),'#4b3726');for(let k=0;k<9;k++){const p=P(b.gx+.3+rnd(k+b.gx*9)*(s-.6),b.gy+.3+rnd(k*7+b.gy*3)*(s-.6));ell(p.x,p.y,4+rnd(k)*3,2.5,'#6e5a48')}
 ctx.strokeStyle='#2a1a0e';ctx.lineWidth=3;for(let k=0;k<3;k++){const p=P(b.gx+s*.3+k*.3,b.gy+s*.5);ln2(p.x-8,p.y,p.x+8,p.y-4)}ctx.lineWidth=1}
function palm(p){const b=P(p.gx+.5,p.gy+.5),tx=b.x+p.l*10,ty=b.y-p.h;ell(b.x+10,b.y+3,12,5,'rgba(0,0,0,.2)');
 ctx.strokeStyle='#6e4b2a';ctx.lineWidth=5;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(b.x,b.y);ctx.quadraticCurveTo(b.x+p.l*2,b.y-p.h*.6,tx,ty);ctx.stroke();ctx.strokeStyle='#8a6438';ctx.lineWidth=1.5;for(let k=1;k<7;k++){const t=k/7;const x=b.x+(tx-b.x)*t*t,y=b.y+(ty-b.y)*t;ln2(x-2,y,x+2,y-1)}
 const t=0;for(let k=0;k<7;k++){const a=k/7*Math.PI*2+Math.sin(t+p.gx)*.05;const ex=tx+Math.cos(a)*26,ey=ty+Math.sin(a)*10+8;ctx.strokeStyle=k%2?'#2f6b2a':'#3f8a35';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(tx,ty);ctx.quadraticCurveTo((tx+ex)/2,ty-10,ex,ey);ctx.stroke()}
 for(let j=0;j<9;j++){
 const a=j*.7,dx=Math.cos(a)*25,dy=Math.sin(a)*10,shade=j%3===0?'#849e50':j%3===1?'#527d44':'#38673e';
 for(let q=1;q<=8;q++){const u=q/9,px=tx+dx*u,py=ty+dy*u-10*Math.sin(Math.PI*u);
 poly([{x:px,y:py},{x:px+dx*.12+2,y:py+5*(1-u)+3},{x:px+dx*.12,y:py+.6}],shade)}
 }
 ell(tx,ty+2,3,3,'#4a3218');ctx.lineCap='butt';ctx.lineWidth=1}
function treeSprite(seed){
 const art=document.createElement('canvas');art.width=98;art.height=102;
 const old=ctx;ctx=art.getContext('2d');ctx.translate(43,85);
 const height=32+18*rnd(seed);
 ell(9,2,25,7,'#263b302e');
 poly([{x:-5,y:0},{x:-1,y:-height},{x:4,y:-height},{x:2,y:-4},{x:6,y:0},{x:1,y:-1}], '#574c35');
 for(let i=0;i<60;i++){
  const a=i*2.39996,r=Math.sqrt(rnd(seed+i*13)),x=Math.cos(a)*24*r,y=Math.sin(a)*12*r-height;
  const shade=x/24+(y+height)/14+rnd(seed-i)*.6;
  const col=shade<-.7?'#839452':shade<0?'#637f49':shade<.65?'#4c7046':'#365e41';
  ell(x,y,6+rnd(i+seed)*7,5+rnd(i*2)*5,col);
  for(let j=0;j<3;j++)ell(x-3+j*2,y-2+rnd(i*j)*2,1.8,.8,'#b2bc7757');
 }
 ctx=old;return art;
}

export { BD, scaffold, palm, treeSprite, TW, TH };
export function withCtx(c, fn) { const old = ctx; ctx = c; try { fn(); } finally { ctx = old; } }

// Dibuja un edificio con su base, como drawB() de Yucayeque v2, en el origen P(0,0).
// stage: 'done' | 'scaffold' (cimiento recién colocado) | 'upgrade' (andamio encima).
export function drawBuilding(t, s, L, stage) {
  const c = P(s / 2, s / 2);
  if (t != 'batey' && t != 'conuco' && t != 'batea') { poly(dia(0, 0, s, .05), '#8a5c37'); poly(dia(0, 0, s, .13), '#a6754c'); }
  if (stage === 'scaffold') { scaffold(0, 0, s); return; }
  BD[t](0, 0, s, L, c);
  if (stage === 'upgrade') scaffold(0, 0, s);
}
