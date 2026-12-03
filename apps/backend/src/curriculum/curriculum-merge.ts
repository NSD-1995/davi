// Stable code paths preserve school changes across master versions. Conflicts require explicit review.
const stable=(v:any):any=>Array.isArray(v)?v.map(stable):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
const same=(a:any,b:any)=>JSON.stringify(stable(a))===JSON.stringify(stable(b));
export function mergeCurriculum(base:any,local:any,next:any){
  const conflicts:string[]=[];
  function merge(b:any,l:any,n:any,path:string):any{
    if(same(l,b))return n;
    if(same(n,b)||same(l,n))return l;
    if(Array.isArray(l)&&Array.isArray(n)&&Array.isArray(b)&&[...l,...n,...b].every(v=>v&&typeof v==='object'&&typeof v.code==='string')){
      const keys=[...new Set([...n,...l,...b].map(v=>v.code))];
      return keys.map(key=>merge(b.find(v=>v.code===key),l.find(v=>v.code===key),n.find(v=>v.code===key),`${path}/${key}`)).filter(v=>v!==undefined);
    }
    if(b&&l&&n&&![b,l,n].some(Array.isArray)&&[b,l,n].every(v=>typeof v==='object')){
      return Object.fromEntries([...new Set([...Object.keys(n),...Object.keys(l),...Object.keys(b)])].map(k=>[k,merge(b[k],l[k],n[k],`${path}/${k}`)]).filter(([,v])=>v!==undefined));
    }
    conflicts.push(path||'/');return l; // Local remains visible; no silent replacement.
  }
  return {content:merge(base,local,next,''),conflicts};
}
export function curriculumChanges(base:any,next:any){const result=mergeCurriculum(base,base,next);const changes:string[]=[];function walk(a:any,b:any,path:string){if(same(a,b))return;if(a&&b&&typeof a==='object'&&typeof b==='object'&&!Array.isArray(a)&&!Array.isArray(b)){for(const k of new Set([...Object.keys(a),...Object.keys(b)]))walk(a[k],b[k],path+'/'+k);}else changes.push(path);}walk(base,result.content,'');return changes;}
