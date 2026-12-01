// Build a debug APK with Capacitor 6 (JDK 17). Run: npm run build:apk
// Needs: JDK 17 (JAVA_HOME or C:\Java\jdk-17*), Android SDK (ANDROID_HOME or %LOCALAPPDATA%\Android\Sdk).
// Release signing is separate: create a keystore and use `gradlew bundleRelease` (see docs/DEVELOPER.md).
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const win = process.platform === 'win32';
const findJdk = () => process.env.JAVA_HOME || (win && fs.existsSync('C:\\Java') ? fs.readdirSync('C:\\Java').filter((d) => /^jdk-17/.test(d)).map((d) => path.join('C:\\Java', d))[0] : null);
const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || path.join(process.env.LOCALAPPDATA || os.homedir(), 'Android', 'Sdk');
const jdk = findJdk();
if (!jdk || !fs.existsSync(sdk)) { console.error(`Missing toolchain. JAVA_HOME=${jdk} ANDROID_HOME=${sdk}`); process.exit(1); }
const env = { ...process.env, JAVA_HOME: jdk, ANDROID_HOME: sdk, ANDROID_SDK_ROOT: sdk, PATH: `${path.join(jdk, 'bin')}${path.delimiter}${process.env.PATH}` };
const run = (cmd, args, cwd = root) => { const r = spawnSync(cmd, args, { cwd, env, stdio: 'inherit', shell: win }); if (r.status !== 0) { console.error(`failed: ${cmd} ${args.join(' ')}`); process.exit(r.status || 1); } };

run('node', ['scripts/build-all.js', ...process.argv.slice(2)]);
if (!fs.existsSync(path.join(root, 'android'))) run('npx', ['cap', 'add', 'android']);
run('npx', ['cap', 'sync', 'android']);

// sdk location + microphone permissions (idempotent)
fs.writeFileSync(path.join(root, 'android', 'local.properties'), `sdk.dir=${sdk.replace(/\\/g, '\\\\')}\n`);
const manifest = path.join(root, 'android', 'app', 'src', 'main', 'AndroidManifest.xml'); let m = fs.readFileSync(manifest, 'utf8');
for (const p of ['RECORD_AUDIO', 'MODIFY_AUDIO_SETTINGS']) if (!m.includes(`android.permission.${p}`)) m = m.replace('</manifest>', `    <uses-permission android:name="android.permission.${p}" />\n</manifest>`);
if (!m.includes('android.hardware.microphone')) m = m.replace('</manifest>', '    <uses-feature android:name="android.hardware.microphone" android:required="false" />\n</manifest>');
fs.writeFileSync(manifest, m);

run(win ? '.\\gradlew.bat' : './gradlew', ['assembleDebug'], path.join(root, 'android'));
const apk = path.join(root, 'android', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
const out = path.join(root, 'dist', 'android'); fs.mkdirSync(out, { recursive: true }); fs.copyFileSync(apk, path.join(out, 'pianista-debug.apk'));
console.log(`APK -> dist/android/pianista-debug.apk (${(fs.statSync(apk).size / 1e6).toFixed(1)} MB)`);
