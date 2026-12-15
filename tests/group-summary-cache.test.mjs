import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGroupSummaryCache} from '../group-summary-cache.js';

test('reuses only public names by ID or slug and expires precisely',()=>{
    let clock=0;
    const cache=createGroupSummaryCache({ttl:100,now:()=>clock});
    cache.scope('owner');
    cache.remember({id:'1',link_slug:'one',visibility:'public',name:'One',description:'Overview',members:[1],reports:[1]});
    assert.deepEqual(cache.get('1'),{name:'One',description:'Overview'});
    assert.deepEqual(cache.get('one'),{name:'One',description:'Overview'});
    clock=100;
    assert.equal(cache.get('one'),null);
});
test('private, revoked, signed-out and other-owner state is never reused',()=>{
    const cache=createGroupSummaryCache();
    const group={id:'1',link_slug:'one',visibility:'public',name:'One'};
    cache.scope('owner-1');
    cache.remember(group);
    cache.drop('one');
    assert.equal(cache.get('1'),null);
    cache.remember(group);
    const privateGroup={...group,visibility:'private'};
    cache.remember(privateGroup);
    assert.equal(cache.get('one'),null);
    cache.remember(privateGroup,true);
    assert.equal(cache.get('one').name,'One');
    cache.remember(group);
    cache.scope('owner-2');
    assert.equal(cache.get('1'),null);
    cache.remember(group);
    cache.scope(null);
    cache.remember(group);
    cache.scope('owner-2');
    assert.equal(cache.get('1'),null);
});
test('bounded entries evict oldest and a rename replaces old aliases',()=>{
    const cache=createGroupSummaryCache({limit:2});
    cache.scope('owner');
    for(let i=0;i<3;i++)cache.remember({id:String(i),link_slug:'g'+i,visibility:'public',name:'G'+i});
    assert.equal(cache.get('0'),null);
    assert.equal(cache.get('g2').name,'G2');
    cache.remember({id:'2',link_slug:'new',visibility:'public',name:'New'});
    assert.equal(cache.get('g2'),null);
    assert.equal(cache.get('new').name,'New');
});
