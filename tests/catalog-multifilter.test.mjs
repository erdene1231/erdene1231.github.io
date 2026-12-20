import test from 'node:test';
import assert from 'node:assert/strict';
import {filterProblems} from '../catalog.js';

const problems=[
 ['Codeforces',['dp','graphs']],['cses',['dp']],['CSES',['trees']],
 ['AtCoder',['graphs']],['Codeforces',['math']]
].map(([source,tags],i)=>({source,tags,id:'p'+i,title:'Task '+i,number:i+1,rating:1000+i*100,priorityLevel:['high','medium','low','medium','high'][i]}));
const ids=filters=>filterProblems(problems,{p0:{status:'solved'},p3:{status:'trying'}},filters).map(p=>p.id);
test('empty facets are unrestricted; old scalar and single-facet filters still work',()=>{
 assert.deepEqual(ids({sources:[],tags:[],requireAllTags:true}),problems.map(p=>p.id));
 assert.deepEqual(ids({source:'CSES',tag:'dp'}),ids({sources:['CSES'],tags:['dp']}));
 assert.deepEqual(ids({sources:['cses']}),['p1','p2']);
});
test('OR within sources, either/all tags, and AND between facets and other filters',()=>{
 const filters={sources:['CSES','CODEFORCES'],tags:['dp','graphs']};
 assert.deepEqual(ids(filters),['p0','p1']);
 assert.deepEqual(ids({...filters,requireAllTags:true}),['p0']);
 assert.deepEqual(ids({...filters,status:'solved',query:'#1'}),['p0']);
 assert.deepEqual(ids({...filters,minRating:1100,sort:'rating-desc'}),['p1']);
 assert.deepEqual(ids({sources:['AtCoder'],tags:['trees']}),[]);
 assert.deepEqual(ids({tags:['missing','graphs']}),['p0','p3']);
 assert.deepEqual(ids({tags:['missing','graphs'],requireAllTags:true}),[]);
});

test('multiple status and priority choices combine with other facets',()=>{
 assert.deepEqual(ids({statuses:['solved','trying']}),['p0','p3']);
 assert.deepEqual(ids({priorities:['low','high']}),['p0','p2','p4']);
 assert.deepEqual(ids({statuses:['new','solved'],priorities:['low','high'],sources:['CSES']}),['p2']);
 assert.deepEqual(ids({status:'trying',priorityLevel:'medium'}),['p3']);
 assert.deepEqual(ids({status:'hinted',priorities:[]}),problems.map(p=>p.id));
});

test('personal reminders filter independently without dropping underlying solves',()=>{
 const progress={p0:{status:'solved'},p3:{status:'trying'}};
 const status=(id,original)=>({p0:'retry',p1:'later',p2:'skipped'}[id]??original);
 const pick=filters=>filterProblems(problems,progress,filters,status).map(p=>p.id);
 assert.deepEqual(pick({statuses:['retry','skipped']}),['p0','p2']);
 assert.deepEqual(pick({statuses:['later','skipped'],priorities:['medium','low'],sources:['CSES']}),['p1','p2']);
 assert.deepEqual(pick({statuses:['solved']}),['p0']);
 assert.deepEqual(pick({statuses:['new']}),['p4']);
 assert.deepEqual(progress,{p0:{status:'solved'},p3:{status:'trying'}});
});


test('text search matches name, IDs and source fields, not tags; tag facet still works',()=>{
 assert.deepEqual(ids({query:'graphs'}),[]);
 assert.deepEqual(ids({tags:['graphs']}),['p0','p3']);
 assert.deepEqual(ids({query:'cSeS'}),['p1','p2']);
 assert.deepEqual(ids({query:'Codeforces task 4',tags:['math']}),['p4']);
 assert.deepEqual(ids({query:'codeforces #1'}),['p0']);
 assert.deepEqual(ids({query:'#002'}),['p1']);
 assert.deepEqual(ids({query:'p3'}),['p3']);
 const indexed=[{...problems[0],sourceId:'JOIG-A',ref:'Round 2027 A',sourceCategory:'Regional',tags:['tag-only-marker']}];
 for(const query of ['joig-a','round 2027','regional'])assert.equal(filterProblems(indexed,{}, {query}).length,1);
 assert.equal(filterProblems(indexed,{}, {query:'tag-only-marker'}).length,0);
});
