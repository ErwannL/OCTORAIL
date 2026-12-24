// Point d'entrée de l'application. Electron attend la fin de ce module avant de démarrer Chromium :
// le serveur a donc déjà son port quand main.cjs fixe les réglages de Chromium.
import { createRequire } from 'node:module';
const { prepare, run } = createRequire(import.meta.url)('./main.cjs');
if (await prepare()) run();
