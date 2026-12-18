import assert from 'node:assert/strict';
import test from 'node:test';
import {applyReportExportStats, mergeReportStats} from '../group-export.js';

test('export uses date-specific authorized fallbacks without replacing manual journal fields', () => {
    const first='2026-12-18',next='2026-12-19';
    const manual={user_id:'a',report_date:first,is_member:true,problem_count:0,difficulty:'Override',notes:'kept'};
    const rows=[manual,{...manual,report_date:next,problem_count:null,difficulty:' '},
        {user_id:'b',report_date:next,is_member:false},{user_id:'c',report_date:next,is_member:true}];
    const rating={solved_count:4,rated_count:2,min_rating:900,max_rating:1600,has_estimates:true};
    const aggregate=[
        {user_id:'a',report_date:first,...rating},
        {user_id:'a',report_date:next,...rating},
        {user_id:'b',report_date:next,...rating},
        {user_id:'c',report_date:next,solved_count:0,rated_count:0}
    ];
    const [a,b,c,d]=applyReportExportStats(mergeReportStats(rows,aggregate),(_,en)=>en);
    assert.equal(a.problem_count,0);
    assert.equal(a.difficulty,'Override');
    assert.equal(a.notes,'kept');
    assert.equal(b.problem_count,4);
    assert.equal(b.difficulty,'≈ 900–1600 · 2/4 rated');
    assert.equal(c.problem_count,null);
    assert.equal(c.difficulty,'');
    assert.equal(d.problem_count,0);
    assert.equal(d.difficulty,'');
    assert.equal(rows[1].problem_count,null);
});
