import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter";
import "@fontsource-variable/newsreader";
import "./styles/tokens.css";
import "./styles/base.css";
import App from "./App";
import { resetStuck } from "./docs/ocr";
void resetStuck();
createRoot(document.getElementById("root")!).render(<App />);
