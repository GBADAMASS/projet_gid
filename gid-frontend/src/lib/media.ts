/** Utilitaires terrain : photo compressée (data URL) et position GPS réelle. */

/** Lit une photo prise au téléphone et la réduit (côté max 1280 px, JPEG 0,7) pour l'envoi. */
export function photoToDataUrl(file: File, maxSide = 1280): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Lecture de la photo impossible.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format de photo non reconnu.'));
      img.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.7));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export interface GeoFix { lat: number; lng: number; accuracy: number }

/** Position GPS du téléphone (rejette si refusée ou indisponible : pas de position fictive pour une preuve). */
export function currentPosition(timeout = 15_000): Promise<GeoFix> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('La géolocalisation n’est pas disponible sur cet appareil.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: Math.round(p.coords.accuracy) }),
      (e) => reject(new Error(e.code === e.PERMISSION_DENIED ? 'Autorisez la localisation pour enregistrer la preuve.' : 'Position GPS introuvable, réessayez à découvert.')),
      { enableHighAccuracy: true, timeout, maximumAge: 30_000 },
    );
  });
}
