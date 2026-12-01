// Print a client configuration using this installation's absolute paths.
import { fileURLToPath } from 'node:url';

const server = fileURLToPath(new URL('./server.mjs', import.meta.url));
const launch = { command:process.execPath, args:[server] };
console.log(JSON.stringify({ mcpServers:{ opendraw:launch } }, null, 2));
