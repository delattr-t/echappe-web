"""Correctifs issus de la revue de branche : migration des anciens réglages, retour depuis le bandeau, détails muets partout."""
import asyncio, sys; sys.path.insert(0, __file__.rsplit("/", 1)[0])
from socle import *
from playwright.async_api import async_playwright
LIEUX = [LIEU(1, "Château de Rambouillet", 3, "Le grand château."),
         {**LIEU(2, "Lavoir de Rambouillet", 1, "Le petit lavoir."), "lat": 48.5300, "lng": 1.9980, "distance_m": 1000}]
async def main():
    async with async_playwright() as p:
        # 3 — ancien utilisateur : choisir Vélo garde son rayon et sa longueur
        b, pg = await ouvrir(p, LIEUX, {"rayon": 300, "niveau": "recit", "accueil": False})
        await pg.get_by_role("radio", name="Vélo").click(); await pg.wait_for_timeout(300)
        r = await reglages(pg)
        check(r.get("deplacement") == "velo" and r.get("rayon") == 300 and r.get("niveau") == "recit", f"migration : rayon/niveau conservés {r}")
        await pg.get_by_role("radio", name="Voix seule").click(); await pg.wait_for_timeout(300)
        # 4 — depuis le bandeau, on peut revenir à la carte sans rien changer
        await pg.get_by_role("button", name="Changer de sortie").click(); await pg.wait_for_timeout(300)
        await pg.get_by_role("button", name="Retour à la carte").click(); await pg.wait_for_timeout(300)
        check(await pg.get_by_role("heading", name="Quelle sortie ?").count() == 0, "retour à la carte depuis l'écran 1")
        r = await reglages(pg)
        check(r.get("rayon") == 300, "rien n'a changé en annulant")
        await b.close()
        # 5 — en voiture, un détail n'est ni annoncé « à venir » ni affiché
        b, pg = await ouvrir(p, LIEUX, {"deplacement": "voiture", "detailsMuets": True, "rayon": 300, "pointDeVue": "aucun", "accueil": False, "proposerSuite": False})
        await pg.get_by_role("radio", name="Simulation").click(); await pg.get_by_role("button", name="Départ").click()
        await pg.wait_for_timeout(9000)
        tts = await pg.evaluate("() => window.__tts")
        check(not any("lavoir" in t.lower() for t in tts), f"le lavoir n'est jamais nommé : {tts}")
        await b.close()
asyncio.run(main())
