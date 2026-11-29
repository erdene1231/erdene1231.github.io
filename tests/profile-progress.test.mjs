import test from'node:test';import assert from'node:assert/strict';import{ratingColor,ratingColumns,highestSolvedProblem,averageSolvedRating,weeklyTutorialActivity,validActivityDay,activityWindow}from'../profile-progress.js';import{buildStatistics,dateKey,weekStatistics}from'../learning-model.js';
test('rating bands cover exact boundaries and between-band values with explicit100-point bins',()=>{
 const cases=[[799,'grey'],[800,'grey'],[1100,'grey'],[1199,'grey'],[1200,'green'],[1300,'green'],[1399,'green'],[1400,'cyan'],[1500,'cyan'],[1599,'cyan'],[1600,'blue'],[1800,'blue'],[1899,'blue'],[1900,'magenta'],[2000,'magenta'],[2099,'magenta'],[2100,'orange'],[2300,'orange'],[2399,'orange'],[2400,'red'],[2900,'red'],[2999,'red'],[3000,'black'],[4000,'black']];for(const[rating,color]of cases)assert.equal(ratingColor(rating),color);
 const stats={unrated:2,ratings:new Map([['official|800',3],['estimated|850',2],['estimated|1199',4],['official|1200',1],['estimated|1400',2],['estimated|3000',1],['estimated|750',1],['estimated|-1',1],['estimated|bad',1]])},chart=ratingColumns(stats);assert.equal(chart.unknown,4);assert.equal(chart.columns.find(r=>r.rating===800).total,5);assert.equal(chart.columns.find(r=>r.rating===1100).total,4);assert.equal(chart.columns.find(r=>r.rating===700).label,'<800');assert.equal(chart.columns.find(r=>r.rating===900).total,0);assert.equal(chart.columns.reduce((s,r)=>s+r.total,0)+chart.unknown,18);assert.equal(chart.columns.find(r=>r.rating===800).official,3);assert.equal(chart.columns.find(r=>r.rating===800).estimated,2);
});
test('weekly tutorial counts use actual days/timestamps, retain older weeks after revisits and exclude unknown legacy dates',()=>{
 const records={old:{readSections:[0,1],checks:['purpose']},view:{viewedAt:'2026-11-10T00:00:00Z',viewedDays:['2026-10-30','2026-11-10']},done:{completedAt:'2026-11-01T15:59:59Z'},next:{completedAt:'2026-11-01T16:00:00Z'},invalid:{viewedDays:['2026-10-32','2026-02-30'],viewedAt:'invalid'},edge:{viewedAt:'2026-10-25T16:00:00Z'}};const week=weeklyTutorialActivity(records,'2026-10-26','2026-11-02',dateKey);assert.deepEqual(week.viewed,['view','edge']);assert.deepEqual(week.completed,['done']);assert.equal(week.unknownRead,1);assert(!validActivityDay('2026-10-32'));assert(!validActivityDay('2026-02-30'));assert(validActivityDay('2028-02-29'));assert(!validActivityDay('2026-02-29'));assert.equal(records.old.completedAt,undefined);
});
test('highest solved link candidate is an actual rated solved problem, preserving stable ties and unknown metadata',()=>{
 const a={id:'a',title:'A',rating:1800,ratingKind:'estimated'},b={id:'b',title:'B',rating:1800,ratingKind:'official'};assert.equal(highestSolvedProblem({solved:[{id:'unknown',rating:null,ratingKind:'unrated'},a,b]}),a);assert.equal(highestSolvedProblem({solved:[{id:'bad',rating:-1,ratingKind:'estimated'},{id:'unknown',rating:NaN}]}),null);assert.equal(averageSolvedRating({solved:[a,b,{rating:-1,ratingKind:'estimated'},{rating:null,ratingKind:'unrated'}]}),1800);assert.equal(averageSolvedRating({solved:[{rating:NaN}]}),null);
});

