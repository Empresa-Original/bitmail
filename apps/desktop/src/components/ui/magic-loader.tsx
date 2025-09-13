"use client";
import React from 'react';

export function MagicLoader({ label, sublabel }: { label?: string; sublabel?: string }) {
  return (
    <div className="flex items-center gap-3 p-2">
      <div className="relative h-8 w-8">
        <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-blue-500 via-cyan-400 to-purple-500 blur-[6px] opacity-70 animate-pulse" />
        <div className="relative h-8 w-8 rounded-full border-2 border-white/20">
          <div className="absolute inset-0 rounded-full border-2 border-t-transparent border-white/70 animate-spin" />
        </div>
      </div>
      <div className="leading-tight">
        {label && <div className="text-sm text-foreground">{label}</div>}
        {sublabel && <div className="text-xs text-muted-foreground">{sublabel}</div>}
      </div>
    </div>
  );
}

export default MagicLoader;

