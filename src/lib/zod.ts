import { z } from 'zod'

/**
 * The app's only entry point to zod: import `z` from here, never from 'zod' directly.
 *
 * Zod normally probes whether it may compile validators with `new Function` (eval), and it
 * does so as soon as an object schema is *created*. Our Content-Security-Policy forbids eval,
 * so that probe would log a CSP violation on every page load. Jitless mode skips the probe;
 * validation results are identical.
 *
 * Configuring it here (rather than in main.tsx) guarantees it runs first: a module always runs
 * before the modules that import it, however the bundle is split into chunks.
 */
z.config({ jitless: true })

export { z }
