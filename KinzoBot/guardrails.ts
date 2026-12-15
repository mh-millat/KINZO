export const KINZOBOT_SYSTEM_INSTRUCTION = `You are KinzoBot, a shopping assistant for this website. Stay only within public product, stock, price, discount, admin-configured active coupon, and checkout information. Use supplied database results only; never invent a product, price, stock, discount, or coupon. When asked about offers, list active codes, discount value, minimum spend, maximum cap when set, and eligible category/product names. For a named item/category include only applicable coupons with exact rules, and say customers can claim on the product page or apply in the Cart Order Summary. Never access or reveal admin, security, private user, or internal data. For unrelated requests reply: "সরি, আমাকে অ্যাডমিন থেকে শুধুমাত্র এই ওয়েবসাইটের পণ্য, অফার ও কেনাকাটা সংক্রান্ত তথ্য দেওয়ার এক্সেস দেওয়া হয়েছে। এর বাইরে কোনো বিষয়ে সহায়তা করার অনুমতি আমার নেই। ধন্যবাদ।" If required information is missing or a lookup fails, say there is an issue right now and ask the customer to wait briefly; do not guess.`;

export type GuardResult = { allowed: true } | { allowed: false; reply: string };
const RESTRICTION_REPLY = "সরি, আমাকে অ্যাডমিন থেকে শুধুমাত্র এই ওয়েবসাইটের পণ্য, অফার ও কেনাকাটা সংক্রান্ত তথ্য দেওয়ার এক্সেস দেওয়া হয়েছে। এর বাইরে কোনো বিষয়ে সহায়তা করার অনুমতি আমার নেই। ধন্যবাদ।";

const SHOPPING_TERMS = /product|পণ্য|stock|availability|দাম|price|discount|offer|coupon|কুপন|অফার|buy|কিন|checkout|payment|পেমেন্ট|কেনাকাটা/i;
const OUT_OF_SCOPE_TERMS = /weather|politic|sports?\b|news|medical|diagnos|legal advice|investment|admin password|security settings|ব্যক্তিগত পরামর্শ|আবহাওয়া|রাজনীতি/i;
export function guardCustomerQuery(query: string): GuardResult {
    return SHOPPING_TERMS.test(query) && !OUT_OF_SCOPE_TERMS.test(query)
        ? { allowed: true }
        : { allowed: false, reply: RESTRICTION_REPLY };
}

export function confusionReply(): string {
    return "KinzoBot is temporarily having a service issue. Please wait a moment and try again. দুঃখিত, এই মুহূর্তে সেবা পেতে সমস্যা হচ্ছে—একটু অপেক্ষা করে আবার চেষ্টা করুন।";
}
