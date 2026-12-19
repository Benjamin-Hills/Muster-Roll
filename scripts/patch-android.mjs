// Run after `npx cap add android`: signing, version, icons, splash colour.
import fs from "node:fs";
import path from "node:path";
const root = path.resolve(import.meta.dirname, "..");
const A = path.join(root, "android");
const run = Number(process.env.GITHUB_RUN_NUMBER || 1);
const rd = (f) => fs.readFileSync(path.join(A, f), "utf8");
const wr = (f, s) => fs.writeFileSync(path.join(A, f), s);

// 1. versioning and signing with the fixed key in signing/ (so each new APK installs over the last one)
let g = rd("app/build.gradle");
g = g.replace(/versionCode \d+/, `versionCode ${run}`).replace(/versionName "[^"]*"/, `versionName "1.0.${run}"`);
if (!g.includes("signingConfigs")) {
  g = g.replace("    buildTypes {", `    signingConfigs {
        muster {
            storeFile file("${path.join(root, "signing", "muster.keystore").replace(/\\/g, "/")}")
            storePassword "musterroll"
            keyAlias "muster"
            keyPassword "musterroll"
        }
    }
    buildTypes {`).replace("        release {", "        release {\n            signingConfig signingConfigs.muster");
}
wr("app/build.gradle", g);

// 2. launcher icons: use plain PNGs on every Android version
const res = path.join(A, "app/src/main/res");
const iconSrc = path.join(root, "resources/android-icons");
for (const d of fs.readdirSync(iconSrc)) {
  fs.mkdirSync(path.join(res, d), { recursive: true });
  for (const f of fs.readdirSync(path.join(iconSrc, d))) fs.copyFileSync(path.join(iconSrc, d, f), path.join(res, d, f));
}
fs.rmSync(path.join(res, "mipmap-anydpi-v26"), { recursive: true, force: true });
fs.rmSync(path.join(res, "drawable-v24"), { recursive: true, force: true });

// 3. splash: plain dark colour instead of the Capacitor logo
const sp = path.join(res, "values/styles.xml");
fs.writeFileSync(sp, fs.readFileSync(sp, "utf8").replace("@drawable/splash", "#0e1319"));
console.log("android project patched: versionCode", run);
