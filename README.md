# UNLEASH THE FLAVOR

Landing page conceitual e cinematográfica de 5 sabores de energético. Usa Three.js, GSAP (ScrollTrigger, SplitText e ScrambleText) e Lenis. Foi pensada para gravação de tela vertical (Reels, 9:16).

> Projeto conceitual de portfólio, sem afiliação com a Monster Energy. As marcas e imagens pertencem aos seus donos.

## Rodar localmente

```bash
npm install
npm run dev        # http://localhost:5173  (com --host, abre também no celular pela rede)
npm run build      # gera /dist
npm run preview    # serve o /dist
```

## Estrutura

```
index.html
css/style.css        design system (tokens, camadas, mobile-first)
js/data.js           FONTE ÚNICA: sabores, cores, textos, stats, quiz, links
js/main.js           preloader, intro, Lenis + ScrollTrigger, troca de sabor, tema, modo gravação
js/scene.js          Three.js: lata 3D, luzes de recorte, partículas, explosão de gotas, snapshots
js/claw.js           rasgo de 3 garras (canvas 2D)
js/cards.js          cartas: tilt 3D, holográfico, flip com ficha técnica
js/quiz.js           quiz "Qual Monster é você?"
js/cursor.js         cursor custom + botões magnéticos (só desktop)
js/sound.js          áudio sintetizado via WebAudio (sem arquivos)
public/assets/
  ref/               5 fotos de referência (usadas nas cartas)
  cans/              latas recortadas (PNG transparente)
  tex/               rótulos "desenrolados" para o 3D, normal map de condensação, grain
  hero/              hero-loop.mp4 + poster
  flavors/<slug>/    bg-loop.mp4, poster.jpg, splash.jpg (gerados no Higgsfield)
```

## Adicionar ou trocar um sabor

1. Copie um objeto em `js/data.js` → `FLAVORS` e troque `slug`, `name`, `num`, `accent`/`accent2`, `body` (cor lisa do ombro da lata), `particles` (`ice`, `mango`, `watermelon` ou `citrus`), os textos e os stats.
2. Coloque os arquivos:
   - `public/assets/tex/label-<slug>.jpg`: rótulo em 2048×1024, com a frente da lata centralizada (u = 0.5)
   - `public/assets/ref/<slug>.jpg`: foto da carta
   - `public/assets/flavors/<slug>/bg-loop.mp4`, `poster.jpg` e `splash.jpg`
   - opcional: `public/assets/cans/<slug>.png` (recorte usado até o snapshot 3D ficar pronto)
3. Se quiser que o sabor apareça no quiz, some pontos para o `slug` nas opções de `QUIZ`.

O seletor lateral, as cartas, o CTA e a cena 3D se ajustam sozinhos.

**Antes de publicar:**
- troque o número do WhatsApp em `CONFIG.whatsapp` (hoje está com um placeholder: `5500000000000`);
- confira kcal, açúcar e cafeína de cada sabor (`nutrition`). Os valores atuais são aproximados.

## Gravar o Reels (`?record=1`)

Abra `http://localhost:5173/?record=1` no celular (ou no DevTools em 390×844).

- Esconde o cursor, a scrollbar e a UI do preloader. A tela fica preta até tudo carregar e o primeiro frame já é o rasgo neon.
- O Lenis fica mais lento e suave, sem tremer.
- O som trava ligado: o primeiro toque na tela já ativa o áudio.

Roteiro sugerido (cerca de 20 s):
1. Do frame 0 até 3 s: rasgo, queda da lata e título.
2. Role devagar pelos 5 sabores. Cada sabor ocupa uma tela, com giro, rasgo, troca de cor e vídeo.
3. Passe o dedo nas cartas e vire uma.
4. Responda o quiz para a lata explodir na tela.
5. Termine no CTA: "Comenta o número 👇".

## Performance e compatibilidade

