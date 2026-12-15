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
  shareText(csv);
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
