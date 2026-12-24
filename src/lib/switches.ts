import { claudeEnabled, claudeModel } from "./claude"
import { SOURCES, sourceEnabled } from "./sources"

/** What's switched on. Only true or false (and the model name), never a secret. */
export function switches() {
  return {
    claude: claudeEnabled(),
    model: claudeEnabled() ? claudeModel() : null,
    sources: Object.fromEntries(SOURCES.map((s) => [s, sourceEnabled(s)])),
    alerts: Boolean(process.env.LETTERTRAY_ALERT_WEBHOOK_URL),
    admin: Boolean(process.env.LETTERTRAY_ADMIN_TOKEN),
  }
}
