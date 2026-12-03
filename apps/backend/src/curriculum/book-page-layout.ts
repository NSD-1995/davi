import { SubjectBookStyle,topicBookPlan } from './subject-book-styles';
/** PDFKit receives semantic text only. AI never supplies markup, positions or executable content. */
export function renderTopicPage(doc:any,options:{topic:any;style:SubjectBookStyle;plan:unknown;images:Buffer[];left:number;right:number;top:number;bottom:number;small:boolean;bookType:string;published?:boolean;fallback:Array<{title:string;body:string}>}){
 const {topic,style,left,right,top,bottom,small,bookType}=options,width=doc.page.width-left-right,child=['STUDENT_LEARNING','STUDENT_ACTIVITY'].includes(bookType),point=child?(small?style.typography.child-4:style.typography.child):(small?style.typography.teacher-2:style.typography.teacher);
 const ensure=(height:number)=>{if(doc.y+height>doc.page.height-bottom){doc.addPage();doc.y=top;doc.rect(left,top-14,width,3).fill(style.primary);}};
 const text=(value:string,size=point,color='#173746')=>{if(!value?.trim())return;doc.fontSize(size);ensure(Math.min(90,doc.heightOfString(value,{width,lineGap:4})));doc.fillColor(color).text(value,left,doc.y,{width,lineGap:4});doc.moveDown(.35);};
 const parsed=topicBookPlan.safeParse(options.plan),plan=parsed.success?parsed.data:null;
 doc.rect(0,0,doc.page.width,12).fill(style.primary);doc.y=top;text(plan?.pageTitle||topic.title,small?23:30,style.primary);
 const template=plan&&style.templates.includes(plan.template)?plan.template:style.templates[0];
 if(options.images.length){const h=small?140:220;ensure(h+16);for(const image of options.images.slice(0,2)){doc.image(image,left,doc.y,{fit:[width,h],align:'center'});doc.y+=h+14;}}
 else if(child){text(options.published?'Illustration omitted from this reviewed edition.':'Illustration not yet available - text-only draft',small?8:10,'#64748B');}
 if(child&&plan){
  for(const block of plan.blocks){
   const heading=block.title||({STEP_SEQUENCE:'Try it together',COMPARISON:'Look and compare',VOCABULARY:'Listen and say',CONVERSATION:'Let us talk',NATURE_DISCOVERY:'Look closely',CREATIVE_ACTIVITY:'Create and explore'} as Record<string,string>)[template]||'';
   if(heading)text(heading,point+2,style.primary);
   if(block.text)text(block.text);
   if(block.type==='STEP_SEQUENCE'||template==='STEP_SEQUENCE'&&block.type==='ACTIVITY'){
    for(const [i,rawItem] of block.items.entries()){const item=rawItem.replace(/^\s*\d+[.)]\s*/, '');doc.fontSize(point);const h=Math.max(40,doc.heightOfString(item,{width:width-45,lineGap:4})+18);ensure(h+12);const y=doc.y;doc.roundedRect(left,y,width,h,8).fill(style.secondary);doc.circle(left+17,y+20,11).fill(style.primary);doc.fontSize(10).fillColor('#FFFFFF').text(String(i+1),left+11,y+12,{width:12,align:'center'});doc.fontSize(point).fillColor('#173746').text(item,left+39,y+9,{width:width-49,lineGap:4});doc.y=y+h+12;}
   }else if(template==='CONVERSATION'||block.type==='DIALOGUE'){
    for(const [i,item] of block.items.entries()){const bubbleWidth=width*.86;doc.fontSize(point);const h=doc.heightOfString(item,{width:bubbleWidth-28,lineGap:4})+24;ensure(h+12);const y=doc.y,x=left+(i%2?width-bubbleWidth:0);doc.roundedRect(x,y,bubbleWidth,h,12).fill(i%2?style.secondary:'#F5F7F8');doc.fillColor(style.primary).text(item,x+14,y+10,{width:bubbleWidth-28,lineGap:4});doc.y=y+h+12;}
   }else if(block.type==='VOCABULARY'||block.type==='COMPARISON'||['VOCABULARY','COMPARISON','REGIONAL_LANGUAGE'].includes(template)){
    for(const item of block.items){doc.fontSize(point+2);const h=doc.heightOfString(item,{width:width-28,lineGap:4})+24;ensure(h+10);const y=doc.y;doc.roundedRect(left,y,width,h,8).fill(style.secondary);doc.fillColor(style.primary).text(item,left+14,y+10,{width:width-28,lineGap:4});doc.y=y+h+10;}
   }else for(const item of block.items)text('• '+item);
  }
  for(const activity of options.fallback.filter(r=>r.title==='classroom activity')){text('Try it together',point+1,style.primary);text(activity.body);}
 }else if(options.fallback.length){for(const resource of options.fallback){text(resource.title,point+1,style.primary);text(resource.body);}}else text('Educational content is missing or awaiting approval.',point,'#9C3039');
 if(bookType==='STUDENT_ACTIVITY'||template==='CREATIVE_ACTIVITY'){ensure(small?100:160);text(style.activity,point,style.primary);const y=doc.y,h=small?70:115;doc.roundedRect(left,y,width,h,8).lineWidth(1).strokeColor(style.accent).stroke();doc.y=y+h+10;}
 if(style.id==='SENSORIAL_EXPLORATION')text('Explore real materials with an adult. Pictures support the experience.',small?9:11,'#64748B');
}
