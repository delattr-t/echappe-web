"""Socle commun des tests de parcours : serveur next sur 3123, /api/places moqué, service worker bloqué."""
import asyncio, json, sys
from playwright.async_api import async_playwright

URL = "http://localhost:3123/?simulation=1"
LIEU = lambda id, titre, imp, texte: {"id": id, "titre": titre, "nom": titre, "commune": "Rambouillet", "lat": 48.5297, "lng": 2.0116,
    "rayon_m": 450, "categorie": "autre", "importance": imp, "distance_m": 30, "recits": {"flash": {"texte": texte, "audio_url": None}, "recit": {"texte": texte + " (long)", "audio_url": None}}}
INIT = """window.__tts=[]; const S=window.speechSynthesis; if(S){S.speak=(u)=>{window.__tts.push(u.text); u.onend&&setTimeout(()=>u.onend(),50);}; S.cancel=()=>{};}"""

async def ouvrir(p, lieux, reglages=None, url=URL):
    b = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    ctx = await b.new_context(viewport={"width": 390, "height": 844}, service_workers="block")
    pg = await ctx.new_page()
    await pg.add_init_script(INIT)
    await pg.route("**/api/places**", lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps({"lieux": lieux})))
    await pg.goto(url)
    if reglages is not None:
        await pg.evaluate("(r) => localStorage.setItem('echappee.reglages', JSON.stringify(r))", reglages)
        await pg.reload()
    await pg.wait_for_timeout(800)
    return b, pg

async def reglages(pg): return json.loads(await pg.evaluate("() => localStorage.getItem('echappee.reglages') || '{}'"))

def check(cond, msg):
    print(("OK  " if cond else "FAIL") + " " + msg)
    if not cond: sys.exit(1)
