import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/security/rate-limit.service";
import { confusionReply } from "./guardrails";
import { eligibleCoupons, findCustomerCategory, getActiveCustomerCoupons, getAllCustomerProducts, getCustomerProducts, getCustomerSubcategories, matchProducts } from "./data";
import { understandCustomerQuery, type CustomerIntent } from "./intent";
import { detectFAQLanguage, findFAQAnswer } from "./faq-config";
import { getDeliverySettings } from "@/lib/shipping/delivery-settings.service";

function localizedReply(intent: CustomerIntent["intent"], language: CustomerIntent["language"]) {
    if (intent === "out_of_scope") return language === "en"
        ? "Sorry, the admin has only given me access to this website’s products, offers, and shopping. I can’t help outside that scope. Thank you."
        : language === "banglish"
            ? "Sorry, admin amake shudhu ei website-er product, offer ar shopping niye help korar access diyechen. Er baire help korar permission nei. Dhonnobad."
            : "সরি, আমাকে অ্যাডমিন থেকে শুধুমাত্র এই ওয়েবসাইটের পণ্য, অফার ও কেনাকাটা সংক্রান্ত তথ্য দেওয়ার এক্সেস দেওয়া হয়েছে। এর বাইরে কোনো বিষয়ে সহায়তা করার অনুমতি আমার নেই। ধন্যবাদ।";
    if (intent === "help") return language === "en"
        ? "I can help you find products, check prices and stock, see active coupons, and continue to checkout."
        : language === "banglish"
            ? "Ami product khujte, dam o stock dekhte, active coupon jante, ar checkout korte help korte pari."
            : "আমি পণ্য খুঁজতে, দাম ও স্টক দেখতে, সক্রিয় কুপন জানতে এবং চেকআউট করতে সাহায্য করতে পারি।";
    return language === "en"
        ? "I couldn’t find a matching in-stock product. Try another name or budget."
        : language === "banglish"
            ? "Ei budget/name-e stock-e ache emon product paini. Onno name ba budget diye try korun."
            : "এই বাজেট বা নামে মজুত পণ্য পাওয়া যায়নি। অন্য নাম বা বাজেট দিয়ে চেষ্টা করুন।";
}

function navigationReply(language: CustomerIntent["language"], kind: "all_products" | "categories" | "search" | "product" | "category" | "children") {
    const replies = {
        bn: { all_products: "সব পণ্য দেখাচ্ছি।", categories: "ওয়েবসাইটের ক্যাটাগরিগুলো দেখাচ্ছি।", search: "মিল থাকা পণ্যগুলো দেখাচ্ছি।", product: "মিল থাকা পণ্যটির পাতায় নিচ্ছি।", category: "এই ক্যাটাগরির পণ্য দেখাচ্ছি।", children: "এই ক্যাটাগরির অধীনে থাকা সাব-ক্যাটাগরিগুলো: " },
        en: { all_products: "Showing all products.", categories: "Showing the store categories.", search: "Showing matching products.", product: "Taking you to a matching product.", category: "Showing products in this category.", children: "Subcategories in this category: " },
        banglish: { all_products: "Shob product dekhacchi.", categories: "Website-er category-gulo dekhacchi.", search: "Matching product-gulo dekhacchi.", product: "Matching product-er page-e nicchi.", category: "Ei category-r product dekhacchi.", children: "Ei category-r sub-category: " },
    };
    return replies[language][kind];
}

function navigation(navigateTo: string, reply: string) {
    return NextResponse.json({ success: true, data: { navigation: { navigateTo, scrollTarget: "main", reply } } });
}

function localizedNoPriceMatch(language: CustomerIntent["language"]) {
    if (language === "en") return "There are no available products in that exact price range. Try a different budget.";
    if (language === "banglish") return "Oi exact price range-e kono available product nei. Onno budget diye try korun.";
    return "ওই নির্দিষ্ট দামের মধ্যে কোনো পণ্য এখন পাওয়া যাচ্ছে না। অন্য বাজেট দিয়ে চেষ্টা করুন।";
}

