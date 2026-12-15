"use client";

import { useEffect, useRef, useState } from "react";
import { X, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import StorefrontImage from "@/components/store/storefront-image";

type Product = { id: string; name: string; slug: string; priceMinor: number; comparePriceMinor: number | null; currency: string; imageUrl: string | null; availableQty: number; inStock: boolean; variants: { id: string; name: string; priceMinor: number; availableQty: number }[] };
type Coupon = { code: string; description: string | null; discountType: string; discountValue: number; minimumOrderMinor: number; maximumDiscountMinor: number | null; appliesTo?: string };
type Message = { role: "bot" | "user"; text?: string; products?: Product[]; coupons?: Coupon[]; categories?: string[] };
const greeting = "আসসালামু আলাইকুম! আপনাকে কীভাবে সহায়তা করতে পারি?";
const taka = (minor: number) => `৳${(minor / 100).toLocaleString("bn-BD", { maximumFractionDigits: 2 })}`;
const quickPrompts = ["Track an order", "Search products", "Browse categories", "Cash on Delivery"];
const launcherBottom = (width: number) => width > 0 && width < 768 ? 96 : 24;

export default function KinzoBotWidget({ initialOpen = false }: { initialOpen?: boolean }) {
    const router = useRouter();
    const [open, setOpen] = useState(initialOpen);
    const [query, setQuery] = useState("");
    const [busy, setBusy] = useState(false);
    const [selected, setSelected] = useState<Product | null>(null);
    const [variantId, setVariantId] = useState("");
    const [messages, setMessages] = useState<Message[]>(() => initialOpen ? [{ role: "bot", text: greeting }] : []);
    const [copiedCoupon, setCopiedCoupon] = useState("");
    const [side, setSide] = useState<"left" | "right">("right");
    const [top, setTop] = useState<number | null>(null);
    const [viewport, setViewport] = useState({ width: 0, height: 0 });
    const drag = useRef<{ x: number; y: number; top: number; moved: boolean } | null>(null);
    const suppressClick = useRef(false);

    useEffect(() => {
        const resize = () => {
            setViewport({ width: window.innerWidth, height: window.innerHeight });
            setTop((current) => current === null ? null : Math.max(12, Math.min(window.innerHeight - launcherBottom(window.innerWidth) - 50, current)));
        };
        resize();
        const move = (event: PointerEvent) => {
            if (!drag.current) return;
            if (Math.abs(event.clientX - drag.current.x) + Math.abs(event.clientY - drag.current.y) > 5) drag.current.moved = true;
            setTop(Math.max(12, Math.min(window.innerHeight - launcherBottom(window.innerWidth) - 50, drag.current.top + event.clientY - drag.current.y)));
            if (event.clientX < window.innerWidth / 2) setSide("left"); else setSide("right");
        };
        const end = () => {
            if (drag.current?.moved) {
                suppressClick.current = true;
                window.setTimeout(() => { suppressClick.current = false; }, 0);
            }
            drag.current = null;
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", end);
        window.addEventListener("resize", resize);
        return () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", end); window.removeEventListener("resize", resize); };
    }, []);

    const openChat = () => {
        setOpen(true);
        setMessages((old) => old.length ? old : [{ role: "bot", text: greeting }]);
    };

    function navigateTo(action: { navigateTo: string; scrollTarget?: string; reply: string }) {
        const destination = new URL(action.navigateTo, window.location.origin);
            if (destination.origin !== window.location.origin || !/^\/(search|shop|products|products\/[^/]+|categories|categories\/[^/]+|brands|account|cart|profile|wishlist|login|register)$/.test(destination.pathname)) return;
        setMessages((old) => [...old, { role: "bot", text: action.reply }]);
        setOpen(true);
        router.push(`${destination.pathname}${destination.search}${destination.hash}`, { scroll: false });
        window.setTimeout(() => {
            if (destination.hash !== "#buy-now" && destination.searchParams.get("focus") !== "buy") {
                document.querySelector("main")?.scrollIntoView({ behavior: "smooth", block: "start" });
            }
            setOpen(false);
        }, 650);
    }

    async function send(text = query) {
        const value = text.trim();
        if (!value || busy) return;
        setQuery(""); setBusy(true);
        setMessages((old) => [...old, { role: "user", text: value }]);
        try {
            const response = await fetch(`/api/kinzobot?q=${encodeURIComponent(value)}`);
            const json = await response.json();
            if (!response.ok || !json.success) {
                setMessages((old) => [...old, { role: "bot", text: typeof json.message === "string" ? json.message : "KinzoBot is temporarily unavailable. Please wait a moment and try again. দুঃখিত, একটু অপেক্ষা করে আবার চেষ্টা করুন।" }]);
                return;
            }
            const data = json.data;
            if (data.navigation && typeof data.navigation.navigateTo === "string" && typeof data.navigation.reply === "string") {
                navigateTo(data.navigation);
                return;
            }
            setMessages((old) => [...old, { role: "bot", ...(data.reply ? { text: data.reply } : {}), ...(data.coupons ? { coupons: data.coupons } : {}), ...(data.products ? { products: data.products } : {}), ...(data.categories ? { categories: data.categories } : {}) }]);
            if (data.purchaseRequested && data.products?.length === 1) {
                setSelected(data.products[0]); setVariantId("");
            }
        } catch {
            setMessages((old) => [...old, { role: "bot", text: "দুঃখিত, এই মুহূর্তে তথ্য পেতে সমস্যা হচ্ছে। অনুগ্রহ করে একটু অপেক্ষা করুন।" }]);
        } finally { setBusy(false); }
    }

    async function checkout(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault(); if (!selected || busy) return;
        const form = new FormData(event.currentTarget);
        setBusy(true);
        try {
            const order = await fetch("/api/orders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
                paymentMethod: "SSLCOMMERZ", items: [{ productId: selected.id, ...(selected.variants.length ? { variantId } : {}), quantity: 1 }],
                shippingAddress: { fullName: form.get("fullName"), phone: form.get("phone"), addressLine1: form.get("addressLine1"), area: form.get("area"), city: form.get("city"), district: form.get("district"), country: "Bangladesh" },
            }) });
            const orderData = await order.json();
            if (!order.ok || !orderData.success || !orderData.order?.orderId) throw new Error("order failed");
            const payment = await fetch("/api/payments/sslcommerz/session", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId: orderData.order.orderId }) });
            const paymentData = await payment.json();
            const url = paymentData.session?.gatewayUrl;
            if (!payment.ok || !paymentData.success || !url) throw new Error("payment failed");
            window.location.assign(url);
        } catch {
            setMessages((old) => [...old, { role: "bot", text: "দুঃখিত, চেকআউটে সমস্যা হচ্ছে। অনুগ্রহ করে একটু অপেক্ষা করুন।" }]);
            setSelected(null);
        } finally { setBusy(false); }
    }

    const sideStyle = side === "right" ? { right: 16 } : { left: 16 };
    const panelWidth = Math.max(0, Math.min(viewport.width < 640 ? 360 : 370, viewport.width - 24));
    const bottomOffset = launcherBottom(viewport.width);
    const panelMaxHeight = viewport.width > 0 && viewport.width < 640 ? viewport.height * 0.75 : viewport.height * (viewport.width > 0 && viewport.width < 1024 ? 0.75 : 0.72);
    const panelHeight = Math.max(0, Math.min(440, panelMaxHeight, viewport.height - 24));
    const anchorTop = top ?? viewport.height - bottomOffset - 50;
    const belowTop = anchorTop + 60;
    const rawPanelTop = belowTop + panelHeight <= viewport.height - 12 ? belowTop : anchorTop - panelHeight - 10;
    const panelTop = viewport.height ? Math.max(12, Math.min(viewport.height - panelHeight - 12, rawPanelTop)) : 12;
    const panelLeft = side === "left" ? 12 : Math.max(12, viewport.width - panelWidth - 12);
    const panelPosition = viewport.width > 0 ? { top: panelTop, left: panelLeft, width: panelWidth, height: panelHeight } : undefined;
    return <div className="kb-root" style={{ ...sideStyle, ...(top === null ? {} : { top }) }}>
        {open && <section className="kb-panel" style={panelPosition} aria-label="KinzoBot chat">
            <header className="kb-head"><div className="kb-brand"><span><Image src="/images/bot.png" alt="" width={30} height={30} /></span><strong>KinzoBot</strong></div><button aria-label="Close chat" onClick={() => setOpen(false)}><X size={19} /></button></header>
            <div className="kb-messages" aria-live="polite">
                {messages.length <= 1 && <nav className="kb-prompts" aria-label="Quick prompts">
                    {quickPrompts.map((prompt) => <button type="button" key={prompt} onClick={() => void send(prompt)}>{prompt}</button>)}
                </nav>}
                {messages.map((message, index) => <div className={`kb-message ${message.role}`} key={index}>
                    {message.role === "bot" && <Image src="/images/bot.png" alt="KinzoBot" width={30} height={30} className="kb-avatar" />}
                    <div className="kb-message-content">
                    {message.text && <p>{message.text}</p>}
                    {message.categories?.length ? <small className="kb-category-list">{message.categories.join(" · ")}</small> : null}
                    {message.products?.length === 0 && <p>এই শর্তে কোনো মজুত পণ্য পাওয়া যায়নি।</p>}
                    {message.products?.map((product) => <article className="kb-product" key={product.id}>
                        {product.imageUrl && (
                            <div className="relative h-[110px] w-full overflow-hidden rounded-lg">
                                <StorefrontImage src={product.imageUrl} alt={product.name} sizes="370px" className="object-cover" />
                            </div>
                        )}
                        <strong>{product.name}</strong><span>{taka(product.priceMinor)} {product.comparePriceMinor && product.comparePriceMinor > product.priceMinor && <del>{taka(product.comparePriceMinor)}</del>}</span>
                        <small>{product.availableQty > 0 ? `মজুত: ${product.availableQty}` : "স্টকে নেই"}</small>
                        <button disabled={!product.inStock} onClick={() => { setSelected(product); setVariantId(""); }}>কিনুন / চেকআউট</button>
                    </article>)}
                    {message.coupons?.map((coupon) => <article className="kb-coupon" key={coupon.code}><strong>{coupon.code}</strong><p>{coupon.description ?? (coupon.discountType === "PERCENTAGE" ? `${coupon.discountValue}% discount` : `${taka(coupon.discountValue)} discount`)}</p><small>Applies to: {coupon.appliesTo ?? "eligible products"}. Minimum order: {taka(coupon.minimumOrderMinor)}{coupon.maximumDiscountMinor == null ? "" : `. Maximum discount: ${taka(coupon.maximumDiscountMinor)}`}</small><button type="button" className="kb-copy" onClick={async () => { try { await navigator.clipboard.writeText(coupon.code); setCopiedCoupon(coupon.code); window.setTimeout(() => setCopiedCoupon((current) => current === coupon.code ? "" : current), 1800); } catch { setCopiedCoupon(""); } }}>{copiedCoupon === coupon.code ? "Copied" : "Copy code"}</button></article>)}
                    </div>
                </div>)}
                {selected && <form className="kb-checkout" onSubmit={checkout}>
                    <strong>{selected.name} · {taka(selected.priceMinor)}</strong>
                    {selected.variants.length > 0 && <select value={variantId} onChange={(event) => setVariantId(event.target.value)} required aria-label="পণ্যের ধরন"><option value="">পণ্যের ধরন বাছুন</option>{selected.variants.map((variant) => <option key={variant.id} value={variant.id} disabled={variant.availableQty < 1}>{variant.name} · {taka(variant.priceMinor)}{variant.availableQty < 1 ? " · স্টকে নেই" : ""}</option>)}</select>}
                    <input name="fullName" placeholder="আপনার নাম" required minLength={2} />
                    <input name="phone" placeholder="মোবাইল নম্বর" required />
                    <input name="addressLine1" placeholder="সম্পূর্ণ ঠিকানা" required minLength={5} />
                    <div><input name="area" placeholder="এলাকা" required /><input name="city" placeholder="শহর" required /></div>
                    <input name="district" placeholder="জেলা" required />
                    <button disabled={busy}>{busy ? "অপেক্ষা করুন…" : "তথ্য দিন ও পেমেন্ট করুন"}</button>
                    <button type="button" className="kb-cancel" onClick={() => setSelected(null)}>বাতিল</button>
                </form>}
            </div>
            <form className="kb-input" onSubmit={(event) => { event.preventDefault(); void send(); }}><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="পণ্য বা দামের সীমা লিখুন…" aria-label="Message KinzoBot" /><button disabled={busy || !query.trim()} aria-label="Send"><Send size={17} /></button></form>
        </section>}
        <button className="kb-launch" aria-label={open ? "Close KinzoBot" : "Open KinzoBot"} title="KinzoBot" onPointerDown={(event) => { drag.current = { x: event.clientX, y: event.clientY, top: top ?? window.innerHeight - launcherBottom(window.innerWidth) - 50, moved: false }; }} onClick={() => { if (suppressClick.current) { suppressClick.current = false; return; } if (open) setOpen(false); else openChat(); }}>
            {open ? <X size={22} /> : <Image src="/images/bot.png" alt="" width={38} height={38} className="h-[38px] w-[38px] rounded-full object-contain" />}
        </button>
        <style jsx>{`
            .kb-root{position:fixed;bottom:24px;z-index:60;display:flex;flex-direction:column;align-items:${side === "left" ? "flex-start" : "flex-end"};gap:8px;font-family:var(--font-poppins),sans-serif;color:#0F172A;color-scheme:light}
            @media(max-width:767px){.kb-root{bottom:96px}}
            .kb-panel{position:fixed;top:max(12px,env(safe-area-inset-top));left:12px;width:min(370px,calc(100vw - 24px - env(safe-area-inset-left) - env(safe-area-inset-right)));max-width:calc(100vw - 24px - env(safe-area-inset-left) - env(safe-area-inset-right));height:min(440px,72dvh);max-height:calc(72dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom));box-sizing:border-box;display:flex;flex-direction:column;overflow:hidden;border:1px solid #E2E8F0;border-radius:16px;background:#FFFFFF;box-shadow:0 12px 36px #0002;animation:kb-open .18s ease-out;color:#0F172A;color-scheme:light}
            @media(max-width:1023px){.kb-panel{height:min(440px,75dvh);max-height:calc(75dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom))}}
            @media(max-width:639px){.kb-panel{width:calc(100vw - 24px - env(safe-area-inset-left) - env(safe-area-inset-right));max-width:calc(100vw - 24px - env(safe-area-inset-left) - env(safe-area-inset-right));border-radius:15px}}
            @keyframes kb-open{from{opacity:0;transform:translateY(8px) scale(.98)}to{opacity:1;transform:translateY(0) scale(1)}}
            .kb-head{display:flex;justify-content:space-between;align-items:center;padding:9px 12px;background:#1E1B4B;color:#FFFFFF}.kb-brand{display:flex;align-items:center;gap:8px}.kb-brand span{display:grid;width:32px;height:32px;place-items:center;overflow:hidden;border:1px solid #FFFFFF55;border-radius:50%;background:#FFFFFF}.kb-brand img{height:27px;width:27px;object-fit:contain}.kb-head button,.kb-input button{border:0;background:transparent;color:inherit;display:grid;place-items:center}.kb-head button{width:32px;height:32px;border-radius:8px;cursor:pointer}.kb-head button:hover{background:#FFFFFF20}
            .kb-messages{flex:1;min-height:0;overflow:auto;padding:10px;display:flex;flex-direction:column;gap:8px;background:#F8FAFC}.kb-prompts{display:flex;flex-wrap:wrap;gap:5px}.kb-prompts button{border:1px solid #C7D2FE;border-radius:999px;background:#FFFFFF;color:#3730A3;padding:5px 8px;font-family:inherit;font-size:10px;font-weight:600;cursor:pointer}.kb-prompts button:last-child{border-color:#FDBA74;color:#C2410C}.kb-prompts button:hover{background:#EEF2FF}.kb-message{max-width:96%;min-width:0;padding:8px;border-radius:12px;background:#FFFFFF;color:#0F172A;font-size:12px;border:1px solid #E2E8F0}.kb-message.bot{display:flex;align-items:flex-start;gap:7px}.kb-message.user{align-self:flex-end;background:#4F46E5;color:#FFFFFF;border-color:#4F46E5}.kb-message-content{min-width:0;flex:1;overflow-wrap:anywhere}.kb-avatar{flex:0 0 26px;height:26px;width:26px;border:1px solid #E0E7FF;border-radius:50%;background:#FFFFFF;object-fit:contain}.kb-message p{margin:0 0 4px;line-height:1.5}.kb-category-list{display:block;color:#475569;line-height:1.5}
            .kb-product,.kb-coupon{display:flex;flex-direction:column;gap:5px;padding:9px;border-radius:11px;background:#FFFFFF;border:1px solid #E2E8F0;margin-top:7px}.kb-product img{width:100%;height:110px;object-fit:cover;border-radius:8px}.kb-product span{font-weight:700}.kb-product del{font-weight:400;color:#475569;margin-left:5px}.kb-product small,.kb-coupon small{color:#475569}.kb-copy{align-self:flex-start;border:0;border-radius:7px;padding:6px 10px;background:#4F46E5;color:#FFFFFF;font-family:inherit;font-size:12px;font-weight:600;cursor:pointer}
            .kb-product button,.kb-checkout>button{border:0;border-radius:8px;padding:9px;background:#4F46E5;color:white;font-weight:600;cursor:pointer}.kb-product button:disabled{opacity:.5}
            .kb-input{padding:8px;display:flex;gap:6px;border-top:1px solid #E2E8F0;background:#FFFFFF}.kb-input input,.kb-checkout input{min-width:0;flex:1;border:1px solid #CBD5E1;border-radius:9px;padding:8px;background:#FFFFFF;color:#0F172A;font:inherit;font-size:12px}.kb-input button{color:#4F46E5;padding:0 5px}
            .kb-checkout{display:flex;flex-direction:column;gap:8px;padding:10px;border:1px solid #E2E8F0;border-radius:12px;background:#FFFFFF}.kb-checkout div{display:flex;gap:6px}.kb-checkout .kb-cancel{background:#F1F5F9;color:#0F172A}
            .kb-launch{width:50px;height:50px;display:grid;place-items:center;border:0;border-radius:50%;padding:0;background:#1E1B4B;color:white;box-shadow:0 8px 25px #0003;cursor:grab;touch-action:none;transition:transform .18s ease}.kb-launch:hover{transform:scale(1.06)}
            @media(prefers-reduced-motion:reduce){.kb-panel{animation:none}.kb-launch{transition:none;transform:none}}
        `}</style>
    </div>;
}
