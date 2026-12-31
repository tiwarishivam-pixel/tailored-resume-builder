export function demoAuthEnabled(): boolean {
  const flag = process.env.ENABLE_DEMO_AUTH?.trim().toLowerCase();
  if (flag === "true") return true;
  if (flag === "false") return false;
  return process.env.NODE_ENV !== "production";
}
