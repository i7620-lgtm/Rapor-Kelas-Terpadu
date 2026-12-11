import React from 'react';
import { NAV_ITEMS, DATA_ACTIONS } from '../constants';
import { AppearanceControls } from './AppearanceControls';
import { PWAInstallButton, PWAInstallGuideModal } from './PWAInstallButton';
import { useDragScroll } from '../hooks/useDragScroll';

const useSyncNavHeight = (ref: React.RefObject<HTMLElement | null>) => {
  React.useLayoutEffect(() => {
    const element = ref.current;
    if (!element || typeof document === 'undefined') return;

    const updateHeight = () => {
      const rect = element.getBoundingClientRect();
      const bottom = Math.max(0, Math.ceil(rect.bottom));
      document.documentElement.style.setProperty('--app-nav-height', `${bottom}px`);
    };

    updateHeight();

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(updateHeight);
      observer.observe(element);
    }
    window.addEventListener('resize', updateHeight);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', updateHeight);
      document.documentElement.style.removeProperty('--app-nav-height');
    };
  }, [ref]);
};

const DesktopNav = ({ activePage, setActivePage, onExport, onImport, onIsiERapor, currentPageName, enableExitWarning, onRequestExit }: any) => {
  const headerRef = React.useRef<HTMLElement | null>(null);
  useSyncNavHeight(headerRef);

  const { ref: navRef, isDragging } = useDragScroll<HTMLElement>({
    dragThreshold: 4,
    enableInertia: true,
    enableWheelScroll: true,
  });

  const handleDataAction = (id: any) => {
      if (id === 'EKSPORT') onExport();
      else if (id === 'IMPORT') onImport();
      else if (id === 'ISI_ERAPOR') onIsiERapor();
  };
  const handleNavClick = (id: any) => setActivePage(id);

  const allNavItems = [...NAV_ITEMS, ...DATA_ACTIONS];

  return (
    <header ref={headerRef} className="w-full bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shadow-sm flex flex-col print-hidden flex-shrink-0 z-50 sticky top-0 transition-colors">
      <div className="flex items-center justify-between px-4 h-12 lg:h-11">
        <div className="flex items-center">
            <h1 className="text-lg font-extrabold text-indigo-600 dark:text-indigo-400 tracking-tight">RKT</h1>
            <span className="mx-2.5 text-slate-300 dark:text-slate-600">/</span>
            <h2 className="text-sm font-medium text-slate-700 dark:text-slate-200">{currentPageName}</h2>
        </div>
        <div className="flex items-center gap-2.5">
            <PWAInstallButton />
            <AppearanceControls />
            {enableExitWarning && onRequestExit && (
              <button
                type="button"
                onClick={onRequestExit}
                title="Keluar & Cadangkan Data"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/70 hover:bg-rose-100 dark:hover:bg-rose-900/60 transition-colors cursor-pointer"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
                <span>Keluar</span>
              </button>
            )}
            <div className="h-4 w-px bg-slate-200 dark:bg-slate-700 hidden sm:block"></div>
            <div className="flex items-center gap-4 hidden sm:flex">
                <a 
                    href="/terms.html" 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 transition-colors" 
                >Ketentuan Layanan</a>
                <span className="text-slate-300 dark:text-slate-600">•</span>
                <a 
                    href="/privacy.html" 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 transition-colors" 
                >Kebijakan Privasi</a>
            </div>
        </div>
      </div>
      <div className="border-t border-slate-100 dark:border-slate-800"></div>
      <nav 
        ref={navRef}
        className={`flex-1 px-4 py-1.5 overflow-x-auto whitespace-nowrap scrollbar-hide flex gap-1.5 items-center no-scrollbar transition-colors ${
          isDragging ? 'cursor-grabbing select-none' : 'cursor-grab'
        }`}
      >
        {allNavItems.map((item: any) => (
          <a
            key={item.id}
            href="#"
            draggable={false}
            onClick={(e) => { 
                e.preventDefault(); 
                if (DATA_ACTIONS.some(da => da.id === item.id)) {
                    handleDataAction(item.id);
                } else {
                    handleNavClick(item.id);
                }
            }}
            className={`inline-flex items-center min-h-[30px] lg:min-h-0 px-2.5 py-1 text-xs font-medium rounded-full transition-all duration-200 border select-none ${
              isDragging ? 'cursor-grabbing' : 'cursor-pointer'
            } ${
              activePage === item.id 
                ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm' 
                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white shadow-sm'
            }`}
          >
            <span className="truncate">{item.label}</span>
          </a>
        ))}
      </nav>
    </header>
  );
};

