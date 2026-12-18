import test from 'node:test';
import assert from 'node:assert/strict';
import {calendarCursor,calendarDaysInMonth,calendarGrid,monthStart,moveCalendarMonth} from '../group-calendar.js';

test('group calendar starts weeks Monday, preserves leap day and omits surplus weeks',()=>{
    const leapDates=calendarGrid('2024-02-09');
    assert.equal(leapDates.length,35);
    assert.equal(leapDates[0],'2024-01-29');
    assert.equal(leapDates[31],'2024-02-29');
    assert.equal(new Set(leapDates).size,35);
    const fourWeeks=calendarGrid('2021-02-05');
    assert.equal(fourWeeks.length,28);
    assert.equal(fourWeeks[0],'2021-02-01');
    assert.equal(fourWeeks.at(-1),'2021-02-28');
    const sixWeeks=calendarGrid('2021-05-15');
    assert.equal(sixWeeks.length,42);
    assert.equal(sixWeeks[0],'2021-04-26');
    assert.equal(sixWeeks.at(-1),'2021-06-06');
    assert.equal(calendarDaysInMonth('2000-02-01'),29);
    assert.equal(calendarDaysInMonth('2100-02-01'),28);
});

test('month navigation ignores current day and crosses year boundaries',()=>{
    assert.equal(monthStart('2026-01-31'),'2026-01-01');
    assert.equal(moveCalendarMonth('2026-01-31',-1),'2025-12-01');
    assert.equal(moveCalendarMonth('2026-12-31',1),'2027-01-01');
    assert.equal(moveCalendarMonth('2026-01-31',1),'2026-02-01');
});

test('header switches preserve day where possible and clamp to input bounds',()=>{
    assert.equal(calendarCursor('2026-01-31','2024-02-01'),'2024-02-29');
    assert.equal(calendarCursor('2021-01-31','2021-02-01'),'2021-02-28');
    assert.equal(calendarCursor('2026-01-05','2026-02-01'),'2026-02-05');
    assert.equal(calendarCursor('2026-01-05','1999-02-01','2000-04-11','2100-10-18'),'2000-04-11');
    assert.equal(calendarCursor('2026-01-05','2100-11-01','2000-04-11','2100-10-18'),'2100-10-18');
    assert.equal(calendarGrid('9999-12-24').at(-1),null);
});
