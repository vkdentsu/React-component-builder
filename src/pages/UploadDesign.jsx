import { useState } from "react";
import UploadBox from "../components/UploadBox";
import BrandLogo from "../components/BrandLogo";
import AiStatusBanner, { AiStatusBadge } from "../components/AiStatusBanner";
import { useAiConfig } from "../context/AiConfigContext";
import { useLocation, useNavigate } from "react-router-dom";

function UploadDesign() {
    const location = useLocation();
    const navigate = useNavigate();
    const { getFeatureStatus } = useAiConfig();
    const designStatus = getFeatureStatus("designToCode");
    const isAiAvailable = designStatus.status === "enabled" || designStatus.status === "loading";

    const [desktopFile, setDesktopFile] = useState(location.state?.desktopFile || null);
    const [mobileFile, setMobileFile] = useState(location.state?.mobileFile || null);
    const [pageName, setPageName] = useState(location.state?.pageName || "");
    const [isStarting, setIsStarting] = useState(false);

const handleContinue = () => {

    if (!pageName.trim()) {
        alert("Please enter page name.");
        return;
    }

    if (!desktopFile) {
        alert("Please upload the desktop design.");
        return;
    }

    if (isStarting) {
        return;
    }

    setIsStarting(true);

    navigate("/processing", {
        state: {
            pageName: pageName.trim(),
            desktopFile,
            mobileFile,
        },
    });
};

    const buttonStyle = {
        width: "280px",
        fontSize: "22px",
        fontWeight: "600",
        borderRadius: "12px",
        border: "none",
        cursor: "pointer",
        color: "white",
    };

    return (
        <div
            style={{
                maxWidth: "1200px",
                minHeight: "100vh",
                margin: "0 auto",
                display: "flex",
                flexDirection: "column",
            }}
        >
            <div
                style={{
                    padding: "60px 40px",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                }}
            >
                <div
                    style={{
                        width: "100%",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "16px",
                        marginBottom: "36px",
                    }}
                >
                    <BrandLogo />
                    <AiStatusBadge status={designStatus.status} />
                </div>
                {!isAiAvailable && (
                    <div style={{ width: "100%", maxWidth: "760px", marginBottom: "28px" }}>
                        <AiStatusBanner
                            status={designStatus.status}
                            message={designStatus.reason}
                            alternativeLabel="Open Manual Builder"
                            onAlternativeClick={() => navigate("/custom-builder")}
                        />
                    </div>
                )}
                <div
                    style={{
                        maxWidth: "450px",
                        width: "100%",
                        marginBottom: "36px",
                    }}
                >
                    <p
                        style={{
                            marginBottom: "4px",
                            marginLeft: "2px",
                        }}
                    >
                        Page Name *
                    </p>
                    <input
                        type="text"
                            placeholder="Component name (e.g., homePage, header)"
                            value={pageName}
                            onChange={(e) => setPageName(e.target.value)}
                            style={{
                            width: "100%",
                            padding: "12px",
                            border: "1px solid #080808",
                            borderRadius: "10px",
                            outline: "none",
                        }}
                    />
                </div>
                <div
                    style={{
                        display: "flex",
                        justifyContent: "center",
                        gap: "50px",
                        flexWrap: "wrap",
                    }}
                >
                    <UploadBox
                        title="Desktop Design *"
                        file={desktopFile}
                        setFile={setDesktopFile}
                    />
                    <UploadBox
                        title="Mobile Design"
                        file={mobileFile}
                        setFile={setMobileFile}
                    />
                </div>
                <div
                    style={{
                        textAlign: "center",
                        marginTop: "40px",
                    }}
                >
                    <button
                        disabled={!desktopFile || !pageName.trim() || !isAiAvailable}
                        onClick={handleContinue}
                        style={{
                            ...buttonStyle,
                            height: "58px",
                            background:
                                desktopFile && pageName.trim() && isAiAvailable
                                ? "#2563eb"
                                : "#9ca3af",
                            cursor:
                                desktopFile && pageName.trim() && isAiAvailable
                                ? "pointer"
                                : "not-allowed",
                        }}
                    >
                        {isAiAvailable ? "Continue" : "AI Unavailable"}
                    </button>
                    <div style={{ marginTop: "16px" }}>
                        <button
                            type="button"
                            onClick={() => navigate("/custom-builder")}
                            style={{
                                background: "transparent",
                                border: "none",
                                color: "#2563eb",
                                fontSize: "14px",
                                fontWeight: "500",
                                textDecoration: "underline",
                                cursor: "pointer",
                            }}
                        >
                            Prefer to build manually? Open Component Builder
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default UploadDesign;
