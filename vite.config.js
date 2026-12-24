import { readFileSync } from 'node:fs';
const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
export default { base: './', define: { __VERSION__: JSON.stringify(version) }, server: { port: 5173 }, build: { chunkSizeWarningLimit: 2000 } };
