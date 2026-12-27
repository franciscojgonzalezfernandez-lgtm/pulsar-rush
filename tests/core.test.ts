import { describe, expect, it } from 'vitest';
import { generateCourse } from '../src/core/course';
import { AD_BAR, AD_ODDS, barPosFor, rollAdMult, BONUS_LEVEL, barMult, finishDistance, flightCash, fmt, upgradeCost, worldMult } from '../src/core/economy';
import { Flight } from '../src/core/flight';
import { initialState, specFor, step } from '../src/core/physics';
import { advanceWorld, defaultSave, parseSave, switchWorld } from '../src/core/save';
import { simulateFlight, simulateLevel } from '../src/core/sim';
import { tierFor, worldFor } from '../src/core/worlds';

/** Todos los objetivos ya destruidos: el vuelo simulado no acaba contra ninguno. */
const clear = () => Array.from({ length: 300 }, (_, i) => i);

describe('physics', () => {
  it('pitch input changes the climb and leaving the airspace ends the flight', () => {
    const spec = specFor(10, 10);
    const up = initialState(spec);
    const down = initialState(spec);
    for (let i = 0; i < 120; i++) {
      step(up, spec, { thrust: true, steer: 0, pitch: 1 }, 1 / 60);
      step(down, spec, { thrust: true, steer: 0, pitch: -1 }, 1 / 60);
    }
    expect(up.y).toBeGreaterThan(down.y + 10);
    const f = new Flight(specFor(40, 40), generateCourse(1));
    const types: string[] = [];
    for (let i = 0; i < 60 * 60 && !f.over; i++) types.push(...f.step({ thrust: true, steer: 0, pitch: 1 }, 1 / 60).map((e) => e.type));
    expect(types).toContain('airspaceOut');
    expect(types).toContain('airspaceLost');
    expect(f.finished).toBe(false);
  });
  it('thrust burns fuel and coasting does not', () => {
    const spec = specFor(0, 0);
    const a = initialState(spec);
    for (let i = 0; i < 60; i++) step(a, spec, { thrust: true, steer: 0 }, 1 / 60);
    expect(a.fuel).toBeLessThan(1);
    const b = initialState(spec);
    for (let i = 0; i < 60; i++) step(b, spec, { thrust: false, steer: 0 }, 1 / 60);
    expect(b.fuel).toBe(1);
    expect(a.z).toBeGreaterThan(b.z);
  });
  it('steering moves the rocket sideways and stays inside the lane', () => {
    const spec = specFor(10, 10);
    const s = initialState(spec);
    for (let i = 0; i < 600 && s.alive; i++) step(s, spec, { thrust: true, steer: 1 }, 1 / 60);
    expect(s.x).toBeGreaterThan(20);
    expect(Math.abs(s.x)).toBeLessThanOrEqual(85);
  });
  it('every flight ends on the surface', () => {
    const spec = specFor(3, 3);
    const s = initialState(spec);
    let n = 0;
    while (s.alive && n++ < 60 * 300) step(s, spec, { thrust: true, steer: 0 }, 1 / 60);
    expect(s.alive).toBe(false);
    expect(s.y).toBe(0);
  });
  it('each upgrade flies farther', () => {
    const base = simulateFlight(1, { engine: 2, fuel: 2, income: 0 }, clear()).distance;
    expect(simulateFlight(1, { engine: 3, fuel: 2, income: 0 }, clear()).distance).toBeGreaterThan(base);
    expect(simulateFlight(1, { engine: 2, fuel: 3, income: 0 }, clear()).distance).toBeGreaterThan(base);
  });
});