- O rótulo usa `MeshPhongMaterial`, e as partes metálicas e o gelo usam matcap. Não há PMREM nem HDRI. Em GPUs integradas no Windows (ANGLE/D3D11), os shaders Physical/Standard + environment levavam vários segundos para compilar e congelavam a aba.
- O brilho do rasgo é feito em camadas, sem `shadowBlur`, porque no canvas 2D o blur roda na CPU.
- O render do WebGL e os vídeos pausam quando as seções sólidas cobrem a cena. Os vídeos fazem lazy load e só o ativo toca.
- Os snapshots PNG das latas (quiz e CTA) são gerados depois da intro, um por frame.
- iOS: vídeos `muted playsinline loop`, `svh` no lugar de `100vh` e permissão do giroscópio pedida no primeiro toque.
- `prefers-reduced-motion`: sem giro no scrub, sem tilt, shake ou rasgo. Ficam só os fades.

## Prompts usados no Higgsfield

Todos geram **só atmosfera**, sem lata, logo ou texto. As latas vêm das fotos e do modelo 3D.
Vídeos: modelo `seedance_2_6`, 9:16, 5 s. Depois foram cortados para 4 s com crossfade final→início (loop perfeito, H.264 CRF 27, 720p).
Splashes: modelo `nano_banana_3`, 9:16.

### bg-loop.mp4

| Sabor | Prompt |
|---|---|
| Zero Ultra | Seamless loop, locked-off static camera. Crystal-clear ice cubes slowly rotating and drifting in mid-air against a near-black deep navy background, tiny frozen water droplets suspended, thin cold mist curling at the bottom. Dramatic icy-blue rim light from behind, high contrast, high-speed shutter product photography look, ultra slow motion. No text, no logos, no cans, no bottles. |
| Mango Loco | Seamless loop, locked-off static camera. Ripe mangoes, passion fruit halves and tropical fruit pieces falling slowly in ultra slow motion through a vibrant saturated azure-blue background, water droplets glistening on the fruit skins, a few juice drops floating. Bright sunny key light with warm rim light, high contrast commercial product photography. No text, no logos, no cans, no bottles. |
| Ultra Watermelon | Seamless loop, locked-off static camera. Watermelon slices bursting apart in ultra slow motion, red juice droplets and seeds exploding outward and floating, against a deep intense crimson-red background fading to dark at the edges. Dramatic rim light, frozen splash, high-speed shutter, high contrast product photography. No text, no logos, no cans, no bottles. |
| Pipeline Punch | Seamless loop, locked-off static camera. Frosted ice cubes tinted pink and frozen raspberries with carbonation bubbles rising slowly upward, soft pink fog, against a rich magenta-to-dark background. Dramatic pink rim light, condensation droplets, high contrast product photography, ultra slow motion. No text, no logos, no cans, no bottles. |
| Ultra Fiesta | Seamless loop, locked-off static camera. Halved oranges, lime wedges and mango cubes splitting apart with citrus juice splashes frozen in ultra slow motion, crushed ice sparkling, against a warm saturated orange background with darker vignette edges. Hot rim light, high-speed shutter, high contrast product photography. No text, no logos, no cans, no bottles. |
| **hero-loop** | Seamless loop, locked-off static camera. Total darkness, pure black background. Neon lime-green liquid splashes erupting slowly in ultra slow motion with glowing green droplets and condensation beads suspended in the air, catching a sharp green rim light. Moody, high contrast, cinematic. No text, no logos, no cans, no bottles. |

### splash.jpg (atrás da lata, `mix-blend-mode: screen`)

Base: *A single crown-shaped liquid splash of **[LÍQUIDO]**, frozen mid-air, centered, on a pure solid black background, dramatic rim light, high-speed photography, nothing else in frame, no text, no can, no bottle.*

| Sabor | [LÍQUIDO] |
|---|---|
| Zero Ultra | clear icy-blue water with ice shards |
| Mango Loco | bright orange-yellow mango juice with a few droplets |
| Ultra Watermelon | deep red watermelon juice with droplets |
| Pipeline Punch | hot pink punch juice with droplets |
| Ultra Fiesta | turquoise-teal liquid mixed with orange citrus droplets |

### Gerados por código (sem IA)

- `tex/label-*.jpg`: a foto frontal da lata foi "desenrolada" em cilindro (correção de arco-seno) e duplicada em 360°. Fotos-base: `public/assets/cans/*.png`.
- `tex/condensation-normal.jpg`: gotas viram um height map, que vira um normal map tileável.
- `tex/grain.png`: ruído monocromático.
- Rasgo de garras, matcaps e sprites de fruta: desenhados em canvas no runtime.
