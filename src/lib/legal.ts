// Veri sorumlusu, satıcı ve yer sağlayıcı bilgisi. Tek kaynak legal.json (proje kökü); yasal sayfalar da oradan dolar.
import data from '../../legal.json';

export interface LegalInfo {
  ad: string;
  unvan: string;
  adres: string;
  eposta: string;
  telefon: string;
  mersis: string;
  vergiNo: string;
  aktarimDayanagi: string;
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
export const LEGAL: LegalInfo = {
  ad: str(data.ad),
  unvan: str(data.unvan),
  adres: str(data.adres),
  eposta: str(data.eposta),
  telefon: str(data.telefon),
  mersis: str(data.mersis),
  vergiNo: str(data.vergiNo),
  aktarimDayanagi: str(data.aktarimDayanagi),
};

/** Başvuru, şikayet ve telif bildirimlerinin gideceği adres. */
export const contactEmail = () => LEGAL.eposta;

/** Satıcı / yer sağlayıcı satırı: "Salih Günaydın · adres · e-posta". Boş alanlar yazılmaz. */
export const sellerLine = () => [LEGAL.unvan ? `${LEGAL.ad} (${LEGAL.unvan})` : LEGAL.ad, LEGAL.adres, LEGAL.eposta, LEGAL.telefon].filter(Boolean).join(' · ');
