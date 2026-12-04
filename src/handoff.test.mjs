import test from 'node:test';
import assert from 'node:assert/strict';
import {continueOnDth,validateHandoffPayload,validateReceiverUrl,matchesHandoffMessage,MAX_HANDOFF_BYTES} from './handoff.mjs';
import {receiverSession,isOpenerPayload,TOOL_PATHS} from './handoff-receiver.mjs';

test('copies only supported payload fields and keeps content as inert text',()=>{
  assert.deepEqual(validateHandoffPayload({target:'regex-tester',text:'<script>not executed</script>',secret:'not sent'}),{target:'regex-tester',text:'<script>not executed</script>'});
  assert.deepEqual(validateHandoffPayload({target:'url-decoder',text:'https://example.test/?x=%20&token=secret'}),{target:'url-decoder',text:'https://example.test/?x=%20&token=secret'});
  assert.equal(validateHandoffPayload({target:'image-to-base64',base64:'AA==',mime:'image/png',filename:'../../private.png'}).filename,'decoded-image.png');
});
test('rejects incompatible destinations, malformed data and unsafe URL schemes',()=>{
  for(const payload of [
    {target:'unknown',text:'a'},{target:'regex-tester',text:''},
    {target:'url-decoder',text:'javascript:alert(1)'},{target:'url-decoder',text:' https://example.test'},
    {target:'image-to-base64',base64:'AAA_',mime:'image/png'},
    {target:'image-to-base64',base64:'AB==',mime:'image/png'},
    {target:'image-to-base64',base64:'AA==',mime:'image/svg+xml'},
    {target:'regex-tester',text:'a'.repeat(MAX_HANDOFF_BYTES+1)},
  ])assert.throws(()=>validateHandoffPayload(payload));
});
test('maximum valid decoded image is not rejected by metadata overhead',()=>{
  const base64='A'.repeat(MAX_HANDOFF_BYTES);
  assert.equal(validateHandoffPayload({target:'image-to-base64',base64,mime:'image/png',filename:'a'.repeat(96)+'.png'}).base64.length,MAX_HANDOFF_BYTES);
  const controls='\0'.repeat(2*1024*1024);
  assert.equal(validateHandoffPayload({target:'regex-tester',text:controls}).text.length,controls.length);
});
test('allows only DTH production and local previews as destinations',()=>{
  assert.equal(validateReceiverUrl('https://developertoolinghub.com/colab/continue/').origin,'https://developertoolinghub.com');
  assert.equal(validateReceiverUrl('http://127.0.0.1:4321/receiver.html').port,'4321');
  for(const url of ['http://developertoolinghub.com/','https://evil.test/','https://developertoolinghub.com.evil.test/','https://user:password@developertoolinghub.com/'])assert.throws(()=>validateReceiverUrl(url));
});
test('acknowledgement needs popup identity, exact origin, nonce, target and version',()=>{
  const child={},expected={window:child,origin:'https://developertoolinghub.com',token:'a'.repeat(32),target:'url-decoder',type:'dth-colab:received'};
  const event={source:child,origin:expected.origin,data:{type:expected.type,version:1,token:expected.token,target:expected.target}};
  assert.equal(matchesHandoffMessage(event,expected),true);
  for(const patch of [{source:{}},{origin:'https://evil.test'},{data:{...event.data,token:'b'.repeat(32)}},{data:{...event.data,target:'regex-tester'}},{data:{...event.data,version:2}}])assert.equal(matchesHandoffMessage({...event,...patch},expected),false);
});
test('opaque-origin receiver payload requires opener identity and matching nonce',()=>{
  const opener={},session=receiverSession('https://developertoolinghub.com/colab/continue/?tool=regex-tester#token='+'a'.repeat(32));
  assert.deepEqual(session,{target:'regex-tester',token:'a'.repeat(32)});
  assert.equal(receiverSession('https://developertoolinghub.com/colab/continue/?tool=unknown#token='+'a'.repeat(32)),null);
  const event={source:opener,origin:'null',data:{type:'dth-colab:payload',version:1,token:session.token}};
  assert.equal(isOpenerPayload(event,opener,session),true);
  assert.equal(isOpenerPayload({...event,source:{}},opener,session),false);
  assert.equal(isOpenerPayload({...event,data:{...event.data,token:'b'.repeat(32)}},opener,session),false);
  assert.deepEqual(Object.keys(TOOL_PATHS).sort(),['image-to-base64','regex-tester','url-decoder']);
});
test('sender waits for verified readiness, ignores stale ack and never puts result in URL',async()=>{
  const originalWindow=globalThis.window,listeners=new Set();let openedUrl,sent,token;
  const child={closed:false,postMessage(data,origin){sent={data,origin};}};
  globalThis.window={addEventListener(type,fn){if(type==='message')listeners.add(fn);},removeEventListener(type,fn){listeners.delete(fn);},open(url){openedUrl=new URL(url);token=new URLSearchParams(openedUrl.hash.slice(1)).get('token');return child;}};
  const dispatch=(type,{origin='https://developertoolinghub.com',source=child,nonce=token,status='prefilled'}={})=>{for(const fn of [...listeners])fn({source,origin,data:{type,version:1,target:'regex-tester',token:nonce,status}});};
  try{
    const pending=continueOnDth({target:'regex-tester',text:'private text'},{timeoutMs:1000});
    assert.equal(openedUrl.href.includes('private'),false);
    dispatch('dth-colab:received');assert.equal(listeners.size,1);assert.equal(sent,undefined);
    dispatch('dth-colab:ready',{origin:'https://evil.test'});assert.equal(sent,undefined);
    dispatch('dth-colab:ready');assert.equal(sent.origin,'https://developertoolinghub.com');assert.equal(sent.data.payload.text,'private text');
    dispatch('dth-colab:received',{nonce:'f'.repeat(32)});assert.equal(listeners.size,1);
    dispatch('dth-colab:received');assert.deepEqual(await pending,{target:'regex-tester',status:'prefilled'});assert.equal(listeners.size,0);
  }finally{globalThis.window=originalWindow;}
});
test('popup blocking, cancellation and timeout fail without false success',async()=>{
  const originalWindow=globalThis.window,listeners=new Set();
  globalThis.window={addEventListener(type,fn){listeners.add(fn);},removeEventListener(type,fn){listeners.delete(fn);},open(){return null;}};
  try{
    await assert.rejects(continueOnDth({target:'regex-tester',text:'x'}),{code:'popup_blocked'});
    const controller=new AbortController();controller.abort();
    await assert.rejects(continueOnDth({target:'regex-tester',text:'x'},{signal:controller.signal}),{code:'cancelled'});
    globalThis.window.open=()=>({closed:false});
    await assert.rejects(continueOnDth({target:'regex-tester',text:'x'},{timeoutMs:100}),{code:'timeout'});
    assert.equal(listeners.size,0);
  }finally{globalThis.window=originalWindow;}
});