describe('course and flight', () => {
  it('is deterministic and stays inside the lane', () => {
    for (let l = 1; l <= 12; l++) {
      const c = generateCourse(l);
      expect(c).toEqual(generateCourse(l));
      expect(c.finish).toBe(finishDistance(l));
      expect(c.items.length).toBeGreaterThan(10);
      expect(c.items.every((i) => Math.abs(i.x) < 85 && i.z < c.finish)).toBe(true);
    }
  });
  it('fuel tanks refuel and targets are counted', () => {
    const c = generateCourse(1);
    c.items = [
      { id: 0, kind: 'fuel', model: 'fuel', x: 0, y: 30, z: 20, r: 60, h: 0, value: 0, rot: 0 },
      { id: 1, kind: 'target', model: 'heli', x: 0, y: 30, z: 40, r: 60, h: 0, value: 2, rot: 0 },
    ];
    const f = new Flight(specFor(5, 0), c);
    const types: string[] = [];
    for (let i = 0; i < 240 && !f.over; i++) types.push(...f.step({ thrust: true, steer: 0 }, 1 / 60).map((e) => e.type));
    expect(types).toContain('fuel');
    expect(types).toContain('target');
    expect(f.pickups).toBe(1);
    expect(f.targetValue).toBe(2);
    expect(f.targets).toBe(1);
  });
  it('a strong rocket reaches the finish line', () => {
    const r = simulateFlight(1, { engine: 30, fuel: 30, income: 0 }, clear());
    expect(r.finished).toBe(true);
  });
  it('destroyed targets never come back', () => {
    const c = generateCourse(1);
    const t = c.items.find((i) => i.kind === 'target')!;
    c.items = [{ ...t, x: 0, y: 30, z: 40, r: 60, h: 0 }];
    const a = new Flight(specFor(5, 0), c);
    for (let i = 0; i < 240 && !a.over; i++) a.step({ thrust: true, steer: 0 }, 1 / 60);
    expect(a.destroyedNow).toEqual([t.id]);
    const b = new Flight(specFor(5, 0), c, a.destroyedNow);
    for (let i = 0; i < 240 && !b.over; i++) b.step({ thrust: true, steer: 0 }, 1 / 60);
    expect(b.targets).toBe(0);
  });
});

