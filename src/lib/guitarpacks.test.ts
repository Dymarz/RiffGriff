import { describe, expect, it } from 'vitest';
import { packPath, packsNeeded } from './guitarpacks';

describe('packsNeeded', () => {
  it('lists the guitars that are not loaded yet, each once, in order', () => {
    expect(packsNeeded([30, 33, 25, 30, 0], new Set([25]))).toEqual([30]);
    expect(packsNeeded([29, 24, 29], new Set())).toEqual([29, 24]);
  });
  it('ignores everything that is not a guitar', () => {
    expect(packsNeeded([0, 33, 48, 115, 32], new Set())).toEqual([]);
  });
});

describe('packPath', () => {
  it('is relative and versioned', () => {
    expect(packPath(24)).toMatch(/^guitars\/gu-24\.sf2\?v=\d+$/);
  });
});
