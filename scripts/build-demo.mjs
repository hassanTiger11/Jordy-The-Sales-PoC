import { build } from "vite";
await build({
  define: { "import.meta.env.VITE_PUBLIC_DEMO": JSON.stringify("true") },
});
