import { useContext } from "react";
import AiModeContext from "./aiModeContext";

export default function useAiMode() {
  const context = useContext(AiModeContext);
  if (!context) {
    throw new Error("useAiMode must be used within an AiModeProvider.");
  }
  return context;
}
