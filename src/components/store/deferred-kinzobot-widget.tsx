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
    <div className="fixed bottom-24 right-4 z-[45] md:bottom-6 md:right-6">
      {welcomeVisible && (
        <div className="absolute bottom-[calc(100%+10px)] right-0 flex w-[min(290px,calc(100vw-32px))] items-start gap-2 rounded-2xl border border-[#E0E7FF] bg-white p-3 text-sm text-[#0F172A] shadow-xl [color-scheme:light]">
          <button type="button" onClick={() => { setOpened(true); setWelcomeVisible(false); }} className="flex-1 text-left leading-relaxed hover:text-[#4F46E5]">
            স্যার, কীভাবে সহায়তা করতে পারি?
          </button>
          <button type="button" aria-label="Dismiss welcome message" onClick={() => setWelcomeVisible(false)} className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-[#475569] hover:bg-[#F1F5F9]" title="Close welcome message">
            <X size={16} />
          </button>
        </div>
      )}
      <button
        type="button"
        aria-label="Open KINZO chat assistant"
        title="KINZO chat assistant"
        onClick={() => { setOpened(true); setWelcomeVisible(false); }}
        className="grid h-[50px] w-[50px] place-items-center rounded-full bg-[#1E1B4B] text-white shadow-lg transition-transform hover:scale-105 hover:bg-[#4F46E5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] focus-visible:ring-offset-2 motion-reduce:transform-none motion-reduce:transition-none"
      >
        <Image src="/images/bot.png" alt="" width={38} height={38} priority className="h-[38px] w-[38px] rounded-full object-contain" />
      </button>
    </div>
  );
}
