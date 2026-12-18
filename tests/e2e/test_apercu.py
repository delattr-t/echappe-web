"""Aperçu d'un conteur : l'effet se construit et la voix est branchée dans la scène, même avant toute sortie (R2 en CORS, servi par tests/e2e/srv_audio.py 3202)."""
import asyncio, sys; sys.path.insert(0, __file__.rsplit("/", 1)[0])
from socle import *
import json
from playwright.async_api import async_playwright
SONDE = """const AC = window.AudioContext; window.__ctx = 0; window.__branch = []; 
window.AudioContext = function(...a){ window.__ctx++; const c = new AC(...a); const o = c.createMediaElementSource.bind(c);
  c.createMediaElementSource = (el) => { window.__branch.push(el.crossOrigin); return o(el); }; return c; };"""
async def main():
    async with async_playwright() as p:
        b, pg = await ouvrir(p, [], None, URL + "?test=1&audio=http://127.0.0.1:3202")
        await pg.add_init_script(SONDE)
        await pg.evaluate("() => localStorage.clear()"); await pg.reload(); await pg.wait_for_timeout(800)
        await pg.get_by_role("radio", name="Vélo").click(); await pg.wait_for_timeout(1500)  # laisse la sonde CORS répondre
        await pg.get_by_role("button", name="Écouter Hélico").click(); await pg.wait_for_timeout(1500)
        st = await pg.evaluate("() => ({ctx: window.__ctx, branch: window.__branch})")
        check(st["ctx"] >= 1, f"l'effet se construit au premier Écouter : {st}")
        check(st["branch"] == ["anonymous"], f"la voix est branchée dans la scène, en CORS : {st}")
        await pg.get_by_role("radio", name="Hélico").click(); await pg.wait_for_timeout(300)
        # pendant une lecture, Écouter est désactivé
        lieu = LIEU(1, "Château de Rambouillet", 3, "Le grand château."); lieu["recits"]["flash"]["audio_url"] = "http://127.0.0.1:3202/78/1_flash.mp3"  # 20 s de MP3
        await pg.route("**/api/places**", lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps({"lieux": [lieu]})))
        await pg.evaluate("() => { const r = JSON.parse(localStorage.getItem('echappee.reglages')); r.accueil = false; localStorage.setItem('echappee.reglages', JSON.stringify(r)); }"); await pg.reload(); await pg.wait_for_timeout(800)
        await pg.get_by_role("radio", name="Simulation").click(); await pg.get_by_role("button", name="Départ").click(); await pg.wait_for_timeout(4000)
        await pg.get_by_role("button", name="Changer de sortie").click(); await pg.get_by_role("radio", name="Vélo").click(); await pg.wait_for_timeout(300)
        check(await pg.get_by_role("button", name="Écouter Hélico").is_disabled(), "Écouter désactivé pendant que le conteur parle")
        await b.close()
asyncio.run(main())
