import * as Sentry from "@sentry/nextjs";

import { sentryOptions } from "@/lib/sentry";

// Sin Session Replay ni feedback: no se graba la pantalla del comensal ni del personal.
Sentry.init(sentryOptions);

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
