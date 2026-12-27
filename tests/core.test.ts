import { describe, expect, it } from 'vitest';
import { applyGate, chargeGate, gateLabel, isGood } from '../src/core/gates';
import { generateStage } from '../src/core/level';
import { fmt, runCredits, startPower, upgradeCost } from '../src/core/economy';
import { tierFor } from '../src/core/evolution';
import { defaultSave, parseSave } from '../src/core/save';

describe('gates', () => {
  it('applies operations and never goes negative', () => {
    expect(applyGate(10, { kind: 'add', value: 5 })).toBe(15);
    expect(applyGate(3, { kind: 'add', value: -8 })).toBe(1);
    expect(applyGate(1, { kind: 'div', value: 2 })).toBe(1);
    expect(applyGate(7, { kind: 'mul', value: 3 })).toBe(21);
    expect(applyGate(7, { kind: 'div', value: 2 })).toBe(3);
    expect(applyGate(7, { kind: 'rate', value: 15 })).toBe(7);
  });
  it('charging turns a bad add gate into a good one', () => {
    const g = { kind: 'add' as const, value: -2 };
    expect(isGood(g)).toBe(false);
    chargeGate(g);
    chargeGate(g);
    expect(isGood(g)).toBe(true);
    expect(gateLabel(g)).toBe('+0');
    expect(chargeGate({ kind: 'mul', value: 2 })).toBe(false);
    for (let i = 0; i < 100; i++) chargeGate(g);
    expect(g.value).toBe(8);
  });
});

describe('level generation', () => {
  it('is deterministic and well formed for many stages', () => {
    for (let s = 1; s <= 40; s++) {
      const a = generateStage(s);
      expect(a).toEqual(generateStage(s));
      expect(a.coreHp).toBeGreaterThan(0);
      expect(a.rows[0].kind).toBe('gates');
      for (const r of a.rows) {
        if (r.kind === 'blocks') {
          expect(r.hp).toHaveLength(5);
          expect(r.hp.every((h) => h >= 0 && Number.isFinite(h))).toBe(true);
        }
      }
    }
  });
  it('first row always offers a good gate', () => {
    for (let s = 1; s <= 40; s++) {
      const r = generateStage(s).rows[0];
      if (r.kind !== 'gates') throw new Error('expected gates');
      expect(isGood(r.left) || isGood(r.right)).toBe(true);
    }
  });
  it('gets harder with the stage', () => {
    expect(generateStage(20).coreHp).toBeGreaterThan(generateStage(1).coreHp);
  });
});

describe('economy', () => {
  it('costs and power grow monotonically', () => {
    for (let l = 0; l < 30; l++) {
      expect(upgradeCost('power', l + 1)).toBeGreaterThan(upgradeCost('power', l));
      expect(startPower(l + 1)).toBeGreaterThan(startPower(l));
    }
  });
  it('rewards clearing more than failing', () => {
    const base = { stage: 3, progress: 1, blocksDestroyed: 4, coreFraction: 0.5, cleared: false };
    expect(runCredits({ ...base, coreFraction: 1, cleared: true }, 0)).toBeGreaterThan(runCredits(base, 0));
    expect(runCredits(base, 5)).toBeGreaterThan(runCredits(base, 0));
  });
  it('formats numbers', () => {
    expect(fmt(999)).toBe('999');
    expect(fmt(1500)).toBe('1.50K');
    expect(fmt(2_500_000)).toBe('2.50M');
  });
});

describe('evolution and save', () => {
  it('picks tiers by power', () => {
    expect(tierFor(0).id).toBe(0);
    expect(tierFor(15).id).toBe(1);
    expect(tierFor(1e9).id).toBe(5);
  });
  it('tolerates corrupt or partial saves', () => {
    expect(parseSave('{{{')).toEqual(defaultSave());
    expect(parseSave('{"credits":7,"upgrades":{"rate":2}}').upgrades).toEqual({ power: 0, rate: 2, earn: 0 });
  });
});
