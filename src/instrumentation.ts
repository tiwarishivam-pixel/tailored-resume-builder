export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { validateAnthropicModels } = await import("./lib/llm/provider");
    await validateAnthropicModels();
  }
}
