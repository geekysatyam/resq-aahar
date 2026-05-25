import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import App from "./App.tsx";
import "./index.css";

registerSW({
  immediate: true,
  onRegistered(r) { console.log("[PWA] Service worker registered:", r); },
  onRegisterError(e) { console.error("[PWA] Service worker registration failed:", e); },
});

createRoot(document.getElementById("root")!).render(<App />);
