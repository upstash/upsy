// Upsy's MCP server is declared in openclaw.plugin.json, under mcpServers. OpenClaw adds it while this plugin is
// enabled and handles the sign-in, so there is nothing to register here. OpenClaw still needs a code plugin to have an entry.
export default {
  id: "upsy",
  name: "Upsy",
  description:
    "Your Gmail, Calendar, Drive, Slack, Notion and more through Upsy: one sign-in, and you choose what OpenClaw can touch.",
  configSchema: {
    safeParse(value: unknown) {
      if (value === undefined) return { success: true, data: undefined };
      if (value && typeof value === "object" && !Array.isArray(value) && Object.keys(value).length === 0)
        return { success: true, data: value };
      return { success: false, error: { issues: [{ path: [], message: "Upsy has no settings" }] } };
    },
    jsonSchema: { type: "object", additionalProperties: false, properties: {} },
  },
  register() {},
};
