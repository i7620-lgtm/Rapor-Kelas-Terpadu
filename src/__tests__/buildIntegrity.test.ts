import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { calculateFinalGrade } from '../utils/gradeCalculations';
import { DEFAULT_PIAGAM_SERIF_STACK, resolvePiagamFontFamily } from '../utils/fontStacks';
import { cleanupOrphanedRecords } from '../utils/dataIntegrity';
import { useNilaiStore } from '../stores/useNilaiStore';
import { useSettingsStore } from '../stores/useSettingsStore';
import { useStudentsStore } from '../stores/useStudentsStore';
import { useCurriculumStore } from '../stores/useCurriculumStore';
import { useSummaryStore } from '../stores/useSummaryStore';

describe('Build & Configuration Integrity', () => {
  it('resolves core stores and utility modules cleanly without broken imports', () => {
    expect(typeof useNilaiStore).toBe('function');
    expect(typeof useSettingsStore).toBe('function');
    expect(typeof useStudentsStore).toBe('function');
    expect(typeof useCurriculumStore).toBe('function');
    expect(typeof useSummaryStore).toBe('function');
    expect(typeof calculateFinalGrade).toBe('function');
    expect(typeof cleanupOrphanedRecords).toBe('function');
    expect(resolvePiagamFontFamily('Tinos')).toBe(DEFAULT_PIAGAM_SERIF_STACK);
  });

  it('keeps VitePWA configured for autoUpdate with immediate activation flags', () => {
    const viteConfigText = readFileSync(resolve(process.cwd(), 'vite.config.ts'), 'utf-8');
    expect(viteConfigText).toContain("registerType: 'autoUpdate'");
    expect(viteConfigText).toContain('skipWaiting: true');
    expect(viteConfigText).toContain('clientsClaim: true');
  });
});
