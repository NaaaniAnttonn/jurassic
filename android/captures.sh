#!/bin/bash
# Lancé par GitHub Actions : installe la version de test, pose le widget et le photographie en clair et en sombre
set -x
P=fr.jurassic.widget
O=/tmp/out
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb shell setprop persist.sys.timezone Europe/Paris
adb shell appwidget grantbind --package $P --user 0
for mode in yes no; do
  adb shell cmd uimode night $mode; sleep 2
  adb shell am force-stop $P
  adb shell am start -W -n $P/.PreviewActivity; sleep 8
  adb exec-out screencap -p > $O/widget-$mode.png
done
# Connexion depuis Jurassic : lien valable, puis lien trafiqué
D=$(printf '{"url":"https://exemple.supabase.co","key":"k","token":"%064d"}' 1 | base64 -w0 | tr '+/' '-_')
adb shell am start -W -a android.intent.action.VIEW -d "'jurassic-widget://connect?d=$D'"; sleep 3
adb exec-out screencap -p > $O/connecte.png
adb shell am start -W -a android.intent.action.VIEW -d "'jurassic-widget://connect?d=abcd'"; sleep 3
adb exec-out screencap -p > $O/refuse.png
adb logcat -d | grep -iE "Preview|AndroidRuntime|$P" | tail -150 > $O/log.txt
test -s $O/widget-yes.png
! grep -q "FATAL EXCEPTION" $O/log.txt
