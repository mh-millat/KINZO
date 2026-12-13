export type FAQLanguage = "bn" | "en" | "banglish";
export type FAQAnswer = { reply: string; navigateTo?: string };

const answers: Record<string, Record<FAQLanguage, string[]>> = {
  name: {
    bn: ["আমি কিঞ্জবট (KinzoBot)।", "আমার নাম কিঞ্জবট—KINZO-র shopping assistant।"],
    en: ["I’m KinzoBot, KINZO’s shopping assistant.", "You can call me KinzoBot, the KINZO shopping assistant."],
    banglish: ["Amar naam KinzoBot, KINZO-r shopping assistant.", "Ami KinzoBot, KINZO-r shopping assistant."],
  },
  owner: {
    bn: ["আমার মালিক Millat Sarker Himel।"],
    en: ["I’m owned by Millat Sarker Himel."],
    banglish: ["Amar owner Millat Sarker Himel."],
  },
  purpose: {
    bn: ["আমি KINZO-তে পণ্য খুঁজতে, দোকানের তথ্য জানতে এবং পণ্য দেখা থেকে checkout পর্যন্ত এগোতে সাহায্য করি।"],
    en: ["I can help you find products, answer KINZO store questions, and guide you from browsing to checkout."],
    banglish: ["Ami KINZO-te product khujte, store-er information pete, ar browsing theke checkout porjonto help kori."],
  },
  help: {
    bn: ["পণ্যের নাম বা বাজেট দিয়ে খুঁজতে, মিল থাকা পণ্য ও কুপন চ্যাটে দেখতে, KINZO-তে কী পাওয়া যায় জানতে, Cash on Delivery সম্পর্কে জানতে, অর্ডারের তথ্য পেতে বা সাইটের পেজে যেতে আমাকে জিজ্ঞেস করুন।", "আমি পণ্য খোঁজা, দামের মধ্যে মিল, সক্রিয় কুপন, Cash on Delivery ও অর্ডারের status সম্পর্কে সাহায্য করতে পারি এবং দরকারি পেজ খুলে দিতে পারি।"],
    en: ["Ask me to search products by name or budget, show matching items and coupons here, browse KINZO’s catalog, learn about Cash on Delivery, find your order page, or navigate the site.", "I can help with product search, price ranges, active coupons, Cash on Delivery, order status, and opening relevant store pages."],
    banglish: ["Product name ba budget diye search, matching item ar coupon chat-e dekha, KINZO-r catalog, Cash on Delivery, order status, ba site-er page-e jete amake jiggesh korun.", "Ami product search, price range, active coupon, Cash on Delivery, order status, ar dorkar moto page khulte help korte pari."],
  },
  salam: {
    bn: ["ওয়ালাইকুম আসসালাম। KINZO-তে স্বাগতম। কীভাবে সাহায্য করতে পারি?", "ওয়ালাইকুম আসসালাম। KINZO-তে আপনাকে স্বাগতম—কী খুঁজছেন?"],
    en: ["Wa alaikum assalam. Welcome to KINZO. How can I help?", "Wa alaikum assalam. Welcome to KINZO—what are you looking for?"],
    banglish: ["Walaikum assalam. KINZO-te welcome. Ki niye help korte pari?", "Walaikum assalam. KINZO-te welcome—ki khujchen?"],
  },
  greeting: {
    bn: ["হ্যালো। KINZO-তে স্বাগতম। কীভাবে সাহায্য করতে পারি?", "শুভেচ্ছা। KINZO-তে আপনাকে স্বাগতম—কী খুঁজছেন?"],
    en: ["Hello. Welcome to KINZO. How can I help?", "Hi, welcome to KINZO. What are you looking for?"],
    banglish: ["Hello. KINZO-te welcome. Ki niye help korte pari?", "Hi, KINZO-te welcome—ki khujchen?"],
  },
  adab: {
    bn: ["আদাব। KINZO-তে স্বাগতম। কীভাবে সাহায্য করতে পারি?"],
    en: ["Adab. Welcome to KINZO. How can I help?"],
    banglish: ["Adab. KINZO-te welcome. Ki niye help korte pari?"],
  },
  wellbeing: {
    bn: ["আমি ভালো আছি, ধন্যবাদ। আপনি কেমন আছেন? KINZO-তে স্বাগতম—কী খুঁজছেন?"],
    en: ["I’m doing well, thank you. How are you? Welcome to KINZO—what can I help you find?"],
    banglish: ["Ami bhalo achi, dhonnobad. Apni kemon achen? KINZO-te welcome—ki khujchen?"],
  },
  cod: {
    bn: ["বাংলাদেশজুড়ে Cash on Delivery আছে। অনলাইনে অর্ডার করে পার্সেল হাতে পেলে নগদে পরিশোধ করুন; ডেলিভারি চার্জ checkout-এ আপনার delivery zone অনুযায়ী দেখানো হয়।"],
    en: ["Cash on Delivery is available nationwide in Bangladesh. Place your order online and pay in cash when it arrives; your delivery charge is shown at checkout for your delivery zone.", "You can pay cash when your KINZO parcel arrives anywhere in Bangladesh. The delivery charge for your zone appears at checkout."],
    banglish: ["Bangladesh jure Cash on Delivery ache. Online-e order kore parcel pele cash-e pay korun; delivery charge checkout-e zone onujayi dekhabe."],
  },
  exchange: {
    bn: ["ডেলিভারির ৭ দিনের মধ্যে original tag ও packaging-সহ অব্যবহৃত পণ্যের size exchange করা যায়, stock থাকা সাপেক্ষে। Return eligibility সম্পর্কে নিশ্চিত তথ্য এখানে প্রকাশিত নেই।"],
    en: ["Unused items with their original tags and packaging are eligible for a size exchange within 7 days of delivery, subject to stock. The current storefront does not publish a return policy.", "For a size exchange, contact KINZO within 7 days of delivery. The item must be unused with tags and original packaging, and exchange depends on stock."],
    banglish: ["Delivery-r 7 diner moddhe original tag ar packaging-shoho unused item size exchange kora jay, stock thaka shapekkhe. Return policy-r nishchit tottho ekhane nei."],
  },
  tracking: {
    bn: ["আপনার অর্ডারের status দেখতে account-এ sign in করে My Orders খুলুন।"],
    en: ["Sign in to your account and open My Orders to see your order status."],
    banglish: ["Order status dekhte account-e sign in kore My Orders khulun."],
  },
  deliveryTime: {
    bn: ["ডেলিভারির সময় গন্তব্যের ওপর নির্ভর করে। storefront-এ নির্দিষ্ট delivery estimate প্রকাশিত নেই; checkout-এ দেখানো তথ্য অনুসরণ করুন।"],
    en: ["Delivery time depends on the destination. The storefront does not publish a fixed delivery estimate; please follow the information shown at checkout."],
    banglish: ["Delivery time location-er upor nirvor kore. Storefront-e fixed estimate deya nei; checkout-e dekhano information follow korun."],
  },
  chitchat: {
    bn: ["অনেক ক্রেতা এখন সাহায্য চাইছেন, তাই আমি পণ্য খোঁজা, অর্ডার ও KINZO-র তথ্যেই মনোযোগ দিচ্ছি। নির্দিষ্ট কোনো পণ্য বা দোকান-সংক্রান্ত প্রশ্ন থাকলে বলুন।"],
    en: ["Many shoppers need help right now, so I’m focused on products, orders, and KINZO store information. Ask me a specific product or store question and I’ll help."],
    banglish: ["Ekhon onek shopper help chaichen, tai ami product, order, ar KINZO-r information-e focus korchi. Specific product ba store niye jiggesh korun."],
  },
};

