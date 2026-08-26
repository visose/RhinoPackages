import { StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";

export function mount(app: ReactNode) {
  const root = document.getElementById("root");
  if (root === null) throw new Error("Root element not found");
  createRoot(root).render(<StrictMode>{app}</StrictMode>);
}
