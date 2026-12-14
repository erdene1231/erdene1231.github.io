// Non-default totals verified against the official task statement, not ratings
// or points awarded in just one subtask. Keep in sync with migration 203.
export const officialScoreLimits=Object.freeze({
 'task-727':160, // Burza: https://hsin.hr/coci/archive/2016_2017/contest2_tasks.pdf#page=10
 'task-728':120, // Mag: https://hsin.hr/coci/archive/2016_2017/contest1_tasks.pdf#page=7
});
export const problemMaxScore=id=>Object.hasOwn(officialScoreLimits,id)?officialScoreLimits[id]:100;
