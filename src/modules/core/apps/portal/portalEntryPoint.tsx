import "./index.css";
import PortalApp from "./portalApp.tsx";
import {createRoot} from "react-dom/client";
import {env} from "@coreModule/helpers/environment/env.ts";
import {registerServiceWorker} from "@coreModule/helpers/general/serviceWorker.ts";
import {showPlaceholderForMissingPublicMedia} from "@coreModule/helpers/media/publicMediaPlaceholder.ts";

void env;
registerServiceWorker();

// Media held back from visitors (flagged for review, D177) shows a placeholder, not a broken image.
showPlaceholderForMissingPublicMedia();
createRoot(document.getElementById("root")!).render(<PortalApp />);
