import { File, Paths } from 'expo-file-system';
import { Asset, requestPermissionsAsync } from 'expo-media-library';
import * as Print from 'expo-print';
import { Platform } from 'react-native';

import type { CarDetails } from '@/api';

/** Saves the QR code as a picture in the phone's gallery. `png` is base64. */
export async function saveQrImage(car: CarDetails, png: string) {
  // Plain letters only: Android cannot tell the file type if the name has, say, Arabic letters.
  const name = `car-qr-${car.id}.png`;

  if (Platform.OS === 'web') {
    const link = document.createElement('a');
    link.href = `data:image/png;base64,${png}`;
    link.download = name;
    link.click();
    return;
  }

  // Android 11 and newer let an app add pictures without asking.
  if (Platform.OS === 'ios' || Number(Platform.Version) < 30) {
    const { granted } = await requestPermissionsAsync(true);
    if (!granted) throw new Error('Allow access to photos in your phone settings, then try again.');
  }
  const file = new File(Paths.cache, name);
  await file.write(png, { encoding: 'base64' });
  await Asset.create(file.uri);
}

// The sticker shows no owner or car details. Sizes are in mm so it prints the
// same on any paper.
const stickerHtml = (qrSvg: string) => `<!doctype html>
<html><head><meta charset="utf-8"><title>Car QR code</title><style>
  @page { margin: 0; }
  body { margin: 0; padding: 10mm 0; text-align: center; font-family: sans-serif; color: #000; background: #fff; }
  h1 { font-size: 7mm; margin: 0; }
  p { font-size: 4.5mm; margin: 0; }
  svg { display: block; width: 80mm; height: 80mm; margin: 0 auto; }
</style></head><body>
  <h1>Problem with this car?</h1>
  ${qrSvg}
  <p>Scan to notify the owner. No app needed.</p>
</body></html>`;

/** Opens the phone's print screen, which can also save the sticker as a PDF. */
export async function printQr(car: CarDetails) {
  const html = stickerHtml(car.qrSvg);
  if (Platform.OS !== 'web') {
    try {
      await Print.printAsync({ html });
    } catch (e) {
      // iPhone reports closing the print screen as an error.
      if ((e as { code?: string }).code !== 'ERR_PRINT_INCOMPLETE') throw e;
    }
    return;
  }

  const page = window.open('', '_blank');
  if (!page) throw new Error('Allow pop-ups for this page to print the QR code.');
  page.document.write(html);
  page.document.close();
  page.print();
}
