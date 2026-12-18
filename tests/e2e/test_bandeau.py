import asyncio, sys; sys.path.insert(0, __file__.rsplit("/", 1)[0])
from socle import *
from playwright.async_api import async_playwright
LIEUX = [LIEU(1, "Château de Rambouillet", 3, "Le grand château.")]
async def main():
    async with async_playwright() as p:
        b, pg = await ouvrir(p, LIEUX, {"deplacement": "velo", "pointDeVue": "helico", "accueil": False})
        bandeau = pg.get_by_role("button", name="Changer de sortie")
        check("Vélo · Hélico" in await bandeau.inner_text(), "bandeau Vélo · Hélico")
        await pg.get_by_role("radio", name="Simulation").click(); await pg.get_by_role("button", name="Départ").click(); await pg.wait_for_timeout(2000)
        await bandeau.click(); await pg.wait_for_timeout(300)
        check(await pg.get_by_role("heading", name="Quelle sortie ?").is_visible(), "bandeau rouvre Quelle sortie ?")
        await pg.get_by_role("radio", name="Moto").click(); await pg.wait_for_timeout(300)
        await pg.get_by_role("radio", name="Voix seule").click(); await pg.wait_for_timeout(300)
        check("Moto · Voix seule" in await pg.get_by_role("button", name="Changer de sortie").inner_text(), "bandeau mis à jour")
        check("Simulation" in await pg.get_by_role("status").inner_text(), "la sortie en cours n'est pas coupée")
        await pg.locator("nav.onglets button", has_text="Réglages").click(); await pg.wait_for_timeout(300)
        check(await pg.get_by_role("heading", name="Avancé").is_visible(), "réglages titrés Avancé")
        check(await pg.get_by_role("radiogroup", name="Point de vue du conteur").count() == 0, "plus de groupe Point de vue")
        await b.close()
asyncio.run(main())
