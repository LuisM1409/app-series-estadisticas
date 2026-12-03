import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

export type DeliveryMode = 'download' | 'share' | 'saved';

export interface DeliveryResult {
  mode: DeliveryMode;
  message: string;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? '');
      resolve(result.includes(',') ? result.split(',')[1] : result);
    };
    reader.onerror = () => reject(reader.error ?? new Error('No se pudo leer el archivo DOCX.'));
    reader.readAsDataURL(blob);
  });
}

function downloadOnWeb(blob: Blob, filename: string): DeliveryResult {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);

  return {
    mode: 'download',
    message: 'Reporte Word descargado.',
  };
}

export async function deliverDocxFile(
  blob: Blob,
  filename: string,
  title: string,
): Promise<DeliveryResult> {
  if (!Capacitor.isNativePlatform()) return downloadOnWeb(blob, filename);

  const base64 = await blobToBase64(blob);
  await Filesystem.writeFile({
    path: filename,
    data: base64,
    directory: Directory.Cache,
    recursive: true,
  });
  const fileUri = await Filesystem.getUri({
    path: filename,
    directory: Directory.Cache,
  });

  try {
    const capability = await Share.canShare();
    if (capability.value) {
      await Share.share({
        title,
        text: 'Reporte de promedios móviles centrados generado con Series Estadísticas.',
        files: [fileUri.uri],
        dialogTitle: 'Compartir reporte Word',
      });
      return {
        mode: 'share',
        message: 'Reporte Word listo para compartir o guardar desde el teléfono.',
      };
    }
  } catch {
    // Fall through to the Documents directory when the system share sheet is unavailable.
  }

  await Filesystem.writeFile({
    path: filename,
    data: base64,
    directory: Directory.Documents,
    recursive: true,
  });
  const documentsUri = await Filesystem.getUri({ path: filename, directory: Directory.Documents });
  return {
    mode: 'saved',
    message: `Reporte Word guardado en Documentos (${documentsUri.uri}).`,
  };
}
