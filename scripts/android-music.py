#!/usr/bin/env python3
"""Adds (or removes) the native music plugin in the generated Android project.
usage: python3 scripts/android-music.py add|remove
Everything it adds is marked so 'remove' restores the plain Capacitor project."""
import json, os, re, shutil, sys

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
cfg = json.load(open(os.path.join(root, 'capacitor.config.json'), encoding='utf-8'))
pkg = cfg['appId']
jdir = os.path.join(root, 'android/app/src/main/java', *pkg.split('.'))
manifest = os.path.join(root, 'android/app/src/main/AndroidManifest.xml')
MARK_A, MARK_B = '<!-- hibr-music -->', '<!-- /hibr-music -->'
PERMS = (MARK_A + '\n'
  '    <uses-permission android:name="android.permission.READ_MEDIA_AUDIO" />\n'
  '    <uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />\n'
  '    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />\n'
  '    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK" />\n'
  '    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />\n'
  '    <uses-permission android:name="android.permission.WAKE_LOCK" />\n    ' + MARK_B + '\n')
SERVICE = ('    ' + MARK_A + '\n'
  '    <service android:name=".MusicKeepService" android:exported="false" android:foregroundServiceType="mediaPlayback" />\n'
  '    ' + MARK_B + '\n')
MAIN_ON = '''package %s;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(HibrMusicPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
''' % pkg
MAIN_OFF = '''package %s;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {}
''' % pkg

def strip(txt):
    return re.sub(r'[ \t]*' + re.escape(MARK_A) + r'.*?' + re.escape(MARK_B) + r'\n?', '', txt, flags=re.S)

def add():
    os.makedirs(jdir, exist_ok=True)
    for f in ('HibrMusicPlugin.java', 'MusicKeepService.java'):
        src = open(os.path.join(root, 'android-plugins', f), encoding='utf-8').read()
        src = re.sub(r'^package [\w.]+;', 'package %s;' % pkg, src, count=1)
        open(os.path.join(jdir, f), 'w', encoding='utf-8').write(src)
    open(os.path.join(jdir, 'MainActivity.java'), 'w', encoding='utf-8').write(MAIN_ON)
    m = strip(open(manifest, encoding='utf-8').read())
    m = m.replace('<application', PERMS + '    <application', 1)
    m = m.replace('</application>', SERVICE + '    </application>', 1)
    open(manifest, 'w', encoding='utf-8').write(m)
    print('music plugin added for', pkg)

def remove():
    for f in ('HibrMusicPlugin.java', 'MusicKeepService.java'):
        p = os.path.join(jdir, f)
        if os.path.exists(p): os.remove(p)
    open(os.path.join(jdir, 'MainActivity.java'), 'w', encoding='utf-8').write(MAIN_OFF)
    txt = strip(open(manifest, encoding='utf-8').read())
    open(manifest, 'w', encoding='utf-8').write(txt)
    print('music plugin removed')

{'add': add, 'remove': remove}[sys.argv[1]]()
