// Retoca el proyecto de Android recién creado: permisos de Bluetooth, versión e icono.
import fs from 'node:fs';
const m = 'android/app/src/main/AndroidManifest.xml', res = 'android/app/src/main/res/'; let x = fs.readFileSync(m, 'utf8');
if (!x.includes('xmlns:tools')) x = x.replace('<manifest ', '<manifest xmlns:tools="http://schemas.android.com/tools" ');
x = x.replace('</manifest>', `    <uses-permission android:name="android.permission.BLUETOOTH_SCAN" android:usesPermissionFlags="neverForLocation" tools:targetApi="s" />
    <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" android:maxSdkVersion="30" />
    <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" android:maxSdkVersion="30" />
</manifest>`);
fs.writeFileSync(m, x);
const g = 'android/app/build.gradle', n = process.env.GITHUB_RUN_NUMBER || '1'; fs.writeFileSync(g, fs.readFileSync(g, 'utf8').replace(/versionCode \d+/, `versionCode ${n}`).replace(/versionName "[^"]*"/, `versionName "1.${n}"`));
fs.rmSync(res + 'mipmap-anydpi-v26', { recursive: true, force: true });
for (const d of fs.readdirSync(res).filter((q) => q.startsWith('mipmap-'))) for (const f of fs.readdirSync(res + d)) if (f.endsWith('.png')) fs.copyFileSync('../i/192.png', `${res}${d}/${f}`);