test('activity windows are inclusive Ulaanbaatar days; all-time totals retain older dated solves but never invent missing dates',()=>{
 const now='2026-11-08',stamps={a:'2026-11-07T16:00:00Z',b:'2026-11-07T15:59:59Z',c:'2026-11-01T16:00:00Z',d:'2026-11-01T15:59:59Z',e:'2026-10-10T00:00:00Z',f:'2026-10-09T00:00:00Z',g:'2025-11-09T00:00:00Z',h:'2025-11-08T00:00:00Z',old:'2020-02-29T00:00:00Z',unknown:null,future:'2026-11-10T00:00:00Z'};
 const ids=Object.keys(stamps),stats=buildStatistics(ids.map(id=>({id,rating:null})),Object.fromEntries(ids.map(id=>[id,{status:'solved'}])),Object.fromEntries(ids.map(id=>[id,{first_solved_at:stamps[id]}])),now);
 assert.equal(stats.unknownDate,2);assert.equal(stats.current,2);assert.equal(stats.longest,2);
 for(const [period,start,total] of [['7','2026-11-02',3],['30','2026-10-10',5],['365','2025-11-09',7]]){
  const range=activityWindow(stats.activity,now,period);
  assert.equal(range.days.length,Number(period));assert.equal(range.start,start);assert.equal(range.end,now);assert.equal(range.total,total);
  assert.equal(range.days.at(-1).count,1);
 }
 const allTime=activityWindow(stats.activity,now,'all','2020');
 assert.equal(allTime.total,9);assert.equal(allTime.visibleSolved,1);
 assert.deepEqual(allTime.yearOptions,['2026','2025','2020']);assert.equal(allTime.selectedYear,'2020');
 assert.equal(allTime.days.length,366);assert.equal(allTime.days.find(d=>d.date==='2020-02-29').count,1);
 assert.equal(activityWindow(stats.activity,now,'all','2021').selectedYear,'2026');
 const empty=activityWindow(new Map(),now,'all',null);
 assert.equal(empty.total,0);assert.deepEqual(empty.yearOptions,[]);assert.equal(empty.selectedYear,'2026');
});


test('profile counts duplicate identities once and dates only real instants of currently solved problems',()=>{
 const problems=['resolving','legacy','future','invalid','naive','edge','archived'].map(id=>({id,tags:['dp','dp'],rating:null}));
 const progress=Object.fromEntries(problems.map(({id})=>[id,{status:'solved'}]));
 const dates={resolving:{first_solved_at:'2026-11-01T15:59:59Z'},future:{first_solved_at:'2026-11-08T16:00:00Z'},invalid:{first_solved_at:'2026-02-30T00:00:00Z'},naive:{first_solved_at:'2026-10-29T00:00:00'},edge:{first_solved_at:'2026-11-01T16:00:00.012345+00:00',first_attempted_at:'2026-11-01T15:59:59Z'},archived:{first_solved_at:'2026-11-02T00:00:00+08:00'}};
 const today='2026-11-08', compute=()=>buildStatistics([...problems,problems[0],problems[5]],progress,dates,today), initial=compute();
 assert.equal(initial.solved.length,7);assert.equal(initial.tags.get('dp'),7);assert.equal(initial.unknownDate,4);
 assert.equal(initial.longest,2);assert.equal(initial.last7,2);assert.equal(initial.activity.has('2026-11-09'),false);
 assert.deepEqual(weekStatistics(initial,dates,'2026-10-26').solved.map(p=>p.id),['resolving']);
 assert.deepEqual(weekStatistics(initial,dates,'2026-11-02').solved.map(p=>p.id),['edge','archived']);
 assert.deepEqual(weekStatistics(initial,dates,'2026-10-26').attempted.map(p=>p.id),['edge']);
 progress.resolving.status='trying';
 assert(!compute().activity.has('2026-11-01'));
 progress.resolving.status='solved';
 assert.deepEqual([...compute().activity],[...initial.activity]);
});
