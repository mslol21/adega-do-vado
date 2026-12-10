import React from 'react';

export const PageSkeleton: React.FC<{ label?: string }> = ({ label = 'Carregando...' }) => (
  <div
    role="status"
    aria-live="polite"
    className="min-h-screen flex flex-col items-center justify-center px-4"
    style={{ backgroundColor: '#080508' }}
  >
    <div className="flex flex-col items-center gap-4">
      <div
        className="w-11 h-11 border-4 rounded-full animate-spin"
        style={{ borderColor: 'rgba(201,150,60,0.2)', borderTopColor: '#F2BC1B' }}
      />
      <p className="font-serif text-base tracking-wide" style={{ color: '#C9963C' }}>
        {label}
      </p>
    </div>
  </div>
);

export const CatalogSkeleton: React.FC = () => (
  <div
    role="status"
    aria-label="Carregando catálogo"
    className="min-h-screen"
    style={{ backgroundColor: '#080508' }}
  >
    {/* Navbar placeholder (matches fixed h-16 Navbar) */}
    <div className="fixed top-0 left-0 right-0 z-40 h-16 border-b border-[#C9963C]/15 bg-[#0D151D]/90 px-4">
      <div className="max-w-7xl mx-auto h-full flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-white/10" />
          <div className="space-y-1.5">
            <div className="h-4 w-36 rounded bg-white/10" />
            <div className="h-2.5 w-24 rounded bg-white/5" />
          </div>
        </div>
        <div className="hidden md:block h-10 w-80 rounded-2xl bg-white/5" />
        <div className="w-10 h-10 rounded-full bg-white/10" />
      </div>
    </div>

    {/* Banner + grid placeholder (matches StoreView pt-20 + SocialProof min-h-[220px]) */}
    <div className="max-w-7xl mx-auto px-4 pt-24 pb-16 space-y-12">
      <div className="min-h-[220px] rounded-2xl sm:rounded-3xl bg-white/5 border border-[#C9963C]/15" />

      <div className="space-y-4">
        <div className="h-7 w-48 rounded-lg bg-white/10" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div
              key={idx}
              className="rounded-2xl sm:rounded-3xl border border-[#C9963C]/15 bg-[#100810] overflow-hidden"
            >
              <div className="aspect-square bg-white/5" />
              <div className="p-4 space-y-3">
                <div className="h-4 w-3/4 rounded bg-white/10" />
                <div className="h-3 w-full rounded bg-white/5" />
                <div className="flex items-center justify-between pt-2">
                  <div className="h-6 w-20 rounded bg-[#C9963C]/20" />
                  <div className="h-10 w-10 rounded-xl bg-[#C9963C]/20" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  </div>
);
