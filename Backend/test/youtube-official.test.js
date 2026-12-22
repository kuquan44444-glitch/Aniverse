import test from 'node:test';import assert from 'node:assert/strict';
import {getOfficialSeries,verifiedEpisodes} from '../services/official-episode-catalog.js';
import {listOfficialEpisodes,certifiedEpisode} from '../services/youtube-official.js';
const series=getOfficialSeries('tenrai-5114');
const video={id:'36cI5h2gKM4',snippet:{title:'Cang Giả Kim Thuật Sư: Tình Anh Em 2009 - Tập 01 [Việt sub]',channelId:series.channelId,liveBroadcastContent:'none'},status:{embeddable:true,privacyStatus:'public'},contentDetails:{duration:'PT24M',regionRestriction:{allowed:['VN']}}};
test('exact registry isolates films and seed matches verified ID',async()=>{assert.equal(verifiedEpisodes('tenrai-5114').length,3);assert.equal(verifiedEpisodes('tenrai-62435').length,12);assert.equal(verifiedEpisodes('tenrai-63347').length,13);assert.equal(getOfficialSeries('tenrai-5114').totalEpisodes,64);assert.equal(verifiedEpisodes('tenrai-6421').length,0);assert.equal((await listOfficialEpisodes('tenrai-62435')).episodes[0].videoId,'hDorawUXtjs');assert.equal((await listOfficialEpisodes('tenrai-5114')).automatic,false);});
test('reject wrong publisher/media, trailer and region restrictions',()=>{assert.equal(certifiedEpisode(video,series).number,1);for(const change of [{snippet:{...video.snippet,channelId:'other'}},{snippet:{...video.snippet,title:'Cang Giả Kim Thuật Sư: Tình Anh Em 2009 - Tập 01 trailer'}},{snippet:{...video.snippet,title:'Cang Giả Kim Thuật Sư 2003 - Tập 01'}},{status:{embeddable:false,privacyStatus:'public'}},{contentDetails:{duration:'PT2M'}},{contentDetails:{duration:'PT24M',regionRestriction:{blocked:['VN']}}}])assert.equal(certifiedEpisode({...video,...change},series),null);});
test('configured API reads exact publisher playlist and verifies all video metadata',async()=>{
 let calls=[];
 const r=await listOfficialEpisodes('tenrai-5114',{apiKey:'fixture-secret',fetchImpl:async(url,opts)=>{
  calls.push(url);assert.equal(url.origin,'https://www.googleapis.com');assert.equal(opts.headers['X-Goog-Api-Key'],'fixture-secret');assert.equal(url.searchParams.has('key'),false);
  if(url.pathname.endsWith('/playlistItems')){
   assert.equal(url.searchParams.get('playlistId'),series.playlistId);
   if(!url.searchParams.has('pageToken'))return Response.json({items:[{snippet:{playlistId:series.playlistId},contentDetails:{videoId:video.id}}],nextPageToken:'page2'});
   assert.equal(url.searchParams.get('pageToken'),'page2');
   return Response.json({items:[{snippet:{playlistId:'wrong'},contentDetails:{videoId:'AAAAAAAAAAA'}}]});
  }
  assert.equal(url.pathname.split('/').at(-1),'videos');assert.equal(url.searchParams.get('id').includes('AAAAAAAAAAA'),false);
  return Response.json({items:[video]});
 }});
 assert.equal(r.automatic,true);assert.equal(r.episodes.length,1);assert.equal(r.totalEpisodes,64);assert.equal(calls.length,3);
});
test('playlist pagination validates more than 50 videos in chunks',async()=>{
 const ids=Array.from({length:64},(_,i)=>'V'+String(i+1).padStart(10,'0'));
 const videoRows=ids.map((id,i)=>({...video,id,snippet:{...video.snippet,title:`${series.title} - Tập ${i+1} [Việt sub]`}}));
 let batches=[];
 const result=await listOfficialEpisodes('tenrai-5114',{apiKey:'test',fetchImpl:async url=>{
  if(url.pathname.endsWith('/playlistItems')){const next=url.searchParams.has('pageToken');return Response.json({items:ids.slice(next?50:0,next?64:50).map(videoId=>({snippet:{playlistId:series.playlistId},contentDetails:{videoId}})),...(next?{}:{nextPageToken:'next'})});}
  const requested=url.searchParams.get('id').split(',');batches.push(requested.length);return Response.json({items:videoRows.filter(v=>requested.includes(v.id))});
 }});
 assert.equal(result.automatic,true);assert.equal(result.episodes.length,64);assert.equal(result.episodes.at(-1).number,64);assert.deepEqual(batches,[50,17]);
});
test('unavailable API uses manually verified seed, never guesses video ID',async()=>{const r=await listOfficialEpisodes('tenrai-5114',{apiKey:'test',fetchImpl:async()=>new Response('oops',{status:403})});assert.equal(r.automatic,false);assert.equal(r.episodes.length,3);const unknown=await listOfficialEpisodes('tenrai-1',{apiKey:'test',fetchImpl:()=>{throw Error('unexpected')}});assert.equal(unknown.episodes.length,0);});
