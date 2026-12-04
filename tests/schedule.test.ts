import { describe, expect, it } from 'vitest';
import { runPlan, tickPlan } from '../scraper/schedule.ts';

// Paris is UTC+1 in winter, UTC+2 in summer.
const at = (iso: string): Date => new Date(iso);

describe('tickPlan', () => {
  it('collects at every tick of a match evening, from 22:00 to 00:59', () => {
    expect(tickPlan(at('2026-12-04T20:37:00+01:00')).collect).toBe(false); // Friday 20:37
    expect(tickPlan(at('2026-12-04T22:07:00+01:00')).collect).toBe(true); // Friday 22:07
    expect(tickPlan(at('2026-12-04T23:37:00+01:00')).collect).toBe(true); // Friday 23:37
    expect(tickPlan(at('2026-12-05T00:07:00+01:00')).collect).toBe(true); // Saturday 00:07, Friday's evening
    expect(tickPlan(at('2026-12-05T00:37:00+01:00')).collect).toBe(true);
    expect(tickPlan(at('2026-12-05T01:07:00+01:00')).collect).toBe(false);
  });

  it('does not take Saturday and Sunday evenings for match evenings', () => {
    expect(tickPlan(at('2026-12-05T22:37:00+01:00')).collect).toBe(false); // Saturday 22:37
    expect(tickPlan(at('2026-12-06T23:07:00+01:00')).collect).toBe(false); // Sunday 23:07
    expect(tickPlan(at('2026-12-07T00:07:00+01:00')).collect).toBe(false); // Monday 00:07, after a Sunday
  });

  it('collects every other hour during the day, at the first tick of the hour', () => {
    expect(tickPlan(at('2026-12-05T07:07:00+01:00')).collect).toBe(true);
    expect(tickPlan(at('2026-12-05T07:37:00+01:00')).collect).toBe(false);
    expect(tickPlan(at('2026-12-05T08:07:00+01:00')).collect).toBe(false);
    expect(tickPlan(at('2026-12-05T13:29:00+01:00')).collect).toBe(true); // a tick 22 minutes late
    expect(tickPlan(at('2026-12-05T21:07:00+01:00')).collect).toBe(true);
    expect(tickPlan(at('2026-12-05T03:07:00+01:00')).collect).toBe(false);
  });

  it('collects and rebuilds every morning at 5:30, and keeps the workflows enabled on Mondays', () => {
    expect(tickPlan(at('2026-12-05T05:37:00+01:00'))).toEqual({ collect: true, rebuild: true, keepalive: false });
    expect(tickPlan(at('2026-12-07T05:37:00+01:00'))).toEqual({ collect: true, rebuild: true, keepalive: true });
    expect(tickPlan(at('2026-12-07T05:07:00+01:00'))).toEqual({ collect: false, rebuild: false, keepalive: false });
  });

  it('follows Paris time in summer', () => {
    expect(tickPlan(at('2027-04-02T22:07:00+02:00')).collect).toBe(true); // Friday 22:07, summer time
    expect(tickPlan(at('2027-04-02T20:07:00Z')).collect).toBe(true); // the same instant in UTC
    expect(tickPlan(at('2027-04-02T21:37:00+02:00')).collect).toBe(false); // Friday 21:37
    expect(tickPlan(at('2027-04-05T05:37:00+02:00')).rebuild).toBe(true); // Monday morning
  });
});

describe('runPlan', () => {
  const quiet = at('2026-12-05T03:07:00+01:00');

  it('follows the clock for its ticks', () => {
    expect(runPlan('workflow_dispatch', true, quiet)).toEqual({ collect: false, rebuild: false, keepalive: false });
  });

  it('collects and keeps the workflows enabled for a run started by hand', () => {
    expect(runPlan('workflow_dispatch', false, quiet)).toEqual({ collect: true, rebuild: false, keepalive: true });
  });

  it('collects for a scheduled GitHub run, the backup', () => {
    expect(runPlan('schedule', false, quiet)).toEqual({ collect: true, rebuild: false, keepalive: false });
  });
});
