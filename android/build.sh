#!/bin/bash
# Builds MonsterMatch.apk. Needs JDK 17+, Android build-tools 35 and platform 35.
# Usage: SDK=/path/to/sdk WWW=/path/to/monster-match KEY=monstermatch.jks PASS=... ./build.sh
set -e; cd "$(dirname "$0")"; BT=$SDK/build-tools/35.0.1; JAR=$SDK/platforms/android-35/android.jar
rm -rf build; mkdir -p build/assets/www build/classes
cp -r "$WWW/index.html" "$WWW/game.js" "$WWW/audio" build/assets/www/; mkdir build/assets/www/img; cp "$WWW"/img/*.webp "$WWW/img/favicon.png" build/assets/www/img/
$BT/aapt2 compile --dir res -o build/res.zip
$BT/aapt2 link -o build/base.apk -I $JAR --manifest AndroidManifest.xml -A build/assets -0 mp3 -0 webp build/res.zip
javac -nowarn --release 11 -classpath $JAR -d build/classes $(find src -name '*.java')
$BT/d8 --release --min-api 23 --lib $JAR --output build $(find build/classes -name '*.class')
(cd build && zip -q base.apk classes.dex)
$BT/zipalign -f -P 16 4 build/base.apk build/aligned.apk
$BT/apksigner sign --ks "$KEY" --ks-pass "pass:$PASS" --out MonsterMatch.apk build/aligned.apk
