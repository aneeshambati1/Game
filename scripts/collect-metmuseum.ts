import crypto from 'node:crypto';
import fs from 'node:fs';
import {
  checkLicense,
  inferSubjectTag,
  isBlockedSource,
  isSafeCaption,
  processBufferToSquareWebp,
  type CollectorState,
  type ManifestItem,
} from './lib/media-utils';
import type { CollectSourceResult } from './collect-commoncatalog';

const API='https://collectionapi.metmuseum.org/public/collection/v1.1';
const QUERIES=['ceramic bowl','glass bottle','wooden furniture','woven textile','musical instrument','metal vessel','still life fruit','landscape painting','decorative tile','coin medallion','stoneware vase','household object'];
const HUMAN_GIVEAWAY=/\b(person|people|portrait|human|face|faces|woman|women|man|men|boy|girl|child|children|baby|babies|self portrait|figurative|nude|naked|bust|figurine)\b/i;
interface MetSearchResponse{objectIDs?:number[]|null;}
interface MetObject{
  objectID?:number;isPublicDomain?:boolean;primaryImage?:string;primaryImageSmall?:string;objectURL?:string;
  title?:string;artistDisplayName?:string;objectDate?:string;medium?:string;culture?:string;
  department?:string;classification?:string;objectName?:string;tags?:Array<{term?:string}>;
}
function inc(map:Record<string,number>,key:string){map[key]=(map[key]??0)+1;}

/** Fetches explicitly public-domain Met objects. Every result remains unapproved until human blind review. */
export async function collectFromMetMuseum(limit:number,state:CollectorState):Promise<CollectSourceResult>{
  const added:ManifestItem[]=[],rejected:Record<string,number>={};
  let scanned=0;
  if(limit<=0)return{added,scanned,rejected};
  const seen=new Set(state.seenSourceKeys);
  let attempts=0;
  while(added.length<limit&&attempts<Math.max(limit*8,40)){
    const query=QUERIES[state.metmuseum.subjectIndex%QUERIES.length];
    const pageOffset=Math.floor(state.metmuseum.offset/100)*100;
    const pageIndex=state.metmuseum.offset%100;
    let ids:number[]=[];
    try{
      const url=API+'/search?hasImages=true&limit=100&offset='+pageOffset+'&q='+encodeURIComponent(query);
      const res=await fetch(url,{signal:AbortSignal.timeout(15000)});
      if(!res.ok)return{added,scanned,rejected,error:'Met search returned HTTP '+res.status};
      const body=await res.json() as MetSearchResponse;
      ids=body.objectIDs??[];
    }catch(error){return{added,scanned,rejected,error:'Met search failed: '+(error instanceof Error?error.message:String(error))};}
    if(!ids.length||pageIndex>=ids.length){
      state.metmuseum.subjectIndex=(state.metmuseum.subjectIndex+1)%QUERIES.length;
      state.metmuseum.offset=0;attempts++;continue;
    }
    const objectId=ids[pageIndex];
    state.metmuseum.offset++;attempts++;scanned++;
    const key='metmuseum:'+objectId;
    if(seen.has(key)){inc(rejected,'seen_before');continue;}
    try{
      const res=await fetch(API+'/objects/'+objectId,{signal:AbortSignal.timeout(15000)});
      if(!res.ok){inc(rejected,'object_unavailable');continue;}
      const object=await res.json() as MetObject;
      if(object.isPublicDomain!==true){inc(rejected,'not_public_domain');continue;}
      const author=(object.artistDisplayName??'').trim();
      const source=(object.objectURL??'').trim();
      const imageUrl=(object.primaryImage??object.primaryImageSmall??'').trim();
      const title=(object.title??'').trim();
      if(!author||/^(unknown|anonymous|unidentified|not known|nasca artist\(s\)|artist\(s\))$/i.test(author)||!source||!imageUrl||!title){inc(rejected,'missing_attribution_or_image');continue;}
      if(isBlockedSource(source)||HUMAN_GIVEAWAY.test(title)){inc(rejected,'blocked_or_people_subject');continue;}
      const license=checkLicense('Public Domain');
      if(license!=='PDM'){inc(rejected,'license');continue;}
      const caption=[title,object.objectName,object.classification,object.medium,object.culture,object.department,...(object.tags??[]).map(t=>t.term??'')].filter(Boolean).join(' ');
      if(!isSafeCaption(caption)||HUMAN_GIVEAWAY.test(caption)){inc(rejected,'caption_filter');continue;}
      const imgRes=await fetch(imageUrl,{signal:AbortSignal.timeout(20000)});
      if(!imgRes.ok){inc(rejected,'image_unavailable');continue;}
      const input=Buffer.from(await imgRes.arrayBuffer());
      const processed=processBufferToSquareWebp(input,state.dHashes);
      if('skipped'in processed){inc(rejected,processed.skipped);continue;}
      seen.add(key);state.seenSourceKeys.push(key);state.dHashes.push(processed.dHash);
      added.push({
        id:processed.id,file:processed.file,isAI:false,subject:inferSubjectTag(caption),difficulty:3,clue:null,
        source,sourceName:'met-museum',license,author,datasetRowId:String(object.objectID??objectId),
        datasetUrl:'https://metmuseum.github.io/',
        assetSha256:crypto.createHash('sha256').update(fs.readFileSync(processed.outputPath)).digest('hex'),
        sourceAssetSha256:crypto.createHash('sha256').update(input).digest('hex'),
        approved:false,capturedAt:object.objectDate??null,device:null,bytes:processed.bytes,width:processed.width,
        height:processed.height,meanLuma:processed.meanLuma,dHash:processed.dHash,collectedAt:new Date().toISOString(),
      });
    }catch(error){inc(rejected,error instanceof Error?'error:'+error.message.slice(0,45):'unknown_error');}
  }
  return{added,scanned,rejected};
}
