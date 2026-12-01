
import "server-only";

import { env } from "@/lib/config/env";

const BASE_URL = env.SSLCOMMERZ_IS_LIVE
    ? "https://securepay.sslcommerz.com"
    : "https://sandbox.sslcommerz.com";

export function getSslCommerzConfig() {
    const storeId = env.SSLCOMMERZ_STORE_ID;
    const storePassword = env.SSLCOMMERZ_STORE_PASSWORD;

    if (!storeId || !storePassword) {
        throw new Error("SSLCOMMERZ credentials are not configured");
    }

    return {
        storeId,
        storePassword,
        isLive: env.SSLCOMMERZ_IS_LIVE,
        sessionApiUrl: `${BASE_URL}/gwprocess/v4/api.php`,
        validationApiUrl: `${BASE_URL}/validator/api/validationserverAPI.php`,
        transactionQueryApiUrl: `${BASE_URL}/validator/api/merchantTransIDvalidationAPI.php`,
    };
}
