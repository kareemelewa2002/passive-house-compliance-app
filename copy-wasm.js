const fs = require("fs");
const path = require("path");

const root = __dirname;
const srcDir = path.join(root, "node_modules", "web-ifc");
const destDir = path.join(root, "public", "wasm");

const files = [
  { from: "web-ifc.wasm", to: "web-ifc.wasm" },
  { from: "web-ifc-mt.wasm", to: "web-ifc-mt.wasm" },
];

fs.mkdirSync(destDir, { recursive: true });

for (const { from, to } of files) {
  const src = path.join(srcDir, from);
  const dest = path.join(destDir, to);
  if (!fs.existsSync(src)) {
    console.error(`copy-wasm: missing ${src} — run npm install`);
    process.exit(1);
  }
  fs.copyFileSync(src, dest);
  console.log(`copy-wasm: ${from} → public/wasm/${to}`);
}
