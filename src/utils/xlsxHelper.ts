import * as XLSXModule from "xlsx";

// Statically resolve the correct XLSX instance at module-load time across ESM/CJS environments.
const resolved = "utils" in XLSXModule ? XLSXModule : (Reflect.get(XLSXModule, "default") ?? XLSXModule);

export const XLSX = resolved as typeof XLSXModule;
export default XLSX;