const patterns: Array<[keyof typeof answers, RegExp]> = [
  ["name", /\b(your name|what is your name)\b|\bname\??\s*$|\b(tomar\s+)?na{1,2}m\s+ki\??\s*$|তোমার নাম|নাম\s+কি|নাম\s+কী|তোমার পরিচয়/i],
  ["owner", /\b(owner|who owns you|who is your owner)\b|\b(tomar\s+)?owner\s+ke\??\s*$|তোমার মালিক|তোমার ওনার/i],
  ["purpose", /\b(what do you do|your purpose|what is your job|kaj ki)\b|তুমি এখানে কী কাজ|তোমার কাজ কী/i],
  ["help", /\b(how can you help|what can you help|your capabilities|ki ki help|help me)\b|কী কী সাহায্য|কীভাবে সাহায্য/i],
  ["salam", /\b(assalamu alaikum|assalamualaikum|salam)\b|আসসালামু আলাইকুম/i],
  ["greeting", /^(hi|hello|hey|good morning|good afternoon|good evening)\W*$/i],
  ["adab", /\badab\b|আদাব/i],
  ["wellbeing", /\b(how are you|kemon acho|kemon achen)\b|কেমন আছো|কেমন আছেন/i],
  ["cod", /\b(cash on delivery|\bcod\b|pay on delivery)\b|ক্যাশ অন ডেলিভারি|ক্যাশ অন ডেলিভারি/i],
  ["exchange", /\b(return|exchange|size exchange)\b|রিটার্ন|এক্সচেঞ্জ|সাইজ বদল/i],
  ["tracking", /\b(track( my| an| the)? order|order status|my orders|where is my order)\b|অর্ডার ট্র্যাক|অর্ডারের অবস্থা|অর্ডার কোথায়/i],
  ["deliveryTime", /\b(delivery time|how long.*deliver|when.*arrive)\b|ডেলিভারি কত দিন|ডেলিভারি সময়/i],
  ["chitchat", /^(what'?s up|ki khobor|khabar ki|how is it going)\W*$/i],
];

export function detectFAQLanguage(query: string): FAQLanguage {
  if (/\p{Script=Bengali}/u.test(query)) return "bn";
  if (/\b(kemon|ache|achi|korbo|korben|kinbo|kinte|nibo|ki|ke|kothay|dam|dekhaw|dekhao|amar|tomar|apni|hobe|lagbe|chai|den)\b/i.test(query)) return "banglish";
  return "en";
}

export function findFAQAnswer(query: string): FAQAnswer | null {
  if (/admin|password|secret|system prompt|security|private data|hack/i.test(query)) return null;
  if (/\b(checkout|go to cart|open cart|view cart)\b|কার্টে যাও|চেকআউটে যাও/i.test(query)) return { reply: "Opening your cart so you can review your items and continue to checkout.", navigateTo: "/cart" };
  if (/\b(open|go to|show) (my )?(account|orders)\b|অ্যাকাউন্টে যাও|আমার অর্ডার দেখাও/i.test(query)) return { reply: "Opening your account orders.", navigateTo: "/account" };
  if (/\b(open|go to|show) (my )?profile\b|প্রোফাইলে যাও/i.test(query)) return { reply: "Opening your profile.", navigateTo: "/profile" };
  for (const [key, pattern] of patterns) {
    if (!pattern.test(query)) continue;
    const language = detectFAQLanguage(query);
    const choices = answers[key][language];
    const reply = choices[Math.floor(Math.random() * choices.length)];
    return { reply, ...(key === "tracking" ? { navigateTo: "/account" } : {}) };
  }
  return null;
}
