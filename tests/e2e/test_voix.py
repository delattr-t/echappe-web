"""Voix : Julien par défaut, sans présentation ; Léa = tout en synthèse ; la suite d'un Flash ne redit pas le nom du lieu ; réglage Voix Julien/Léa."""
import asyncio, sys; sys.path.insert(0, __file__.rsplit("/", 1)[0])
from socle import *
from playwright.async_api import async_playwright
LIEUX = [LIEU(1, "Château de Rambouillet", 3, "Le grand château.")]
async def main():
    async with async_playwright() as p:
        # 1 — défaut : Julien se présente (ici R2 est injoignable : la synthèse relit les briques, on lit leur texte)
        b, pg = await ouvrir(p, LIEUX, {"deplacement": "velo", "pointDeVue": "aucun", "proposerSuite": True})
        r2 = []; pg.on("request", lambda q: r2.append(q.url) if "r2.dev" in q.url else None)
        await pg.get_by_role("radio", name="Simulation").click(); await pg.get_by_role("button", name="Départ").click(); await pg.wait_for_timeout(9000)
        tts = await pg.evaluate("() => window.__tts")
        check("Bonne route." in tts and not any("Je suis" in t for t in tts), f"bienvenue sans présentation : {tts}")
        # 3 — la suite (récit) après le flash ne redit pas « Le château de Rambouillet. »
        await pg.get_by_role("button", name="Continuer l'histoire de Château de Rambouillet").click(); await pg.wait_for_timeout(5000)
        tts = await pg.evaluate("() => window.__tts")
        check(sum(1 for t in tts if "château de Rambouillet" in t and "grand" not in t and "long" not in t) == 1, f"le nom n'est dit qu'une fois : {tts}")
        check(any("(long)" in t for t in tts), f"la suite a bien été lue : {tts}")
        await b.close()
        # 2 — Léa : tout en synthèse, aucune brique MP3 demandée
        b, pg = await ouvrir(p, LIEUX, {"deplacement": "velo", "pointDeVue": "aucun", "voixConteur": False})
        r2 = []; pg.on("request", lambda q: r2.append(q.url) if "r2.dev" in q.url else None)
        await pg.get_by_role("radio", name="Simulation").click(); await pg.get_by_role("button", name="Départ").click(); await pg.wait_for_timeout(9000)
        tts = await pg.evaluate("() => window.__tts")
        check("Bonne route." in tts and not any("Je suis" in t for t in tts), f"Léa : bienvenue sans présentation : {tts}")
        check(not r2, f"aucun MP3 demandé avec Léa : {r2[:3]}")
        # 4 — réglage Voix
        await pg.locator("nav.onglets button", has_text="Réglages").click(); await pg.wait_for_timeout(300)
        g = pg.get_by_role("radiogroup", name="Voix")
        noms = [t.split("\n")[0] for t in await g.locator("[role=radio]").all_inner_texts()]
        check(noms == ["Julien", "Léa"], f"réglage Voix : {noms}")
        check(await pg.get_by_role("radio", name="Léa").get_attribute("aria-checked") == "true", "Léa cochée")
        check(await pg.locator("#narrateur").count() == 0, "plus de champ « Nom de la voix »")
        await b.close()
asyncio.run(main())
