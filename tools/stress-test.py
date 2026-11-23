# Teste de estresse: roda o jogo em 10x clicando em tudo e acusa qualquer erro ou travamento.
# Uso: npm run build && pip install playwright && playwright install chromium
#      python tools/stress-test.py [segundos] [semente]
import asyncio, os, random, sys
from playwright.async_api import async_playwright
SECS = int(sys.argv[1]) if len(sys.argv) > 1 else 90
BTN = {"10x":(295,508),"5x":(240,508),"1x":(132,508),"+1fase":(665,470),"+10fases":(775,470),"+100":(890,470),
       "+1nivel":(665,508),"+10niveis":(775,508),"talentos":(60,468)}
NODES=[(480,200),(345,112),(435,112),(525,112),(615,112),(590,282),(700,200),(700,282),(700,364),(370,282),(260,200),(260,364),(150,364),(480,352),(480,418),(480,484)]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width":960,"height":540})
        errs=[]
        pg.on("pageerror", lambda e: errs.append(f"PAGEERROR: {e}\n{e.stack if hasattr(e,'stack') else ''}"))
        pg.on("console", lambda m: errs.append("CONSOLE: "+m.text) if m.type=="error" else None)
        await pg.goto("file://" + os.path.abspath("dist/index.html"))
        await pg.wait_for_timeout(1500)
        await pg.mouse.click(*BTN["10x"])
        random.seed(int(sys.argv[2]) if len(sys.argv)>2 else 1)
        last=-1; stalls=0; t=0
        while t < SECS:
            r=random.random()
            if r<0.15: await pg.mouse.click(*BTN[random.choice(["+1fase","+10fases","+1nivel","+100","+10niveis"])])
            elif r<0.22:
                await pg.mouse.click(*BTN["talentos"]); await pg.wait_for_timeout(100)
                for _ in range(4):
                    await pg.mouse.click(*random.choice(NODES)); await pg.mouse.click(820,515)
                await pg.mouse.click(880,25)
            await pg.wait_for_timeout(1000); t+=1
            frame = await pg.evaluate("window.__game.loop.frame")
            if frame==last: stalls+=1; print("STALL at", t, "frame", frame)
            last=frame
            if stalls>=3: break
            if errs: break
        info = await pg.evaluate("(()=>{const s=window.__game.scene.getScene('game');return {phase:s.choice.index+1+'-'+s.choice.difficulty,level:s.level,state:s.state,objs:s.children.list.length,tweens:s.tweens.getTweens().length,timers:s.time._active?.length}})()")
        print("t=",t,"info",info)
        print("\n".join(errs[:5]) or "sem erros")
        await b.close()
asyncio.run(main())
