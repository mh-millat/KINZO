"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, HelpCircle } from "lucide-react";

type FaqItem = {
  id: string;
  question: string;
  answer: string;
  linkLabel?: string;
  linkHref?: string;
};

const FAQ_ITEMS: FaqItem[] = [
  {
    id: "cod",
    question: "How does Nationwide Cash on Delivery work?",
    answer:
      "You can place your order online and pay in cash when your parcel arrives at your doorstep anywhere in Bangladesh. Delivery charges are calculated at checkout based on your delivery zone.",
  },
  {
    id: "exchange",
    question: "Can I exchange a size if it does not fit?",
    answer:
      "Yes. Unused items with original tags and packaging are eligible for an easy size exchange within 7 days of delivery, subject to stock availability.",
  },
  {
    id: "tracking",
    question: "How do I track my KINZO order?",
    answer:
      "Sign in to your account and open My Orders to see real-time order status updates, dispatch progress, and invoice details.",
    linkLabel: "Go to My Orders",
    linkHref: "/account",
  },
  {
    id: "flash-sale",
    question: "How do Flash Sale deals work?",
    answer:
      "Flash Sale items feature limited-time markdowns curated by KINZO. Discounted pricing applies automatically while stock lasts and while the product remains active in Flash Sale.",
    linkLabel: "Browse Flash Sale",
    linkHref: "/shop?flashSale=true",
  },
];

export default function StoreFaqAccordion() {
  const [openId, setOpenId] = useState<string | null>(FAQ_ITEMS[0].id);

  return (
    <section className="mx-auto w-full max-w-[1680px] px-3 pt-10 sm:px-5 lg:px-6">
      <div className="glass-card rounded-2xl p-4 sm:p-6">
        <div className="mb-4 flex items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-primary/15 text-primary">
            <HelpCircle size={15} />
          </span>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-primary">
              Quick Answers
            </p>
            <h2 className="text-sm font-bold tracking-tight text-foreground sm:text-base">
              Frequently Asked Questions
            </h2>
          </div>
        </div>

        <div className="divide-y divide-border/70">
          {FAQ_ITEMS.map((item) => {
            const isOpen = openId === item.id;

            return (
              <div key={item.id} className="py-2.5 first:pt-0 last:pb-0">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenId(isOpen ? null : item.id)}
                  className="flex w-full items-center justify-between gap-3 py-1 text-left text-xs font-semibold text-foreground transition hover:text-primary"
                >
                  <span>{item.question}</span>
                  <ChevronDown
                    size={15}
                    className={`shrink-0 text-muted-foreground transition-transform duration-200 ${
                      isOpen ? "rotate-180 text-primary" : ""
                    }`}
                  />
                </button>

                {isOpen && (
                  <div className="pt-1.5 text-xs leading-relaxed text-muted-foreground">
                    <p>{item.answer}</p>
                    {item.linkHref && item.linkLabel && (
                      <Link
                        href={item.linkHref}
                        className="mt-1.5 inline-flex font-semibold text-primary transition hover:text-secondary"
                      >
                        {item.linkLabel} &rarr;
                      </Link>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
