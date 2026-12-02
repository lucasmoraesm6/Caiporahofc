import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const root=new URL('../', import.meta.url).pathname;
const catalog=fs.readFileSync(root+'overlays/catalog.js','utf8');
const html=fs.readFileSync(root+'overlays/overlay.html','utf8');
const inline=[...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map(x=>x[1]).find(x=>x.includes('const C=window.CAIPORAH'));
assert.ok(inline);
function node(){return {style:{setProperty(){},cssText:''},children:[],className:'',classList:{add(){},remove(){}},appendChild(x){this.children.push(x);return x},getAnimations(){return[]},animate(){return{finished:Promise.resolve()}},querySelector(){return null},querySelectorAll(){return[]},remove(){},set innerHTML(v){this._innerHTML=v;this.firstElementChild={style:{},classList:{add(){},remove(){}},querySelector(){return null},querySelectorAll(){return[]}}},get innerHTML(){return this._innerHTML||''}}}
function makeContext(search){
 const body=node();
 const document={body,createElement:node,getElementById(){return node()}};
 const window={CAIPORAH:null,innerWidth:1920,innerHeight:1080,addEventListener(){}};
 const fetch=async()=>({ok:true,status:200,json:async()=>({ok:true,now:Date.now(),events:[],stats:{total:0,count:0,top:null,last:null}})});
 const ctx={window,document,location:{search},URLSearchParams,Date,Math,Number,String,Array,Object,Set,Map,JSON,Intl,Promise,console,fetch,innerWidth:1920,innerHeight:1080,addEventListener(){},setTimeout(){return 1},setInterval(){return 1},clearTimeout(){},clearInterval(){},crypto:{randomUUID:()=> 'test-id'}};
 vm.createContext(ctx);
 vm.runInContext(catalog,ctx,{filename:'catalog.js'});
 ctx.window.location={search};
 vm.runInContext(inline+`\nglobalThis.__render=R[ov.id]||null;globalThis.__layout=layout;globalThis.__live=!!ov.live;globalThis.__fx=fx;`,ctx,{filename:'overlay-inline.js'});
 return ctx;
}
let tested=0;
const catCtx={window:{}};vm.createContext(catCtx);vm.runInContext(catalog,catCtx);const C=catCtx.window.CAIPORAH;
for(const ov of C.overlays){
 if(ov.pack2 || ov.pack4 || ov.pack6)continue; // modelos com renderizador próprio em arquivos de pacote
 const presets=ov.presets?.length?ov.presets.map(x=>x[0]):[''];
 const styles=ov.noStyle?['classico']:C.styles.map(x=>x[0]);
 for(const layout of ov.layouts.map(x=>x[0]))for(const preset of presets)for(const style of styles){
   const q=new URLSearchParams({tipo:ov.id,layout,modelo:style,paleta:'purple'});
   if(preset)q.set('preset',preset);
   if(ov.live)q.set('demo','1');
   const ctx=makeContext('?'+q.toString());
   if(ov.live){assert.ok(ctx.__fx.innerHTML.length>0,`${ov.id}/${layout}/${preset}/${style} sem HTML de alerta`);}
   else {assert.equal(typeof ctx.__render,'function',`renderer ausente ${ov.id}`);const output=ctx.__render(layout);assert.equal(typeof output,'string',`${ov.id}/${layout}/${preset}/${style} não retornou string`);assert.ok(output.length>0,`${ov.id}/${layout}/${preset}/${style} retornou vazio`);}
   tested++;
 }
}
console.log(`Renderizador: ${tested} combinações executadas sem exceção.`);
