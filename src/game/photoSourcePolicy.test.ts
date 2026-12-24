import test from 'node:test';
import assert from 'node:assert/strict';
import type { ReviewSourceItem } from './review';
import { hasUsableAttribution,isEligibleAiPhoto,isEligiblePhotoSource,isEligibleRealPhoto } from './photoSourcePolicy';
const files=new Set(['/img.webp']);
function photo(patch:Partial<ReviewSourceItem>={}):ReviewSourceItem{return{
 id:'test',file:'/img.webp',isAI:false,subject:'nature',difficulty:3,clue:null,
 source:'https://www.flickr.com/photos/photographer/123',sourceName:'openverse',license:'CC0',
 author:'Named Photographer',approved:true,capturedAt:null,device:null,bytes:50000,width:800,height:800,
 meanLuma:120,dHash:'abc',collectedAt:'2026-12-24',...patch,
};}
test('generic creator labels are rejected',()=>{
 for(const author of ['Contributor','Openverse contributor','Unknown uploader','Anonymous','Artist(s)'])assert.equal(hasUsableAttribution(author),false);
 assert.equal(hasUsableAttribution('A named photographer'),true);
});
test('Openverse records require commercial-use licence, HTTPS and named creator',()=>{
 assert.equal(isEligibleRealPhoto(photo(),files),true);
 assert.equal(isEligibleRealPhoto(photo({license:'CC BY-NC'}),files),false);
 assert.equal(isEligibleRealPhoto(photo({author:'Contributor'}),files),false);
 assert.equal(isEligibleRealPhoto(photo({source:'http://flickr.com/123'}),files),false);
});
test('Common Catalog CC BY and Met PDM sources are allowlisted',()=>{
 assert.equal(isEligibleRealPhoto(photo({sourceName:'commoncatalog-cc-by',license:'CC BY'}),files),true);
 assert.equal(isEligibleRealPhoto(photo({sourceName:'met-museum',license:'PDM',source:'https://www.metmuseum.org/art/collection/search/123'}),files),true);
 assert.equal(isEligibleRealPhoto(photo({sourceName:'met-museum',license:'CC BY'}),files),false);
});
test('MONET AI source must be one of the approved synthetic partitions',()=>{
 const base=photo({isAI:true,sourceName:'monet-flux-klein',license:'Apache 2.0',source:'https://huggingface.co/datasets/jasperai/monet/blob/main/v1.2.0/synthetic/flux-klein/0-0/000.tar'});
 assert.equal(isEligibleAiPhoto(base,files),true);
 assert.equal(isEligibleAiPhoto({...base,source:base.source.replace('flux-klein','real')},files),false);
 assert.equal(isEligibleAiPhoto({...base,license:'CC BY-NC'},files),false);
});
test('pending records can enter blind review only when their source is eligible',()=>{
 assert.equal(isEligiblePhotoSource(photo({approved:false})),true);
 assert.equal(isEligiblePhotoSource(photo({author:'Openverse contributor'})),false);
});
