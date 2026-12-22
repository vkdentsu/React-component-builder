export function isGeminiQuotaError(error) {
    const status = Number(error?.status ?? error?.statusCode);
    const details = [
        error?.code,
        error?.message,
        error?.error?.code,
        error?.error?.message,
    ].filter(Boolean).join(" ");

    return status === 429 || /resource[_\s-]?exhausted|\bquota\b|rate[\s_-]?limit/i.test(details);
}
