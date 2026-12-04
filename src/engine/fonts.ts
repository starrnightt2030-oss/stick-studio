// الخطوط العربي متضمّنة جوه التطبيق، فبيشتغل من غير نت.
import '@fontsource/readex-pro/400.css';
import '@fontsource/readex-pro/600.css';
import '@fontsource/readex-pro/700.css';
import '@fontsource/cairo/400.css';
import '@fontsource/cairo/700.css';
import '@fontsource/cairo/800.css';
import '@fontsource/lalezar/400.css';
import '@fontsource/tajawal/400.css';
import '@fontsource/tajawal/700.css';
import '@fontsource/tajawal/800.css';
import '@fontsource/ibm-plex-sans-arabic/400.css';
import '@fontsource/ibm-plex-sans-arabic/500.css';
import '@fontsource/ibm-plex-sans-arabic/600.css';
import '@fontsource/ibm-plex-sans-arabic/700.css';

const SAMPLE = 'أبجد هوز حطي كلمن ١٢٣ abc 123';

export async function ensureFonts(): Promise<void> {
  const specs = [
    '700 40px "Readex Pro"', '400 40px "Readex Pro"', '600 40px "Readex Pro"',
    '800 40px "Cairo"', '700 40px "Cairo"', '400 40px "Lalezar"', '800 40px "Tajawal"', '700 40px "Tajawal"',
    '700 40px "IBM Plex Sans Arabic"', '600 40px "IBM Plex Sans Arabic"',
  ];
  await Promise.all(specs.map((s) => document.fonts.load(s, SAMPLE).catch(() => [])));
  await document.fonts.ready;
}
