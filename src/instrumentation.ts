export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.NEXT_PHASE !== "phase-production-build") {
    const { validateEnv } = await import("./lib/env");
    const { logError } = await import("./lib/log");
    try {
      validateEnv();
      const { validateAnthropicModels } = await import("./lib/llm/provider");
      await validateAnthropicModels();
    } catch (error) {
      logError(error, { stage: "startup" });
      throw error;
    }
  }
}
