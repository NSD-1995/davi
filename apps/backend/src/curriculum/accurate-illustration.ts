import { BadRequestException } from '@nestjs/common';
/** Source-constrained mathematical diagrams. These are real PNG illustrations, not model fallbacks. */
export async function accurateIllustration(topic:{title:string;subtopics:string[];sourceEvidence?:string}){
 const source=[topic.title,...topic.subtopics,topic.sourceEvidence||''].join(' '),canvas=require('@napi-rs/canvas').createCanvas(768,512),ctx=canvas.getContext('2d');ctx.fillStyle='#fffdf6';ctx.fillRect(0,0,768,512);ctx.fillStyle='#153f51';ctx.font='bold 30px Arial';ctx.fillText(topic.title.slice(0,35),30,50);
 const shapes=['circle','square','triangle'].filter(shape=>new RegExp('\\b'+shape+'s?\\b','i').test(source));
 if(/shape/i.test(topic.title)&&shapes.length){
  shapes.forEach((shape,i)=>{const x=135+i*240,y=240;ctx.fillStyle=['#177e78','#edb346','#df7a6e'][i];ctx.beginPath();if(shape==='circle')ctx.arc(x,y,75,0,2*Math.PI);else if(shape==='square')ctx.rect(x-75,y-75,150,150);else{ctx.moveTo(x,y-85);ctx.lineTo(x+85,y+70);ctx.lineTo(x-85,y+70);ctx.closePath();}ctx.fill();ctx.fillStyle='#153f51';ctx.font='26px Arial';ctx.fillText(shape,x-50,370);});
 }else{
  const range=source.match(/(\d+)\s*[–—-]\s*(\d+)/);if(!/count|number|quantit/i.test(topic.title)||!range)throw new BadRequestException('Exact diagrams support source-specified counting ranges and named shapes. Use the configured image model for other illustrations.');
  const start=Number(range[1]),quantity=Number(range[2]);if(start<0||start>quantity||quantity<1||quantity>20)throw new BadRequestException('Exact counting illustrations support ordered source ranges within 0–20.');
  if(quantity<=5){for(let n=start;n<=quantity;n++){const y=105+(n-start)*66;ctx.fillStyle='#153f51';ctx.font='bold 34px Arial';ctx.fillText(String(n),40,y+12);for(let i=0;i<n;i++){const x=145+i*110;ctx.fillStyle='#D76950';ctx.beginPath();ctx.ellipse(x-8,y,17,22,-.18,0,2*Math.PI);ctx.fill();ctx.beginPath();ctx.ellipse(x+8,y,17,22,.18,0,2*Math.PI);ctx.fill();ctx.strokeStyle='#795337';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x,y-18);ctx.lineTo(x+3,y-30);ctx.stroke();ctx.fillStyle='#55915C';ctx.beginPath();ctx.ellipse(x+13,y-26,10,4,-.5,0,2*Math.PI);ctx.fill();}}}
  else{for(let i=0;i<quantity;i++){ctx.beginPath();ctx.fillStyle='#177e78';ctx.arc(95+(i%5)*140,160+Math.floor(i/5)*85,28,0,Math.PI*2);ctx.fill();}ctx.fillStyle='#153f51';ctx.font='30px Arial';ctx.fillText(String(quantity),680,470);}
 }
 return canvas.toBuffer('image/png') as Buffer;
}
