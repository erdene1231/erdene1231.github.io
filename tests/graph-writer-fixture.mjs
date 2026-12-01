import assert from 'node:assert/strict';

// Model a backend that consumes the writer version at the RPC boundary.
export function writerFixture(rpc){
 return (name,args)=>{
  if(name==='get_my_studio_graph'&&args.p_id===null)return {data:{graphWriterProtocol:152}};
  const key=name==='save_my_studio_graph'?'p_document':'p_body';
  if(!args?.[key])return rpc(name,args);
  const {__erdeneGraphWriter:version,...body}=args[key];
  assert.equal(version,152);
  return rpc(name,{...args,[key]:body});
 };
}
