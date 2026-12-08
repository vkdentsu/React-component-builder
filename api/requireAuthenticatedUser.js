function getAuthApiUrl() {
    const configuredUrl =
        process.env.AUTH_API_URL ||
        process.env.VITE_BACKEND_URL ||
        process.env.Vite_BACKEND_URL;

    if (!configuredUrl) return null;

    try {
        return new URL(configuredUrl);
    } catch {
        return null;
    }
}

export default async function requireAuthenticatedUser(req, res) {
    const authorization = req.headers?.authorization;
    if (typeof authorization !== "string" || !/^Bearer\s+\S+$/i.test(authorization)) {
        res.status(401).json({ error: "Please sign in to use AI generation." });
        return false;
    }

    const authApiUrl = getAuthApiUrl();
    if (!authApiUrl) {
        console.error("AUTH_API_URL is missing or invalid.");
        res.status(503).json({ error: "Authentication is not configured on the server." });
        return false;
    }

    authApiUrl.pathname = "/api/auth/me";
    authApiUrl.search = "";
    authApiUrl.hash = "";

    try {
        const response = await fetch(authApiUrl, {
            headers: { Authorization: authorization },
        });

        if (response.ok) return true;

        if (response.status === 401 || response.status === 403) {
            res.status(401).json({ error: "Please sign in to use AI generation." });
        } else {
            console.error("Authentication service returned an unexpected status:", response.status);
            res.status(503).json({ error: "Unable to verify your sign-in. Please try again." });
        }
    } catch (error) {
        console.error("Authentication service request failed:", error?.message || "Unknown error");
        res.status(503).json({ error: "Unable to verify your sign-in. Please try again." });
    }

    return false;
}
