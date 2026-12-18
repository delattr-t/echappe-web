# Tests de parcours (Playwright, Python)

```
npx next build && npx next start -p 3123 &
python3 tests/e2e/srv_audio.py 3202 1 &      # faux R2 en CORS (test_apercu)
for t in tests/e2e/test_*.py; do python3 $t; done
```
`socle.py` moque `/api/places`, bloque le service worker et capture la synthèse vocale dans `window.__tts`.
L'URL `?test=1` expose `window.__echappee.choisirDeplacement` et `?audio=<base>` redirige les MP3 vers un serveur local.
