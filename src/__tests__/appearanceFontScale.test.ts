import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  BASE_FONT_SIZE_PX,
  FONT_SIZE_STEP_PX,
  MAX_FONT_SCALE_LEVEL,
  MIN_FONT_SCALE_LEVEL,
  clampFontScaleLevel,
  getFontSizePx,
  getLegacyFontSizeCategory,
  parseSavedFontScaleLevel,
  useAppearanceStore,
} from '../stores/useAppearanceStore';

describe('Multi-step Font Scaling (A- / A / A+)', () => {
  beforeEach(() => {
    useAppearanceStore.getState().resetFontSize();
  });

  it('defines expected scale boundaries (-3 to +3) and 1px step size (13px to 19px)', () => {
    expect(MIN_FONT_SCALE_LEVEL).toBe(-3);
    expect(MAX_FONT_SCALE_LEVEL).toBe(3);
    expect(BASE_FONT_SIZE_PX).toBe(16);
    expect(FONT_SIZE_STEP_PX).toBe(1);

    expect(getFontSizePx(-3)).toBe(13);
    expect(getFontSizePx(-2)).toBe(14);
    expect(getFontSizePx(-1)).toBe(15);
    expect(getFontSizePx(0)).toBe(16);
    expect(getFontSizePx(1)).toBe(17);
    expect(getFontSizePx(2)).toBe(18);
    expect(getFontSizePx(3)).toBe(19);
  });

  it('clamps out-of-range and non-integer font scale levels safely', () => {
    expect(clampFontScaleLevel(-10)).toBe(-3);
    expect(clampFontScaleLevel(10)).toBe(3);
    expect(clampFontScaleLevel(1.6)).toBe(2);
    expect(clampFontScaleLevel(Number.NaN)).toBe(0);
  });

  it('parses and migrates legacy and numeric saved values accurately', () => {
    expect(parseSavedFontScaleLevel('small')).toBe(-2);
    expect(parseSavedFontScaleLevel('normal')).toBe(0);
    expect(parseSavedFontScaleLevel('large')).toBe(2);
    expect(parseSavedFontScaleLevel('-3')).toBe(-3);
    expect(parseSavedFontScaleLevel('3')).toBe(3);
    expect(parseSavedFontScaleLevel('-9')).toBe(-3);
    expect(parseSavedFontScaleLevel('9')).toBe(3);
    expect(parseSavedFontScaleLevel('invalid')).toBe(0);
    expect(parseSavedFontScaleLevel(null)).toBe(0);
  });

  it('maps levels to legacy category labels for compatibility', () => {
    expect(getLegacyFontSizeCategory(-3)).toBe('small');
    expect(getLegacyFontSizeCategory(-1)).toBe('small');
    expect(getLegacyFontSizeCategory(0)).toBe('normal');
    expect(getLegacyFontSizeCategory(1)).toBe('large');
    expect(getLegacyFontSizeCategory(3)).toBe('large');
  });

  it('steps down up to 3 levels (-3 / 13px) and stops at min limit', () => {
    const store = useAppearanceStore.getState();

    store.decreaseFontSize();
    expect(useAppearanceStore.getState().fontScaleLevel).toBe(-1);
    expect(getFontSizePx(useAppearanceStore.getState().fontScaleLevel)).toBe(15);

    store.decreaseFontSize();
    expect(useAppearanceStore.getState().fontScaleLevel).toBe(-2);
    expect(getFontSizePx(useAppearanceStore.getState().fontScaleLevel)).toBe(14);

    store.decreaseFontSize();
    expect(useAppearanceStore.getState().fontScaleLevel).toBe(-3);
    expect(getFontSizePx(useAppearanceStore.getState().fontScaleLevel)).toBe(13);

    // 4th press stays clamped at -3
    store.decreaseFontSize();
    expect(useAppearanceStore.getState().fontScaleLevel).toBe(-3);
    expect(getFontSizePx(useAppearanceStore.getState().fontScaleLevel)).toBe(13);
  });

  it('steps up up to 3 levels (+3 / 19px) and stops at max limit', () => {
    const store = useAppearanceStore.getState();

    store.increaseFontSize();
    expect(useAppearanceStore.getState().fontScaleLevel).toBe(1);
    expect(getFontSizePx(useAppearanceStore.getState().fontScaleLevel)).toBe(17);

    store.increaseFontSize();
    expect(useAppearanceStore.getState().fontScaleLevel).toBe(2);
    expect(getFontSizePx(useAppearanceStore.getState().fontScaleLevel)).toBe(18);

    store.increaseFontSize();
    expect(useAppearanceStore.getState().fontScaleLevel).toBe(3);
    expect(getFontSizePx(useAppearanceStore.getState().fontScaleLevel)).toBe(19);

    // 4th press stays clamped at +3
    store.increaseFontSize();
    expect(useAppearanceStore.getState().fontScaleLevel).toBe(3);
    expect(getFontSizePx(useAppearanceStore.getState().fontScaleLevel)).toBe(19);
  });

  it('supports bidirectional stepping and A reset back to Normal (0 / 16px)', () => {
    const store = useAppearanceStore.getState();

    store.increaseFontSize(); // +1
    store.increaseFontSize(); // +2
    expect(useAppearanceStore.getState().fontScaleLevel).toBe(2);

    store.decreaseFontSize(); // +2 -> +1
    expect(useAppearanceStore.getState().fontScaleLevel).toBe(1);

    store.decreaseFontSize(); // +1 -> 0
    expect(useAppearanceStore.getState().fontScaleLevel).toBe(0);

    store.increaseFontSize(); // +1
    store.increaseFontSize(); // +2
    store.increaseFontSize(); // +3
    store.resetFontSize(); // reset to 0
    expect(useAppearanceStore.getState().fontScaleLevel).toBe(0);
    expect(useAppearanceStore.getState().fontSize).toBe('normal');
    expect(getFontSizePx(useAppearanceStore.getState().fontScaleLevel)).toBe(16);
  });

  it('supports legacy setFontSize action', () => {
    const store = useAppearanceStore.getState();
    store.setFontSize('small');
    expect(useAppearanceStore.getState().fontScaleLevel).toBe(-2);
    store.setFontSize('large');
    expect(useAppearanceStore.getState().fontScaleLevel).toBe(2);
    store.setFontSize('normal');
    expect(useAppearanceStore.getState().fontScaleLevel).toBe(0);
  });

  it('wires AppearanceControls buttons to stepwise handlers and boundary disabled props', () => {
    const controlsText = readFileSync(
      resolve(process.cwd(), 'src/components/AppearanceControls.tsx'),
      'utf-8'
    );
    expect(controlsText).toContain('decreaseFontSize');
    expect(controlsText).toContain('resetFontSize');
    expect(controlsText).toContain('increaseFontSize');
    expect(controlsText).toContain('disabled={isAtMin}');
    expect(controlsText).toContain('disabled={isAtMax}');
    expect(controlsText).toContain('disabled:opacity-40 disabled:cursor-not-allowed');
  });
});
