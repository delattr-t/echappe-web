"""Vu par un utilisateur : pas de simulation, GPS réel, et refus de localisation expliqué."""
import asyncio, sys; sys.path.insert(0, __file__.rsplit("/", 1)[0])
from socle import *
from playwright.async_api import async_playwright
REGL = {"deplacement": "velo", "pointDeVue": "aucun", "accueil": False}
async def main():
    async with async_playwright() as p:
        l = LIEU(1, "Château de Rambouillet", 3, "Le grand château.")
        b, pg = await ouvrir(p, [l], REGL, "http://localhost:3123/")
        check("simulation" not in (await pg.locator("body").inner_text()).lower(), "aucune mention de la simulation")
        # Chromium sans permission accordée : la localisation est refusée
        await pg.get_by_role("button", name="Départ").click(); await pg.wait_for_timeout(1500)
        check("Autorisez la localisation" in await pg.locator(".alerte").inner_text() and await pg.get_by_role("button", name="Départ").is_visible(), "refus : explication et bouton Départ")
        await pg.context.grant_permissions(["geolocation"]); await pg.context.set_geolocation({"latitude": 48.5297, "longitude": 2.0116})
        await pg.get_by_role("button", name="Départ").click(); await pg.wait_for_timeout(5000)
        tts = await pg.evaluate("() => window.__tts")
        check(any("grand château" in t for t in tts), f"après autorisation, le récit part au GPS : {tts}")
        check(await pg.locator(".alerte").count() == 0, "le message de refus a disparu")
        await b.close()
asyncio.run(main())