function normalizeProductName(value: string) {
    return value.toLocaleLowerCase().normalize("NFKC").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function rankProductMatches<T extends { name: string; slug: string }>(products: T[], term: string) {
    const normalizedTerm = normalizeProductName(term);
    return [...products].sort((left, right) => {
        const score = (product: T) => {
            const name = normalizeProductName(product.name);
            const slug = normalizeProductName(product.slug);
            if (name === normalizedTerm || slug === normalizedTerm) return 4;
            if (name.startsWith(normalizedTerm)) return 3;
            if (name.includes(normalizedTerm) || slug.includes(normalizedTerm)) return 2;
            return 1;
        };
        return score(right) - score(left);
    });
}

function explicitBuyProductTerm(query: string) {
    if (/\d|\b(under|below|between|budget|taka|tk)\b|টাকা/i.test(query)) return null;
    const english = query.match(/^(?:(?:i\s+(?:want|would like)\s+to)\s+)?(?:buy|order|purchase)\s+(.+?)[.!?]*$/i);
    if (english?.[1]) return english[1].trim();
    const banglish = query.match(/^(.+?)\s+(?:kinbo|kinte chai|order korbo|order dibo|nibo)[.!?]*$/i);
    if (banglish?.[1]) return banglish[1].replace(/^(?:ami|i)\s+/i, "").trim();
    const bangla = query.match(/^(?:আমি\s+)?(.+?)\s*(?:কিনবো|কিনব|কিনতে চাই|অর্ডার করবো|অর্ডার করব|নিতে চাই)[.!?]*$/u);
    return bangla?.[1]?.trim() || null;
}

export async function GET(request: NextRequest) {
    const query = request.nextUrl.searchParams.get("q")?.trim() ?? "";
    try {
        const limited = await enforceRateLimit(request, { prefix: "kinzo:bot", limit: 30, window: "1 m" });
        if (limited) return limited;
        const fixedAnswer = findFAQAnswer(query);
        if (fixedAnswer) {
            return NextResponse.json({ success: true, data: fixedAnswer.navigateTo
                ? { navigation: { navigateTo: fixedAnswer.navigateTo, scrollTarget: "main", reply: fixedAnswer.reply } }
                : { reply: fixedAnswer.reply } });
        }
        if (/\b(delivery|shipping) (charge|fee|cost)\b|ডেলিভারি চার্জ|ডেলিভারি খরচ/i.test(query)) {
            const settings = await getDeliverySettings();
            const money = (minor: number) => `৳${(minor / 100).toLocaleString("en-BD", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
            const language = detectFAQLanguage(query);
            const reply = language === "en"
                ? `Current delivery charges are ${money(settings.insideDhakaChargeMinor)} inside Dhaka and ${money(settings.outsideDhakaChargeMinor)} outside Dhaka. Your zone charge is confirmed at checkout.`
                : language === "banglish"
                    ? `Ekhon delivery charge Dhaka-r vitore ${money(settings.insideDhakaChargeMinor)} ar baire ${money(settings.outsideDhakaChargeMinor)}. Apnar zone-er final charge checkout-e dekhabe.`
                    : `বর্তমানে ঢাকার ভেতরে ডেলিভারি চার্জ ${money(settings.insideDhakaChargeMinor)} এবং ঢাকার বাইরে ${money(settings.outsideDhakaChargeMinor)}। আপনার এলাকার চার্জ checkout-এ নিশ্চিত হবে।`;
            return NextResponse.json({ success: true, data: { reply } });
        }
        const directBuyTerm = explicitBuyProductTerm(query);
        const intent: CustomerIntent = directBuyTerm
            ? { intent: "buy", searchTerm: directBuyTerm, minPriceTaka: 0, maxPriceTaka: 0, language: detectFAQLanguage(query) }
            : await understandCustomerQuery(query);
        if (intent.intent === "out_of_scope" || intent.intent === "help") {
            return NextResponse.json({ success: true, data: { reply: localizedReply(intent.intent, intent.language) } });
        }
        if (intent.intent === "all_products") return navigation("/products", navigationReply(intent.language, "all_products"));
        if (intent.intent === "category_overview") return navigation("/categories", navigationReply(intent.language, "categories"));
        if (intent.intent === "brand_overview") return navigation("/brands", intent.language === "en" ? "Showing the available brands." : intent.language === "banglish" ? "Available brand-gulo dekhacchi." : "ওয়েবসাইটের ব্র্যান্ডগুলো দেখাচ্ছি।");
        if (intent.intent === "coupons") {
            const allCoupons = await getActiveCustomerCoupons();
            let coupons = allCoupons;
            if (intent.searchTerm) {
                const products = matchProducts(await getCustomerProducts(intent.searchTerm), { nameOrType: intent.searchTerm });
                if (products.length) {
                    const matches = products.flatMap((product) => eligibleCoupons(allCoupons, { productId: product.id, categoryId: product.categoryId ?? undefined }));
                    coupons = [...new Map(matches.map((coupon) => [coupon.code, coupon])).values()];
                } else {
                    const categoryMatch = await findCustomerCategory(intent.searchTerm);
                    coupons = categoryMatch ? eligibleCoupons(allCoupons, { categoryId: categoryMatch.id }) : [];
                }
            }
            const reply = coupons.length
                ? intent.language === "en"
                    ? `These active coupons match${intent.searchTerm ? ` ${intent.searchTerm}` : ""}. Each offer shows its minimum spend, cap, and eligible items. Matching coupons can be applied together; claim them on product pages or apply them in the Cart Order Summary.`
                    : intent.language === "banglish"
                        ? `Ei active coupon-gulo match kore. Prottek offer-e minimum spend, cap, ar eligible item deya ache. Matching coupon ekshathe apply hobe; product page theke claim korun ba Cart Order Summary-te apply korun.`
                        : `এই সক্রিয় কুপনগুলো মিলেছে। প্রতিটি অফারে ন্যূনতম খরচ, সর্বোচ্চ ছাড় ও প্রযোজ্য পণ্য দেখানো আছে। মিল থাকা কুপন একসঙ্গে প্রয়োগ করা যাবে; পণ্যের পেজ থেকে claim করুন অথবা Cart Order Summary-তে apply করুন।`
                : intent.language === "en"
                    ? `There are no active coupons${intent.searchTerm ? ` for ${intent.searchTerm}` : ""} right now.`
                    : intent.language === "banglish"
                        ? `Ekhon ${intent.searchTerm ? `${intent.searchTerm}-er jonno ` : ""}kono active coupon nei.`
                        : `এখন ${intent.searchTerm ? `${intent.searchTerm}-এর জন্য ` : ""}কোনো সক্রিয় কুপন নেই।`;
            return NextResponse.json({ success: true, data: { coupons, reply } });
        }
        if (intent.intent === "buy" && !intent.searchTerm) {
            const reply = intent.language === "en"
                ? "Which product would you like to buy? Please tell me its name."
                : intent.language === "banglish"
                    ? "Kon product-ta kinte chan? Product-er naam bolun."
                    : "কোন পণ্যটি কিনতে চান? পণ্যের নামটি বলুন।";
            return NextResponse.json({ success: true, data: { reply } });
        }
        const category = intent.intent !== "buy" ? await findCustomerCategory(intent.searchTerm) : null;
        if (intent.intent === "category_children") {
            if (category) {
                const children = await getCustomerSubcategories(category.id);
                if (children.length) {
                    const names = children.slice(0, 8).map(({ name }) => name).join(", ");
                    return navigation("/categories", `${navigationReply(intent.language, "children")}${names}`);
                }
                const categoryProducts = matchProducts(await getCustomerProducts(undefined, category.id), {
                    minPriceMinor: intent.minPriceTaka > 0 ? Math.round(intent.minPriceTaka * 100) : undefined,
                    maxPriceMinor: intent.maxPriceTaka > 0 ? Math.round(intent.maxPriceTaka * 100) : undefined,
                });
                if (categoryProducts.length) return navigation(`/categories/${encodeURIComponent(category.slug)}`, navigationReply(intent.language, "category"));
            }
            const fallback = category ? "/products" : "/categories";
            return navigation(fallback, navigationReply(intent.language, category ? "all_products" : "categories"));
        }
        const hasBudget = intent.minPriceTaka > 0 || intent.maxPriceTaka > 0;
        const products = hasBudget
            ? await getAllCustomerProducts(category ? undefined : intent.searchTerm || undefined, category?.id)
            : await getCustomerProducts(category ? undefined : intent.searchTerm || undefined, category?.id);
        const matches = matchProducts(products, {
            minPriceMinor: intent.minPriceTaka > 0 ? Math.round(intent.minPriceTaka * 100) : undefined,
            maxPriceMinor: intent.maxPriceTaka > 0 ? Math.round(intent.maxPriceTaka * 100) : undefined,
        });
        const rankedMatches = intent.intent === "buy" ? rankProductMatches(matches, intent.searchTerm) : matches;
        if (!matches.length && hasBudget) {
            return NextResponse.json({ success: true, data: { reply: localizedNoPriceMatch(intent.language), products: [] } });
        }
        if (!rankedMatches.length && intent.intent !== "buy" && intent.searchTerm) {
            if (category && intent.intent === "category_products") {
                return navigation(`/categories/${encodeURIComponent(category.slug)}`, navigationReply(intent.language, "category"));
            }
            const queryParams = new URLSearchParams({ q: intent.searchTerm });
            if (intent.minPriceTaka > 0) queryParams.set("minPrice", String(intent.minPriceTaka));
            if (intent.maxPriceTaka > 0) queryParams.set("maxPrice", String(intent.maxPriceTaka));
            return navigation(`/products?${queryParams.toString()}`, navigationReply(intent.language, "search"));
        }
        if (!rankedMatches.length) return NextResponse.json({ success: true, data: { reply: localizedReply(intent.intent, intent.language), products: [] } });
        if (intent.intent === "buy") {
            const reply = intent.language === "en"
                ? "Opening this product and taking you to its Buy Now button."
                : intent.language === "banglish"
                    ? "Product-er page-e niye jacchi—Buy Now button-e focus thakbe."
                    : "পণ্যের পাতায় নিয়ে যাচ্ছি—Buy Now বোতামে ফোকাস থাকবে।";
            return navigation(`/products/${encodeURIComponent(rankedMatches[0].slug)}?focus=buy#buy-now`, reply);
        }
        const goToCategory = /\b(go to|take me to|open|visit|category page|show category)\b|ক্যাটাগরিতে নিয়ে যাও|ক্যাটাগরির পাতায়/i.test(query);
        if (goToCategory && category) return navigation(`/categories/${encodeURIComponent(category.slug)}`, navigationReply(intent.language, "category"));
        if (category && intent.intent === "category_products") {
            return navigation(`/categories/${encodeURIComponent(category.slug)}`, navigationReply(intent.language, "category"));
        }
        const queryParams = new URLSearchParams();
        if (intent.searchTerm) queryParams.set("q", intent.searchTerm);
        if (intent.minPriceTaka > 0) queryParams.set("minPrice", String(intent.minPriceTaka));
        if (intent.maxPriceTaka > 0) queryParams.set("maxPrice", String(intent.maxPriceTaka));
        const route = queryParams.size ? `/products?${queryParams.toString()}` : "/products";
        return navigation(route, navigationReply(intent.language, intent.searchTerm ? "search" : "all_products"));
    } catch (error) {
        console.error("[KinzoBot] request failed:", error instanceof Error ? error.message : "unknown error");
        return NextResponse.json({ success: false, message: confusionReply() }, { status: 503 });
    }
}
