"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useState } from "react";
import { X } from "lucide-react";

const KinzoBotWidget = dynamic(() => import("../../../KinzoBot/widget"), {
  ssr: false,
});

export default function DeferredKinzoBotWidget() {
  const [opened, setOpened] = useState(false);
  const [welcomeVisible, setWelcomeVisible] = useState(true);

  if (opened) return <KinzoBotWidget initialOpen />;

  return (
    <div className="fixed bottom-[calc(6rem+env(safe-area-inset-bottom))] right-[calc(0.75rem+env(safe-area-inset-right))] z-[60] md:bottom-[calc(1.5rem+env(safe-area-inset-bottom))] md:right-[calc(1.5rem+env(safe-area-inset-right))]">
      {welcomeVisible && (
        <div className="absolute bottom-[calc(100%+8px)] right-0 flex w-[min(230px,calc(100vw-36px))] items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs text-[#0F172A] shadow-md [color-scheme:light] sm:w-[230px]">
          <button type="button" onClick={() => { setOpened(true); setWelcomeVisible(false); }} className="min-w-0 flex-1 text-left leading-snug hover:text-[#4F46E5]">
            স্যার, কীভাবে সহায়তা করতে পারি?
          </button>
          <button type="button" aria-label="Dismiss welcome message" onClick={() => setWelcomeVisible(false)} className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-[#64748B] hover:bg-[#F1F5F9]" title="Close welcome message">
            <X size={14} />
          </button>
        </div>
      )}
      <button
        type="button"
        aria-label="Open KINZO chat assistant"
        title="KINZO chat assistant"
        onClick={() => { setOpened(true); setWelcomeVisible(false); }}
        className="grid h-[48px] w-[48px] place-items-center rounded-full bg-[#1E1B4B] text-white shadow-lg transition-transform hover:scale-105 hover:bg-[#4F46E5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] focus-visible:ring-offset-2 motion-reduce:transform-none motion-reduce:transition-none"
      >
        <Image src="/images/bot.png" alt="" width={38} height={38} priority className="h-[38px] w-[38px] rounded-full object-contain" />
      </button>
    </div>
  );
}
