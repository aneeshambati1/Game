import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPlayablePhotoPool } from './review';
import {
  balanceBinaryPhotoPool, createEmptyAdaptiveProfile, getAdaptiveTargetDifficulty,
  getGamePlayStyle, pickMatchedShowdownPair, pickScoredUnseen, recordAdaptiveAnswer,
} from './adaptive';

function addAnswers(count:number,correct:boolean,responseMs:number,confident:boolean,subject='nature'){
  let profile=createEmptyAdaptiveProfile();
  for(let i=1;i<=count;i++)profile=recordAdaptiveAnswer(profile,{
    answer:correct?'ai':'real',correct,responseMs,confident,type:'photo',subject,roundNumber:i,itemId:'item-'+i,
  });
  return profile;
}

test('adaptive difficulty starts easy and falls after consecutive misses',()=>{
  const profile=createEmptyAdaptiveProfile();
  assert.equal(getAdaptiveTargetDifficulty(profile,1,0,0),1);
  assert.equal(getAdaptiveTargetDifficulty(profile,2,0,0),1);
  assert.equal(getAdaptiveTargetDifficulty(profile,9,2,0),1);
});
test('fast correct answers raise the target difficulty',()=>{
  let profile=createEmptyAdaptiveProfile();
  for(let i=1;i<=20;i++){
    const correct=i<=11||i>=18;
    profile=recordAdaptiveAnswer(profile,{answer:correct?'ai':'real',correct,responseMs:i>17?900:4500,confident:false,type:'photo',subject:'nature',roundNumber:i,itemId:'r'+i});
  }
  assert.equal(getAdaptiveTargetDifficulty(profile,21,0,0),4);
});
test('difficulty tracks recent accuracy around the intended hit-rate band',()=>{
  const low=addAnswers(20,false,5000,false);
  let balanced=createEmptyAdaptiveProfile();
  for(let i=1;i<=20;i++){const correct=i<=13;balanced=recordAdaptiveAnswer(balanced,{answer:correct?'ai':'real',correct,responseMs:4500,confident:false,type:'photo',subject:'objects',roundNumber:i,itemId:'m'+i});}
  assert.equal(getAdaptiveTargetDifficulty(low,21,0,0),2);
  assert.equal(getAdaptiveTargetDifficulty(balanced,21,0,0),3);
});
test('a weak subject returns after a cooling-off gap',()=>{
  let profile=createEmptyAdaptiveProfile();
  for(let i=1;i<=6;i++)profile=recordAdaptiveAnswer(profile,{answer:'real',correct:false,responseMs:5000,confident:true,type:'photo',subject:'nature',roundNumber:i,itemId:'n'+i});
  const items=[{id:'new',subject:'objects',difficulty:3},{id:'weak-nature',subject:'nature',difficulty:3}];
  assert.equal(pickScoredUnseen(items,new Set(),3,profile,10,()=>0).item.id,'weak-nature');
});
test('showdown pairs similar subjects and image treatment',()=>{
  const real=[{id:'r-obj',subject:'objects',difficulty:3,meanLuma:120,width:800,height:800,bytes:50000},{id:'r-nature',subject:'nature',difficulty:3,meanLuma:120,width:800,height:800,bytes:50000}];
  const ai=[{id:'a-nature',subject:'nature',difficulty:3,meanLuma:120,width:800,height:800,bytes:50000},{id:'a-obj',subject:'objects',difficulty:3,meanLuma:120,width:800,height:800,bytes:50000}];
  const pair=pickMatchedShowdownPair(real,ai,new Set(),3,createEmptyAdaptiveProfile(),8,()=>0);
  assert.equal(pair.real.subject,pair.ai.subject);
});
test('play styles use observed answer timing and confidence, not inferred personality',()=>{
  assert.equal(getGamePlayStyle(addAnswers(5,true,1000,true))?.label,'Speedster');
  assert.equal(getGamePlayStyle(addAnswers(5,true,8000,true))?.label,'Detective');
  assert.equal(getGamePlayStyle(addAnswers(5,false,4200,false))?.label,'Doubter');
  assert.equal(getGamePlayStyle(addAnswers(5,true,4200,true))?.label,'Trusting Eye');
});
test('pending photos remain excluded until local approval and dropped photos stay excluded',()=>{
  const items=[{id:'seed',approved:true,difficulty:2 as const},{id:'pending',approved:false,difficulty:3 as const},{id:'dropped',approved:true,difficulty:2 as const}];
  const pool=buildPlayablePhotoPool(items,{
    pending:{status:'approved',difficulty:4,perceivedLook:'seems-real'},
    dropped:{status:'dropped'},
  });
  assert.deepEqual(pool.map(x=>x.id),['seed','pending']);
  assert.equal(pool[1].difficulty,4);
});
test('photo selection balances both sides and rotates through the larger side',()=>{
  const pool=[{id:'r1',isAI:false},{id:'r2',isAI:false},{id:'a1',isAI:true},{id:'a2',isAI:true},{id:'a3',isAI:true},{id:'a4',isAI:true}];
  const first=balanceBinaryPhotoPool(pool,1),third=balanceBinaryPhotoPool(pool,3);
  assert.equal(first.filter(x=>x.isAI).length,2);
  assert.equal(first.filter(x=>!x.isAI).length,2);
  assert.notDeepEqual(first.filter(x=>x.isAI).map(x=>x.id),third.filter(x=>x.isAI).map(x=>x.id));
});
