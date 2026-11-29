import './index.css'
import CoreApp from './coreApp.tsx'
import { createRoot } from 'react-dom/client'
import {env} from "@coreModule/helpers/environment/env.ts";
import {registerServiceWorker} from "@coreModule/helpers/general/serviceWorker.ts";

void env;
registerServiceWorker();

createRoot(document.getElementById('root')!).render(
  <CoreApp />,
)
