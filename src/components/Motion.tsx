import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Check, Copy, FileText, PenLine, Plus } from 'lucide-react';
import { grain, morph } from '../lib/motion';
import { SocialPlatform } from '../types';

/** A number that drops into the old one's place when it changes. */
export const Pop: React.FC<{ value: string | number }> = ({ value }) => (
  <span key={value} className="pop tabular-nums">{value}</span>
);

/** Copy, and for a moment a tick. */
export const CopyIcon: React.FC<{ copied: boolean }> = ({ copied }) => (
  <span className="icons w-3.5 h-3.5" aria-hidden="true">
    <Copy data-on={!copied} className="w-3.5 h-3.5" />
    <Check data-on={copied} className="w-3.5 h-3.5 text-emerald-400" />
  </span>
);

/** A panel that grows out of the button that opened it. */
export const Morph: React.FC<{ from: string; className?: string; children: React.ReactNode }> = ({ from, className, children }) => {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const button = document.getElementById(from);
    if (ref.current && button) morph(ref.current, button);
  }, [from]);
  return <div ref={ref} className={className}>{children}</div>;
};

/** Text that comes out of grain, the first time a new post is shown. */
export const Developed: React.FC<{ fresh: boolean; className?: string; children: React.ReactNode }> = ({ fresh, className = '', children }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [first] = useState(fresh);
  useLayoutEffect(() => {
    if (first && ref.current) grain(ref.current, '#334155', 600);
  }, [first]);
  return <div ref={ref} className={`relative overflow-hidden ${className}`}>{children}</div>;
};

const NAMES: Record<SocialPlatform, string> = { twitter: 'Twitter / X', linkedin: 'LinkedIn', threads: 'Threads', instagram: 'Instagram', facebook: 'Facebook' };

/** While Gemini writes: one card for each channel, put together in the order they were picked. */
export const PostsBeingWritten: React.FC<{ platforms: SocialPlatform[] }> = ({ platforms }) => (
  <div role="status" aria-label={`Writing posts for ${platforms.map((p) => NAMES[p]).join(', ')}`} className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-6">
    {platforms.map((p, i) => (
      <div key={p} className="build-in bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3" style={{ animationDelay: `${i * 120}ms` }}>
        <p className="text-sm font-bold text-white"><span className="shimmer">Writing for {NAMES[p]}</span></p>
        <div aria-hidden="true" className="space-y-2.5">
          {['w-11/12', 'w-full', 'w-4/5', 'w-2/5'].map((w) => <div key={w} className={`organic h-3 ${w}`} />)}
        </div>
      </div>
    ))}
  </div>
);

/** A round plus that parts into the two ways to start a post. */
export const NewPost: React.FC<{ onDoc: () => void; onText: () => void }> = ({ onDoc, onText }) => {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc); };
  }, [open]);
  const go = (what: () => void) => { setOpen(false); what(); };
  const options = [
    { label: 'Write it myself', icon: PenLine, run: onText, y: -64 },
    { label: 'From a Google Doc', icon: FileText, run: onDoc, y: -130 },
  ];
  return (
    <div ref={box} className="fixed right-5 z-40 w-14 h-14" style={{ bottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}>
      <svg aria-hidden="true" className="absolute w-0 h-0">
        <filter id="goo"><feGaussianBlur in="SourceGraphic" stdDeviation="7" /><feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -9" /></filter>
      </svg>
      {/* The blobs only: text and icons sit above the filter, so they stay sharp. */}
      <div aria-hidden="true" className="goo absolute -inset-x-2 -bottom-2 h-48 flex items-end justify-center pb-2 pointer-events-none" style={{ filter: 'url(#goo)' }}>
        {options.map((o) => <span key={o.label} className="absolute w-12 h-12 mb-1 rounded-full bg-amber-500" style={{ transform: open ? `translateY(${o.y}px)` : 'none' }} />)}
        <span className="absolute w-14 h-14 rounded-full bg-amber-500" />
      </div>
      <div className="goo">
        {options.map((o, i) => (
          <button key={o.label} type="button" tabIndex={open ? 0 : -1} aria-hidden={!open} onClick={() => go(o.run)}
            className={`absolute right-1 bottom-1 h-12 flex items-center justify-end ${open ? '' : 'pointer-events-none opacity-0'}`} style={{ transform: open ? `translateY(${o.y}px)` : 'none', transitionDelay: open ? `${i * 40}ms` : '0ms' }}>
            <span className="mr-2 px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-bold text-white whitespace-nowrap">{o.label}</span>
            <span className="w-12 h-12 flex items-center justify-center text-slate-950"><o.icon className="w-5 h-5" /></span>
          </button>
        ))}
      </div>
      <button type="button" aria-expanded={open} aria-label="New post" onClick={() => setOpen(!open)} className="absolute inset-0 rounded-full flex items-center justify-center text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
        <Plus className="w-7 h-7 transition-transform duration-200" style={{ transform: open ? 'rotate(45deg)' : 'none' }} />
      </button>
    </div>
  );
};
