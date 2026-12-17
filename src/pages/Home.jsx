import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { LogOut, Sparkles, User } from "lucide-react";
import "./Home.scss";
import BrandLogo from "../components/BrandLogo";
import HomeAnimation from "../components/DesignAnimation";
import ComponentAnimation from "../components/ComponentAnimation";
import {
  clearAuthSession,
  getAuthUser,
  hasUnexpiredAuthToken,
} from "../utils/auth";
import useAiMode from "../context/useAiMode";

export default function Home() {
  const navigate = useNavigate();
  const { aiEnabled } = useAiMode();
  const currentUser = hasUnexpiredAuthToken() ? getAuthUser() : null;
  const profileDisplayName = currentUser?.name?.trim() || "My Profile";
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setProfileOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = () => {
    setProfileOpen(false);
    clearAuthSession();
    navigate("/login", { replace: true });
  };

  return (
    <div className="compifyHome">
      <div className="wrap">
        <nav>
          <div className="logo">
            <BrandLogo />
          </div>
          <div className="navLinks">
            {/* <a href="#get-started">Get started</a> */}
            <a href="#design-workflow">Build Using Design</a>
            {aiEnabled && <Link to="/generate-ai">Generate with AI</Link>}
            <Link to="/custom-builder">Build Manually</Link>
            <a href="#component-workflow">Build Using Components</a>
            {currentUser ? (
              <div className="profileMenu" ref={profileRef}>
                <button
                  type="button"
                  className="profileIcon"
                  aria-label={`Open profile menu for ${profileDisplayName}`}
                  aria-expanded={profileOpen}
                  onClick={() => setProfileOpen((open) => !open)}
                  title={profileDisplayName}
                >
                  <User size={20} aria-hidden="true" />
                </button>

                {profileOpen && (
                  <div className="profileDropdown">
                    <div className="profileEmail">
                      <span>Signed in as</span>
                      <strong>{currentUser.email || "Email unavailable"}</strong>
                    </div>
                    <button
                      type="button"
                      className="profileMenuItem logout"
                      onClick={handleLogout}
                    >
                      <LogOut size={16} aria-hidden="true" />
                      <span>Logout</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link to="/login">Sign In</Link>
            )}
          </div>
        </nav>

        <header id="get-started" className="hero">
          <h1>Build your React theme.</h1>
          <h1>
            <span>Make it uniquely yours.</span>
          </h1>

          <p className="sub">
            Customize colors, typography, fonts, spacing, and UI components.
            Preview your theme live and generate reusable React styles
            tailored to your project.
          </p>

          <div className="btns">
            {aiEnabled && (
              <>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => navigate("/upload")}
                >
                  Build Using Design
                </button>
                <button
                  type="button"
                  className="btn btn-green"
                  onClick={() => navigate("/generate-ai")}
                >
                  <Sparkles size={18} aria-hidden="true" />
                  Generate with AI
                </button>
              </>
            )}
            <button
              type="button"
              className="btn btn-dark"
              onClick={() => navigate("/custom-builder")}
            >
              Build Manually
            </button>
            <button
              type="button"
              className="btn btn-dark"
              onClick={() => navigate("/dashboard")}
            >
              Dashboard
            </button>
          </div>
        </header>

        <HomeAnimation />
        <ComponentAnimation />

        <footer>
          <span>© 2026 Compify</span>
          <span>Built with React.js</span>
        </footer>
      </div>
    </div>
  );
}
