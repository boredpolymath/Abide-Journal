import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';

const root=fileURLToPath(new URL('../',import.meta.url));
const site='.';
const scope='https://example.test/Abide-Journal/';
const prefix='abide-journal:'+scope+':';
const foreignName='another-app:foreign-cache';
const entries=new Map([
  [foreignName,new Map([[scope+'index.html',new Response('FOREIGN APP')]])],
  [prefix+'old',new Map()],
]);
const events=new Map();
const opened=[];
const canonical=input=>new URL(typeof input==='string'?input:input.url,scope).href;
const cacheStorage={
  async keys(){return [...entries.keys()];},
  async delete(name){return entries.delete(name);},
  async open(name){
    opened.push(name);
    if(!entries.has(name))entries.set(name,new Map());
    const data=entries.get(name);
    return {
      async addAll(files){for(const file of files)data.set(canonical(file),new Response('OWN APP'));},
      async put(request,response){data.set(canonical(request),response);},
      async match(request){return data.get(canonical(request))?.clone();},
    };
  },
  match(){throw Error('Cross-cache lookup is forbidden');},
};
class ScopedRequest extends Request {
  constructor(input, options) { super(typeof input==='string' ? new URL(input,scope) : input,options); }
}
const context=vm.createContext({
  self:{registration:{scope},location:{origin:'https://example.test'},clients:{claim:async()=>{}},
    skipWaiting:async()=>{},addEventListener:(name,callback)=>events.set(name,callback)},
  caches:cacheStorage,URL,Request:ScopedRequest,Response,
  fetch:async()=>{throw Error('Offline');}
});
vm.runInContext(readFileSync(resolve(root,site,'sw.js'),'utf8'),context);
async function lifecycle(type){
  let task;
  events.get(type)({waitUntil:promise=>task=promise});
  await task;
}
await lifecycle('install');
await lifecycle('activate');
assert(entries.has(foreignName),'Activation deleted another app cache');
assert(!entries.has(prefix+'old'),'Activation failed to retire this app cache');
assert(opened.every(name=>name.startsWith(prefix)),'Worker opened a foreign cache');
async function fallback(url){
 let response;
 events.get('fetch')({request:{method:'GET',url,mode:'navigate'},
   respondWith:promise=>response=promise,waitUntil:()=>{}});
 return response;
}
const own=await fallback(scope+'offline-route');
assert.equal(await own.text(),'OWN APP');
assert.equal(await fallback('https://example.test/OtherApp/'),undefined,'Worker intercepted another app');
assert.equal(await fallback('https://external.test/'),undefined,'Worker intercepted another origin');
for(const [name,data] of entries)if(name.startsWith(prefix))data.clear();
const missing=await fallback(scope+'missing-route');
assert.notEqual(await missing.text(),'FOREIGN APP','Worker used foreign HTML as its fallback');
assert(entries.has(foreignName));
console.log('Abide-Journal cache isolation, safe cleanup, fallback ownership and request scope passed.');
