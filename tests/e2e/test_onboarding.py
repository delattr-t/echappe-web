import asyncio, sys; sys.path.insert(0, __file__.rsplit("/", 1)[0])
from socle import *
from playwright.async_api import async_playwright
LIEUX = [LIEU(1, "Château de Rambouillet", 3, "Le grand château.")]
async def radios(pg): return await pg.locator("[role=radio]").all_inner_texts()
async def main():
    async with async_playwright() as p:
        b, pg = await ouvrir(p, LIEUX)
        await pg.evaluate("() => localStorage.clear()"); await pg.reload(); await pg.wait_for_timeout(800)
        check(await pg.get_by_role("heading", name="Quelle sortie ?").is_visible(), "premier lancement : Quelle sortie ?")
        check(await pg.locator("nav.onglets").count() == 0, "onglets masqués pendant le choix")
        await pg.get_by_role("radio", name="Voiture").click(); await pg.wait_for_timeout(300)
        check(await pg.get_by_role("heading", name="Qui te raconte ?").is_visible(), "puis Qui te raconte ?")
        noms = [t.split("\n")[0] for t in await radios(pg)]
        check(noms == ["Voix seule", "Hélico"], f"conteurs en voiture : {noms}")
        await pg.get_by_role("radio", name="Hélico").click(); await pg.wait_for_timeout(300)
        check(await pg.get_by_role("heading", name="Quelle sortie ?").count() == 0, "retour à l'appli")
        check("Route" in await pg.locator("nav.onglets button[aria-current=page]").inner_text(), "onglet Route actif")
        r = await reglages(pg)
        check(r.get("deplacement") == "voiture" and r.get("pointDeVue") == "helico", f"mémorisé : {r}")
        await pg.reload(); await pg.wait_for_timeout(800)
        check(await pg.get_by_role("heading", name="Quelle sortie ?").count() == 0, "relance : carte directe")
        await pg.evaluate("() => localStorage.setItem('echappee.reglages', JSON.stringify({pointDeVue:'velo'}))"); await pg.reload(); await pg.wait_for_timeout(800)
        check(await pg.get_by_role("heading", name="Quelle sortie ?").is_visible(), "ancien utilisateur : écran 1 une fois")
        await pg.get_by_role("radio", name="Vélo").click(); await pg.wait_for_timeout(300)
        noms = [t.split("\n")[0] for t in await radios(pg)]
        check(noms == ["Voix seule", "Hélico", "Moto", "Dans la roue"], f"conteurs à vélo : {noms}")
        check(await pg.get_by_role("radio", name="Dans la roue").get_attribute("aria-checked") == "true", "Dans la roue reste coché")
        await b.close()
asyncio.run(main())