const MobileNav = ({ activePage, setActivePage, onExport, onImport, onIsiERapor, isMobileMenuOpen, setIsMobileMenuOpen, currentPageName, enableExitWarning, onRequestExit }: any) => {
    const headerRef = React.useRef<HTMLElement | null>(null);
    const [isInstallGuideOpen, setIsInstallGuideOpen] = React.useState(false);
    useSyncNavHeight(headerRef);

    const handleNavClick = (id: any) => {
        setActivePage(id);
        setIsMobileMenuOpen(false);
    };
    const handleDataAction = (id: any) => {
        const action = id === 'EKSPORT' ? onExport : id === 'IMPORT' ? onImport : onIsiERapor;
        if (action) action();
        setIsMobileMenuOpen(false);
    };

    const allNavItems = [...NAV_ITEMS, ...DATA_ACTIONS];

    return (
        <div className="print-hidden sticky top-0 z-50 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shadow-sm transition-colors">
            <header 
                ref={headerRef}
                className="h-12 flex items-center justify-between px-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 active:bg-slate-100 dark:active:bg-slate-700 select-none transition-colors duration-150"
                onClick={() => {
                    setIsMobileMenuOpen(!isMobileMenuOpen);
                }}
            >
                <div className="flex items-center min-w-0 mr-2">
                    <h1 className="text-base font-bold text-indigo-600 dark:text-indigo-400 tracking-tight flex-shrink-0">RKT</h1>
                    <span className="mx-1.5 text-slate-300 dark:text-slate-600 flex-shrink-0">/</span>
                    <h2 className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate">{currentPageName}</h2>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                    <PWAInstallButton compact={true} responsiveVisibility="tablet-up" />
                    <AppearanceControls compact={true} />
                    {enableExitWarning && onRequestExit && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsMobileMenuOpen(false);
                          onRequestExit();
                        }}
                        title="Keluar & Cadangkan Data"
                        className="h-8 inline-flex items-center gap-1 px-2 text-xs font-semibold rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/70 hover:bg-rose-100 dark:hover:bg-rose-900/60 transition-colors cursor-pointer"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                        </svg>
                        <span>Keluar</span>
                      </button>
                    )}
                    <button 
                        type="button"
                        aria-label={isMobileMenuOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
                        className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            {isMobileMenuOpen 
                            ? <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            : <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16m-7 6h7" />
                            }
                        </svg>
                    </button>
                </div>
            </header>
            
            {isMobileMenuOpen && (
                <>
                    <div 
                        className="fixed top-12 inset-x-0 bottom-0 bg-black/40 backdrop-blur-sm z-40"
                        onClick={() => setIsMobileMenuOpen(false)}
                    ></div>
                    <div
                        className={`absolute top-12 left-0 right-0 z-50 transition-transform duration-300 ease-in-out ${
                            isMobileMenuOpen ? 'translate-y-0' : '-translate-y-full'
                        }`}
                    >
                        <div className="p-3 w-full max-h-[calc(100dvh-3rem)] overflow-y-auto bg-white dark:bg-slate-900 shadow-md border-b border-slate-200 dark:border-slate-800">
                            <div className="flex flex-wrap justify-center gap-1.5">
                                {allNavItems.map(item => (
                                    <button
                                        key={item.id}
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            if (NAV_ITEMS.some(nav => nav.id === item.id)) {
                                                handleNavClick(item.id);
                                            } else {
                                                handleDataAction(item.id);
                                            }
                                        }}
                                        className={`h-8 px-3 py-1 text-xs font-medium rounded-lg shadow-sm transition-all duration-200 inline-flex items-center justify-center ${
                                            activePage === item.id 
                                            ? 'bg-indigo-600 text-white' 
                                            : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-700'
                                        }`}
                                    >
                                        {item.label}
                                    </button>
                                ))}
                                <a
                                    href="/terms.html"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setIsMobileMenuOpen(false);
                                    }}
                                    className="h-8 px-3 py-1 text-xs font-medium rounded-lg shadow-sm transition-all duration-200 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-700 inline-flex items-center justify-center"
                                >
                                    Ketentuan Layanan
                                </a>
                                <a
                                    href="/privacy.html"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setIsMobileMenuOpen(false);
                                    }}
                                    className="h-8 px-3 py-1 text-xs font-medium rounded-lg shadow-sm transition-all duration-200 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-700 inline-flex items-center justify-center"
                                >
                                    Kebijakan Privasi
                                </a>
                                <PWAInstallButton
                                    variant="menu"
                                    responsiveVisibility="phone-only"
                                    onOpenGuide={() => {
                                        setIsMobileMenuOpen(false);
                                        setIsInstallGuideOpen(true);
                                    }}
                                    onInstallTriggered={() => setIsMobileMenuOpen(false)}
                                />
                            </div>
                        </div>
                    </div>
                </>
            )}

            <PWAInstallGuideModal
                isOpen={isInstallGuideOpen}
                onClose={() => setIsInstallGuideOpen(false)}
            />
        </div>
    );
};

const Navigation = (props: any) => {
    if (props.isMobile) {
        return <MobileNav {...props} isMobileMenuOpen={props.isMobileMenuOpen} setIsMobileMenuOpen={props.setIsMobileMenuOpen} />;
    }
    return <DesktopNav {...props} />;
};

export default Navigation;
