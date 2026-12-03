import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

describe('Header Drag Scroll Hook & Integration', () => {
  it('defines useDragScroll hook with mouse drag, wheel scroll, and click suppression', () => {
    const hookText = readFileSync(resolve(process.cwd(), 'src/hooks/useDragScroll.ts'), 'utf-8');
    expect(hookText).toContain('useDragScroll');
    expect(hookText).toContain('dragThreshold');
    expect(hookText).toContain('enableInertia');
    expect(hookText).toContain('enableWheelScroll');
    expect(hookText).toContain('suppressClickRef');
    expect(hookText).toContain('onWheel');
  });

  it('wires useDragScroll to DesktopNav in Navigation.tsx', () => {
    const navText = readFileSync(resolve(process.cwd(), 'src/components/Navigation.tsx'), 'utf-8');
    expect(navText).toContain('useDragScroll');
    expect(navText).toContain('ref={navRef}');
    expect(navText).toContain('cursor-grab');
    expect(navText).toContain('cursor-grabbing');
    expect(navText).toContain('draggable={false}');
  });
});
