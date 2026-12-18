import test from 'node:test';
import assert from 'node:assert/strict';
import {calendarGrid,monthStart,moveCalendarMonth} from '../group-calendar.js';

test('group calendar starts weeks on Monday and contains leap day',()=>{
    const dates=calendarGrid('2024-02-09');
    assert.equal(dates.length,42);
    assert.equal(dates[0],'2024-01-29');
    assert.equal(dates[31],'2024-02-29');
    assert.equal(new Set(dates).size,42);
});
test('month navigation ignores current day and crosses year boundaries',()=>{
    assert.equal(monthStart('2026-01-31'),'2026-01-01');
    assert.equal(moveCalendarMonth('2026-01-31',-1),'2025-12-01');
    assert.equal(moveCalendarMonth('2026-12-31',1),'2027-01-01');
    assert.equal(moveCalendarMonth('2026-01-31',1),'2026-02-01');
});
