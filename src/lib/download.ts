import { Platform } from 'react-native';

import { shareText } from '../components/contact';

/** Web'de dosya olarak indirir; telefonda tabloyu paylaşım menüsüyle gönderir. */
export function exportCsv(name: string, csv: string) {
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  // Telefonda gerçek bir .csv dosyası yazılıp paylaş menüsüyle gönderilir (Excel, Dosyalar, Mail açar).
  // Bir şey ters giderse eskisi gibi metin olarak paylaşılır.
  (async () => {
    try {
      const { File, Paths } = require('expo-file-system') as typeof import('expo-file-system');
      const Sharing = require('expo-sharing') as typeof import('expo-sharing');
      const f = new File(Paths.cache, name);
      if (f.exists) f.delete();
      f.create();
      await f.write('\uFEFF' + csv);
      await Sharing.shareAsync(f.uri, { mimeType: 'text/csv', UTI: 'public.comma-separated-values-text', dialogTitle: name });
    } catch {
      shareText(csv);
    }
  })();
}

/** Yalnızca web: CSV/TXT dosyası seçtirir ve metnini döndürür. Excel'in Türkçe (Windows-1254) kaydını da okur. */
export function pickTextFile(): Promise<string | null> {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.csv,.txt,.tsv,text/csv,text/plain';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return resolve(null);
      const buf = await file.arrayBuffer();
      let text = new TextDecoder('utf-8').decode(buf);
      if (text.includes('�')) {
        try { text = new TextDecoder('windows-1254').decode(buf); } catch { /* utf-8 kalsın */ }
      }
      resolve(text.replace(/^﻿/, ''));
    };
    input.click();
  });
}
