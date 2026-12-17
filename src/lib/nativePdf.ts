// Telefon uygulamasında logolu sunumu PDF yapar: web'deki sunumun aynı HTML'i telefonun yazdırma motoruyla dosyaya çevrilir
// ve paylaş menüsüyle (WhatsApp, Mail, Dosyalar) gönderilir. Fotoğraflar önce dosyanın içine gömülür ki boş çıkmasın.
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

const asDataUrl = async (url: string): Promise<string | null> => {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((ok) => {
      const r = new FileReader();
      r.onloadend = () => ok(typeof r.result === 'string' ? r.result : null);
      r.onerror = () => ok(null);
      r.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
};

/** HTML'deki https resim adreslerini dosyanın içine gömer; indirilemeyen resim olduğu gibi bırakılır. */
export async function inlineImages(html: string, urls: string[]): Promise<string> {
  let out = html;
  for (const u of urls) {
    if (!/^https:\/\//i.test(u)) continue;
    const d = await asDataUrl(u);
    if (d) out = out.split(u.replace(/&/g, '&amp;')).join(d).split(u).join(d);
  }
  return out;
}

export async function makePdf(html: string): Promise<string> {
  const { uri } = await Print.printToFileAsync({ html, width: 595, height: 842 });
  return uri;
}

export async function sharePdf(uri: string, title: string): Promise<boolean> {
  if (!(await Sharing.isAvailableAsync())) return false;
  await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: title });
  return true;
}

export const printHtml = (html: string) => Print.printAsync({ html });

/** Telefonda base64 resmi geçici dosyaya yazıp paylaş menüsünü açar (WhatsApp ve Fotoğraflar'a kaydet görünür). */
export async function shareBase64Image(b64: string, name: string, mime: string): Promise<void> {
  const { File, Paths } = await import('expo-file-system');
  const f = new File(Paths.cache, name);
  if (f.exists) f.delete();
  f.create();
  await f.write(b64, { encoding: 'base64' });
  await Sharing.shareAsync(f.uri, { mimeType: mime, UTI: mime === 'image/png' ? 'public.png' : 'public.jpeg' });
}