describe('economy and progression', () => {
  it('costs grow with level and world', () => {
    expect(upgradeCost('engine', 5, 1)).toBeGreaterThan(upgradeCost('engine', 4, 1));
    expect(upgradeCost('engine', 0, 2)).toBeGreaterThan(upgradeCost('engine', 0, 1));
    expect(worldMult(1)).toBe(1);
  });
  it('pays more for distance, targets and finishing', () => {
    const base = { level: 1, distance: 500, targets: 0, finished: false };
    expect(flightCash({ ...base, distance: 900 }, 0)).toBeGreaterThan(flightCash(base, 0));
    expect(flightCash({ ...base, targets: 3 }, 0)).toBeGreaterThan(flightCash(base, 0));
    expect(flightCash({ ...base, finished: true }, 0)).toBeGreaterThan(flightCash(base, 0));
    expect(flightCash(base, 4)).toBeGreaterThan(flightCash(base, 0));
  });
  it('every world can be cleared in a reasonable number of flights', () => {
    for (const level of [1, 2, 3, 6, 12]) {
      const r = simulateLevel(level);
      expect(r.finished).toBe(true);
      expect(r.flights).toBeGreaterThanOrEqual(10);
      expect(r.flights).toBeLessThanOrEqual(60);
    }
  });
  it('formats numbers and evolves the rocket', () => {
    expect(fmt(999)).toBe('999');
    expect(fmt(1500)).toBe('1.50K');
    expect(tierFor({ engine: 0, fuel: 0 })).toBe(0);
    expect(tierFor({ engine: 40, fuel: 40 })).toBe(5);
  });
  it('changes theme every world and gets longer', () => {
    expect([1, 2, 3].map((l) => worldFor(l).kind)).toEqual(['land', 'sea', 'space']);
    expect(finishDistance(1)).toBe(5000);
    expect(finishDistance(3)).toBe(6000);
    for (let l = 1; l <= 6; l++) expect(generateCourse(l).items.filter((i) => i.kind === 'target').length).toBeGreaterThan(15);
  });
  it('ad bar gives bigger prizes narrower segments', () => {
    expect(AD_BAR.reduce((a, s) => a + s.width, 0)).toBe(100);
    expect(barMult(0)).toBe(2);
    expect(barMult(0.5)).toBe(10);
    expect(barMult(0.999)).toBe(2);
    const share = (m: number) => AD_BAR.filter((s) => s.mult === m).reduce((a, s) => a + s.width, 0);
    expect(share(2)).toBeGreaterThan(share(3));
    expect(share(3)).toBeGreaterThan(share(6));
    expect(share(6)).toBeGreaterThan(share(10));
  });
  it('hitting a target ends the flight', () => {
    const c = generateCourse(1);
    const t = c.items.find((i) => i.kind === 'target')!;
    c.items = [{ ...t, x: 0, y: 30, z: 40, r: 60, h: 0 }];
    const f = new Flight(specFor(5, 5), c);
    for (let i = 0; i < 600 && !f.over; i++) f.step({ thrust: true, steer: 0 }, 1 / 60);
    expect([f.targets, f.detonated, f.finished]).toEqual([1, true, false]);
    expect(f.distance).toBeLessThan(120);
  });
  it('the bonus world needs gems and behaves like world 8', () => {
    const s = defaultSave();
    switchWorld(s, BONUS_LEVEL);
    expect(s.level).toBe(1);
    s.bonusWorld = true;
    switchWorld(s, BONUS_LEVEL);
    expect(s.level).toBe(BONUS_LEVEL);
    expect(finishDistance(BONUS_LEVEL)).toBe(finishDistance(8));
    expect(worldFor(BONUS_LEVEL).name.en).toBe('VOLCANO ISLAND');
    switchWorld(s, 1);
    expect(s.level).toBe(1);
  });
  it('keeps each world\'s missile when switching', () => {
    const s = defaultSave();
    s.upgrades.engine = 5;
    s.best = 900;
    s.destroyed = [3];
    advanceWorld(s);
    expect([s.level, s.maxLevel, s.upgrades.engine, s.best]).toEqual([2, 2, 0, 0]);
    switchWorld(s, 1);
    expect([s.level, s.upgrades.engine, s.best, s.destroyed]).toEqual([1, 5, 900, [3]]);
    switchWorld(s, 3);
    expect(s.level).toBe(1);
  });
  it('tolerates corrupt or partial saves', () => {
    expect(parseSave('{{{')).toEqual(defaultSave());
    expect(parseSave('{"cash":7,"upgrades":{"fuel":2}}').upgrades).toEqual({ engine: 0, fuel: 2, income: 0 });
  });

  it('ad multiplier is a draw with decreasing odds that lands on its own segment', () => {
    expect(AD_ODDS.reduce((a, o) => a + o.chance, 0)).toBeCloseTo(1);
    for (let i = 1; i < AD_ODDS.length; i++) expect(AD_ODDS[i].chance).toBeLessThan(AD_ODDS[i - 1].chance);
    expect(rollAdMult(0)).toBe(2);
    expect(rollAdMult(0.999)).toBe(10);
    for (const o of AD_ODDS) for (const pick of [0, 0.3, 0.6, 0.99]) expect(barMult(barPosFor(o.mult, pick))).toBe(o.mult);
  });

  it('sea worlds launch straight up and only move forward when the player tips the missile', () => {
    const spec = specFor(5, 5, 2);
    expect(spec.vertical).toBe(true);
    expect(specFor(5, 5, 1).vertical).toBe(false);
    const fly = (pitch: number) => {
      const s = initialState(spec);
      for (let i = 0; i < 6000 && s.alive; i++) step(s, spec, { thrust: true, steer: 0, pitch }, 1 / 60);
      return s.z;
    };
    expect(fly(0)).toBeLessThan(5);
    expect(fly(-0.6)).toBeGreaterThan(300);
  });

  it('each world keeps its own cash account', () => {
    const s = defaultSave();
    s.cash = 5000;
    advanceWorld(s);
    expect(s.level).toBe(2);
    expect(s.cash).toBe(0);
    s.cash = 70;
    switchWorld(s, 1);
    expect(s.cash).toBe(5000);
    switchWorld(s, 2);
    expect(s.cash).toBe(70);
  });
});
