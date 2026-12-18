import asyncio, sys; sys.path.insert(0, __file__.rsplit("/", 1)[0])
from socle import *
from playwright.async_api import async_playwright
LIEUX = [LIEU(1, "Château de Rambouillet", 3, "Le grand château."), LIEU(2, "Lavoir de Rambouillet", 1, "Le petit lavoir.")]
async def main():
    async with async_playwright() as p:
        b, pg = await ouvrir(p, LIEUX, {"rayon": 300, "pointDeVue": "velo", "accueil": False}, URL + "?test=1")
        await pg.evaluate("() => window.__echappee.choisirDeplacement('voiture')")
        r = await reglages(pg)
        check(r.get("deplacement") == "voiture" and r.get("rayon") == 900 and r.get("pointDeVue") == "aucun" and r.get("detailsMuets") is True, f"préréglage voiture posé : {r}")
        await pg.reload(); await pg.wait_for_timeout(800)  # déplacement mémorisé : l'appli s'ouvre directement sur la carte
        await pg.get_by_role("radio", name="Simulation").click(); await pg.get_by_role("button", name="Départ").click()
        await pg.wait_for_timeout(9000)
        tts = await pg.evaluate("() => window.__tts")
        check(any("grand château" in t for t in tts) and not any("petit lavoir" in t for t in tts), f"en voiture, le détail est muet : {tts}")
        await pg.evaluate("() => window.__echappee.choisirDeplacement('velo')")
        r = await reglages(pg)
        check(r.get("rayon") == 450 and r.get("deplacement") == "velo", f"re-choix vélo réécrit le rayon : {r}")
        await b.close()
asyncio.run(main())
