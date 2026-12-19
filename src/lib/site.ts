// ValenCRM web sitesi. Uygulamanın içinden (Panel üst sekmesi ve Ayarlar) açılır.
import * as WebBrowser from 'expo-web-browser';
import { Linking, Platform } from 'react-native';

export const SITE_URL = 'https://valencrm.com';
export const SITE_LABEL = 'valencrm.com';

/** Siteyi telefonda uygulama içi tarayıcıda, web'de yeni sekmede açar; açılamazsa sistem tarayıcısına düşer. */
export async function openSite(path = ''): Promise<void> {
  const url = SITE_URL + path;
  if (Platform.OS === 'web') {
    Linking.openURL(url);
    return;
  }
  try {
    await WebBrowser.openBrowserAsync(url, { dismissButtonStyle: 'close', readerMode: false, controlsColor: '#3FE0FF', toolbarColor: '#02040A' });
  } catch {
    Linking.openURL(url);
  }
}
