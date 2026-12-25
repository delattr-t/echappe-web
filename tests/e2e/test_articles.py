"""Nom corrigé dont le nouveau MP3 n'est pas en ligne (srv_audio.py 3202 1) : l'ancien MP3 joue, pas la synthèse, et l'effet reste actif."""
import asyncio, sys; sys.path.insert(0, __file__.rsplit("/", 1)[0])
from socle import *
from playwright.async_api import async_playwright
SONDE = """const o = AudioContext.prototype.createMediaElementSource; window.__branch = [];
AudioContext.prototype.createMediaElementSource = function (el) { window.__branch.push(el.src.split('/').pop()); return o.call(this, el); };"""
async def main():
    async with async_playwright() as p:
        l = LIEU(7, "Bassin de Neptune", 3, "Neptune trône."); l["commune"] = "Versailles"; l["recits"]["flash"]["audio_url"] = "http://127.0.0.1:3202/78/7_flash.mp3"
        b, pg = await ouvrir(p, [l], {"deplacement": "velo", "pointDeVue": "helico", "accueil": False, "proposerSuite": False}, URL + "?test=1&audio=http://127.0.0.1:3202")
        await pg.add_init_script(SONDE)
        await pg.reload(); await pg.wait_for_timeout(800)
        mp3 = []; pg.on("request", lambda q: mp3.append(q.url.split("/")[-1]) if "3202" in q.url else None)
        await pg.get_by_role("radio", name="Simulation").click(); await pg.get_by_role("button", name="Départ").click(); await pg.wait_for_timeout(12000)
        tts = await pg.evaluate("() => window.__tts"); br = await pg.evaluate("() => window.__branch")
        check(br.count("l-7.mp3") == 1, f"le nom n'est joué qu'une fois : {br}")
        check("l-7-a.mp3" in mp3 and "l-7.mp3" in mp3, "nouvelle brique demandée, puis l'ancienne")
        check(not any("Neptune" in t for t in tts), f"pas de synthèse : {tts}")
        check("7_flash.mp3" in br, f"le récit garde l'effet du point de vue : {br}")
        await b.close()
asyncio.run(main())
