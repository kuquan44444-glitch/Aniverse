import assert from 'node:assert/strict';
import test from 'node:test';
import {createServer} from 'vite';

test('lazy chat history ignores previous-account responses and skips duplicate fetch during active operation',async()=>{
 const vite=await createServer({server:{middlewareMode:true},appType:'custom',logLevel:'silent'});
 try {
  const {default:reducer,resetChatSession,fetchChatHistory,sendChatMessage,clearChatHistory}=await vite.ssrLoadModule('/src/redux/apifetch/aiChatSlice.js');
  let state=reducer(undefined,{type:'init'});
  const apply=action=>{state=reducer(state,action);};
  apply(fetchChatHistory.pending('old-history','old-test-token'));
  assert.equal(state.loading,true);
  apply(resetChatSession());
  apply(fetchChatHistory.pending('new-history','new-test-token'));
  apply(fetchChatHistory.fulfilled([{id:'new',content:'New fixture'}],'new-history','new-test-token'));
  apply(fetchChatHistory.fulfilled([{id:'old',content:'Old fixture'}],'old-history','old-test-token'));
  assert.deepEqual(state.messages,[{id:'new',content:'New fixture'}]);
  apply(sendChatMessage.pending('send','test'));
  const actions=[];
  const result=await fetchChatHistory('fixture-token')(action=>actions.push(action),()=>({aiChat:state}),undefined);
  assert.equal(result.meta.condition,true);assert.deepEqual(actions,[]);
  apply(resetChatSession());
  apply(sendChatMessage.fulfilled({reply:'Late reply'},'send','test'));
  assert.deepEqual(state.messages,[]);
  assert.equal(state.loading,false);
  apply(clearChatHistory.pending('old-clear','old-test-token'));
  apply(resetChatSession());
  apply(fetchChatHistory.pending('history-2','new-test-token'));
  apply(fetchChatHistory.fulfilled([{id:'new-2',content:'Current fixture'}],'history-2','new-test-token'));
  apply(clearChatHistory.fulfilled(true,'old-clear','old-test-token'));
  assert.equal(state.messages[0].id,'new-2');
 }finally{await vite.close();}
});
