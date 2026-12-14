import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

describe('Unified Top Navigation & Header Controls', () => {
  it('retains useDragScroll hook definition cleanly', () => {
    const hookText = readFileSync(resolve(process.cwd(), 'src/hooks/useDragScroll.ts'), 'utf-8');
    expect(hookText).toContain('useDragScroll');
    expect(hookText).toContain('dragThreshold');
    expect(hookText).toContain('enableInertia');
    expect(hookText).toContain('enableWheelScroll');
    expect(hookText).toContain('suppressClickRef');
    expect(hookText).toContain('onWheel');
  });

  it('uses unified tablet-style clickable dropdown header across desktop, tablet, and phone without horizontal nav scroll', () => {
    const navText = readFileSync(resolve(process.cwd(), 'src/components/Navigation.tsx'), 'utf-8');
    const appText = readFileSync(resolve(process.cwd(), 'src/App.tsx'), 'utf-8');
    const controlsText = readFileSync(resolve(process.cwd(), 'src/components/AppearanceControls.tsx'), 'utf-8');

    expect(navText).not.toContain('DesktopNav');
    expect(navText).not.toContain('useDragScroll');
    expect(navText).not.toContain('overflow-x-auto');
    expect(navText).toContain('aria-expanded={isMobileMenuOpen}');
    expect(navText).toContain('getModalStackLength()');
    expect(navText).toContain('flex flex-wrap justify-center gap-1.5');
    expect(navText).toContain('Ketentuan Layanan');
    expect(navText).toContain('Kebijakan Privasi');

    expect(appText).not.toContain('isMobile={isMobile}');
    expect(controlsText).not.toContain('lg:h-auto');
  });

  it('moves PWAInstallButton into the hamburger menu on smartphone viewports while keeping it in the header on tablet and desktop', () => {
    const navText = readFileSync(resolve(process.cwd(), 'src/components/Navigation.tsx'), 'utf-8');
    const pwaText = readFileSync(resolve(process.cwd(), 'src/components/PWAInstallButton.tsx'), 'utf-8');

    expect(navText).toContain('compact={true}');
    expect(navText).toContain('responsiveVisibility="tablet-up"');
    expect(navText).toContain('variant="menu"');
    expect(navText).toContain('responsiveVisibility="phone-only"');
    expect(navText).toContain('<PWAInstallGuideModal');
    expect(pwaText).toContain("'hidden sm:inline-flex'");
    expect(pwaText).toContain("'inline-flex sm:hidden'");
  });
});
