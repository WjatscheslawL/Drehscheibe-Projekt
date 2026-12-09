// @ts-check
import { defineConfig } from 'astro/config';

// Statische Ausgabe: Cloudflare Pages liefert nur fertige Dateien aus dem Ordner dist/ aus.
// Alles Dynamische (News, Produkte, Login, Warenkorb) läuft im Browser über Firebase.
export default defineConfig({
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
});
