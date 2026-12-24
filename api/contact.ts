import { deliver } from '../server/deliver.js'

/** Vercel runs this for /api/contact. The key only exists there, as an environment variable, and never reaches the page. */
export default { fetch: (request: Request) => deliver(request, process.env) }
