import fs from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {buildGraphWriterRelease} from '../tools/build-graph-writer-v152.mjs';

const proposal=name=>fs.readFileSync(new URL('../supabase/proposals/'+name,import.meta.url),'utf8');
test('the deployment artifact keeps both exact proposals in one ordered transaction',()=>{
 const library=proposal('graph-library-writer-v152.sql'),tutorial=proposal('tutorial-graph-writer-v152.sql');
 const release=buildGraphWriterRelease(library,tutorial);
 assert.equal(release.match(/^begin;$/gmi)?.length,1);
 assert.equal(release.match(/^commit;$/gmi)?.length,1);
 assert.equal(release, 'begin;\n'+library.replace(/^begin;\r?\n/mi,'').replace(/^commit;\r?\n?/mi,'').trim()+'\n\n'+tutorial.replace(/^begin;\r?\n/mi,'').replace(/^commit;\r?\n?/mi,'').trim()+'\ncommit;\n');
 assert.ok(release.indexOf('create function study_private.graph_v152_fields')<release.indexOf("jsonb_build_object('graphWriterProtocol',152)"));
 assert.throws(()=>buildGraphWriterRelease('begin;\ncommit;\nbegin;\ncommit;',tutorial),/Unexpected outer transaction/);
 assert.throws(()=>buildGraphWriterRelease(library,'select 1;\ncommit;'),/Unexpected outer transaction/);
});
