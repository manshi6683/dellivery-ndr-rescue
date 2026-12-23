
import tmsClient from "./tmsClient.js";

const sleep = (ms) =>
    new Promise((resolve) => setTimeout(resolve, ms));

const MAX_RETRIES = 3;
const MAX_REQUESTS_PER_MINUTE = 25;
const WINDOW_MS = 60 * 1000;

let requestTimestamps = [];
let requestQueue = Promise.resolve();

const waitForRateLimit = async () => {
    while (true) {
        const now = Date.now();

        requestTimestamps = requestTimestamps.filter(
            (timestamp) => now - timestamp < WINDOW_MS
        );

        if (requestTimestamps.length < MAX_REQUESTS_PER_MINUTE) {
            requestTimestamps.push(Date.now());
            return;
        }

        const waitTime =
            WINDOW_MS - (now - requestTimestamps[0]) + 100;

        await sleep(waitTime);
    }
};

const executeTmsRequest = async (
    method,
    url,
    data,
    config,
    apiKey
) => {
    let attempt = 0;

    while (true) {
        await waitForRateLimit();

        try {
            const response = await tmsClient.request({
                method,
                url,
                ...(data !== null ? { data } : {}),
                ...config,
                ...(apiKey
                    ? {
                        headers: {
                            ...config.headers,
                            Authorization: `Bearer ${apiKey}`
                        }
                    }
                    : {})
            });

            return response;

        } catch (error) {
            const status = error.response?.status;

            const shouldRetry =
                !status || status === 429 || status >= 500;

            if (!shouldRetry || attempt >= MAX_RETRIES) {
                throw error;
            }

            const retryAfter =
                Number(error.response?.headers?.["retry-after"]);

            const delay =
                status === 429 && Number.isFinite(retryAfter) && retryAfter > 0
                    ? retryAfter * 1000
                    : 1000 * (2 ** attempt);

            console.log(`TMS retry ${attempt + 1}/${MAX_RETRIES}`);

            await sleep(delay);
            attempt++;
        }
    }
};

const tmsRequest = (
    method,
    url,
    data = null,
    config = {},
    apiKey = null
) => {
    const currentRequest = requestQueue.then(() =>
        executeTmsRequest(method, url, data, config, apiKey)
    );

    requestQueue = currentRequest.catch(() => {});

    return currentRequest;
};

export default tmsRequest;
