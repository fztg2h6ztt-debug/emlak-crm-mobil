// Kayıtta ve yasal metinler güncellenince gösterilen üç onay kutusu (aydınlatma okundu, gizlilik okundu, koşullar kabul).
import { Linking, Text, View } from 'react-native';

import { APP_TERMS_URL, KVKK_URL, PRIVACY_URL } from '../config';
import { tx } from '../lib/i18n';
import { Check, checkLink } from './Check';

export type LegalState = { kvkk: boolean; privacy: boolean; terms: boolean };

export function LegalChecks({ value, onChange }: { value: LegalState; onChange: (v: LegalState) => void }) {
  const flip = (k: keyof LegalState) => onChange({ ...value, [k]: !value[k] });
  return (
    <View>
      <Check
        on={value.kvkk}
        onPress={() => flip('kvkk')}
        label={<Text><Text style={checkLink} onPress={() => Linking.openURL(KVKK_URL)}>{tx('KVKK Aydınlatma Metni')}</Text>{tx('\'ni okudum.')}</Text>}
        a11y={tx('KVKK Aydınlatma Metni\'ni okudum')}
      />
      <Check
        on={value.privacy}
        onPress={() => flip('privacy')}
        label={<Text><Text style={checkLink} onPress={() => Linking.openURL(PRIVACY_URL)}>{tx('Gizlilik Politikası')}</Text>{tx('\'nı okudum.')}</Text>}
        a11y={tx('Gizlilik Politikası\'nı okudum')}
      />
      <Check
        on={value.terms}
        onPress={() => flip('terms')}
        label={<Text><Text style={checkLink} onPress={() => Linking.openURL(APP_TERMS_URL)}>{tx('Kullanım Koşulları')}</Text>{tx('\'nı kabul ediyorum.')}</Text>}
        a11y={tx('Kullanım Koşulları\'nı kabul ediyorum')}
      />
    </View>
  );
}
