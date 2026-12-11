// Premium satın alma. iOS'ta uygulama içi abonelik Apple'ın sistemiyle alınmak zorunda; App Store Connect'te
// abonelik ürünü ve ödeme altyapısı (ör. RevenueCat) kurulunca burası gerçek satın almayı başlatacak.
// Şimdilik hiçbir ödeme alınmaz ve hiçbir yere bağlanılmaz.
export const PAYMENTS_LIVE = false;

export async function startPurchase(period: 'monthly' | 'yearly'): Promise<{ ok: boolean; message: string }> {
  void period;
  return {
    ok: false,
    message: 'Ödeme henüz açık değil. Uygulama App Store\'a çıkınca Premium buradan, Apple hesabınızla alınabilecek.',
  };
}
