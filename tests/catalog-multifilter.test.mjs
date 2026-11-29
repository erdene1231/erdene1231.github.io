import test from 'node:test';
import assert from 'node:assert/strict';
import {filterProblems} from '../catalog.js';

const problems=[
 ['Codeforces',['dp','graphs']],['cses',['dp']],['CSES',['trees']],
 ['AtCoder',['graphs']],['Codeforces',['math']]
].map(([source,tags],i)=>({source,tags,id:'p'+i,title:'Task '+i,number:i+1,rating:1000+i*100}));
const ids=filters=>filterProblems(problems,{p0:{status:'solved'}},filters).map(p=>p.id);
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
