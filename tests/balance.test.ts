import { describe, expect, it } from 'vitest';
import { makeRng } from '../src/core/rng';
import { AVERAGE, simulateProgress } from '../src/core/sim';

/** Red de seguridad del equilibrio: si se tocan economía o niveles, la curva no debe romperse. */
describe('balance', () => {
  it('an average player progresses steadily through 40 stages', () => {
    const r = simulateProgress(40, AVERAGE, makeRng(1).next);
    expect(r.reached).toBe(41);
    expect(Math.max(...r.runsPerStage)).toBeLessThanOrEqual(8);
    expect(r.totalRuns).toBeGreaterThan(45);
    expect(r.totalRuns).toBeLessThan(120);
  });
  it('a skilled player rarely repeats a stage', () => {
    const r = simulateProgress(40, { gateAccuracy: 1, aim: 0.8 }, makeRng(1).next);
    expect(Math.max(...r.runsPerStage)).toBeLessThanOrEqual(2);
  });
  it('a weak player never hits a wall', () => {
    const r = simulateProgress(30, { gateAccuracy: 0.65, aim: 0.35 }, makeRng(1).next);
    expect(r.reached).toBe(31);
    expect(Math.max(...r.runsPerStage)).toBeLessThanOrEqual(30);
  });
});
