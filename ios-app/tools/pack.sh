#!/bin/bash
# Makes "Fruit Path.zip": the app ready to open in Xcode, without Node or git. It has an identifier of its own, so a trial never takes the one meant for the App Store.
set -e; cd "$(dirname "$0")/.."; out=${1:-build/pack}; rm -rf "$out"; mkdir -p "$out/Fruit Path/node_modules"
cp -R ios "$out/Fruit Path/ios"; rm -rf "$out/Fruit Path/ios/App/build" "$out/Fruit Path/ios/DerivedData"
for p in @aparajita/capacitor-secure-storage @capacitor/browser @capacitor/haptics @capacitor/local-notifications @capacitor/preferences @capacitor/splash-screen @capacitor/status-bar; do
  mkdir -p "$out/Fruit Path/node_modules/$p"; for f in Package.swift ios LICENSE package.json; do [ -e "node_modules/$p/$f" ] && cp -R "node_modules/$p/$f" "$out/Fruit Path/node_modules/$p/"; done
done
P="$out/Fruit Path/ios/App/App.xcodeproj/project.pbxproj"; sed 's/com\.noamz90\.fruitpath;/com.noamz90.fruitpath.trial;/' "$P" > "$P.new" && mv "$P.new" "$P"; grep -q 'fruitpath.trial' "$P"
