import { Linking, Share } from 'react-native';

import { intlPhone } from '../lib/format';

export const call = (tel: string) => Linking.openURL(`tel:${tel.replace(/[^\d+]/g, '')}`).catch(() => {});

export const whatsapp = (tel: string, text = '') =>
  Linking.openURL(`https://wa.me/${tel ? intlPhone(tel) : ''}${text ? `?text=${encodeURIComponent(text)}` : ''}`).catch(() => {});

export const shareText = (message: string) => Share.share({ message }).catch(() => {});
