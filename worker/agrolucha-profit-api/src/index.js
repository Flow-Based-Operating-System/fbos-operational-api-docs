import { createApp } from "./app.js";
import { synchronizeOperationalProjection } from "./projection-sync.js";

const app = createApp();

export default {
  fetch(request, env, ctx) {
    return app.fetch(request, env, ctx);
  },
  scheduled(controller, env, ctx) {
    ctx.waitUntil(synchronizeOperationalProjection(env, { scheduledTime: controller.scheduledTime }));
  }
};
