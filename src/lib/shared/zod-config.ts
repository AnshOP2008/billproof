/**
 * Zod probes for `new Function` support the first time it parses, to compile faster checks. Our
 * Content-Security-Policy forbids eval, so the probe is blocked and logged as a violation.
 * Jitless mode skips the probe; the checks are identical, only interpreted. Imported first by
 * the browser's entry component.
 */
import { z } from "zod";

z.config({ jitless: true });
