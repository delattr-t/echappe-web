"""Point de vue actif + serveur audio dont la règle CORS n'autorise pas Range (srv_audio.py 3203 range) : Julien doit quand même jouer, pas la synthèse."""
import asyncio, sys, json; sys.path.insert(0, __file__.rsplit("/", 1)[0])
from socle import *
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        lieu = LIEU(1, "Château de Rambouillet", 3, "Le grand château."); lieu["recits"]["flash"]["audio_url"] = "http://127.0.0.1:3203/78/1_flash.mp3"
        b, pg = await ouvrir(p, [lieu], {"deplacement": "velo", "pointDeVue": "helico", "accueil": False, "proposerSuite": False}, URL + "?test=1&audio=http://127.0.0.1:3203")
        mp3 = []; pg.on("request", lambda q: mp3.append(q.url) if "3203" in q.url else None)
        await pg.get_by_role("radio", name="Simulation").click(); await pg.get_by_role("button", name="Départ").click(); await pg.wait_for_timeout(9000)
        tts = await pg.evaluate("() => window.__tts")
        check(any("1_flash" in u for u in mp3), f"le MP3 du récit a été demandé : {len(mp3)} requêtes")
        check(not any("grand château" in t for t in tts), f"le récit n'est pas relu en synthèse : {tts}")
        await b.close()
asyncio.run(main())
