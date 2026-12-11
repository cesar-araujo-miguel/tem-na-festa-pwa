// O "cap sync" recria android/capacitor-cordova-android-plugins a partir do
// modelo do @capacitor/cli 9.2.0, que ainda vem com o AGP 8.13 e o SDK 36.
// Este script alinha esse projeto gerado ao Capacitor 9 (AGP 9.4.1, SDK 37,
// minSdk 26, sem targetSdk em biblioteca). Rodar sempre depois do "cap sync".
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const arquivo = new URL("../android/capacitor-cordova-android-plugins/build.gradle", import.meta.url);

if (!existsSync(arquivo)) {
    console.log("ajustar-android: projeto dos plugins Cordova não existe, nada a fazer.");
    process.exit(0);
}

const original = readFileSync(arquivo, "utf8");
const ajustado = original
    .replace(/com\.android\.tools\.build:gradle:[\d.]+/, "com.android.tools.build:gradle:9.4.1")
    .replace(/project\.hasProperty\(/g, "rootProject.hasProperty(")
    .replace(/\? rootProject\.ext\.androidxAppCompatVersion : '[\d.]+'/, "? rootProject.ext.androidxAppCompatVersion : '1.8.0'")
    .replace(/\? rootProject\.ext\.cordovaAndroidVersion : '[\d.]+'/, "? rootProject.ext.cordovaAndroidVersion : '15.1.0'")
    .replace(/\? rootProject\.ext\.compileSdkVersion : \d+/, "? rootProject.ext.compileSdkVersion : 37")
    .replace(/\? rootProject\.ext\.minSdkVersion : \d+/, "? rootProject.ext.minSdkVersion : 26")
    .replace(/^\s*targetSdkVersion .*\n/m, "");

if (ajustado !== original) {
    writeFileSync(arquivo, ajustado);
    console.log("ajustar-android: plugins Cordova alinhados ao Capacitor 9.");
} else {
    console.log("ajustar-android: nada a ajustar.");
}
