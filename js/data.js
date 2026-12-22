/**
 * FONTE ÚNICA DE DADOS
 * Toda a UI (sabores, cartas, quiz, CTA) e o 3D leem daqui.
 * Para adicionar um sabor: copie um objeto, troque slug/cores/textos
 * e coloque os arquivos em public/assets/flavors/<slug>/ + public/assets/tex/label-<slug>.jpg
 *
 * Caminhos são RELATIVOS (sem "/" inicial) para funcionar em qualquer subpasta (GitHub Pages etc).
 */

export const CONFIG = {
  instagram: 'https://instagram.com/mxtheus.tech',
  handle: '@mxtheus.tech',
  // TROCAR: coloque seu número com DDI+DDD, só dígitos (ex.: 5511999999999)
  whatsapp: 'https://wa.me/5500000000000?text=' +
    encodeURIComponent('Vi o projeto Monster no Instagram e quero um site assim!'),
  heroVideo: 'assets/hero/hero-loop.mp4',
  heroPoster: 'assets/hero/poster.jpg',
  normalMap: 'assets/tex/condensation-normal.jpg',
  // Lata do HERO (abertura): a Monster original (também é o sabor 01).
  hero: {
    label: 'assets/tex/label-original.jpg',
    body: '#0e0f11',      // ombro preto
    accent: '#7CFF00',    // luzes de recorte verde-neon
    accent2: '#7CFF00',
  },
};

const f = (slug) => ({
  // recorte PNG usado enquanto a lata 3D ainda não foi fotografada (snapshot)
  can: `assets/cans/${slug}.png`,
  label: `assets/tex/label-${slug}.jpg`,
  ref: `assets/ref/${slug}.jpg`,
  video: `assets/flavors/${slug}/bg-loop.mp4`,
  poster: `assets/flavors/${slug}/poster.jpg`,
  splash: `assets/flavors/${slug}/splash.jpg`,
});

export const FLAVORS = [
  {
    // O clássico: também é a lata do hero (abertura)
    slug: 'original',
    num: '01',
    name: 'Monster Energy',
    line: 'O ORIGINAL',
    accent: '#7CFF00',
    body: '#0e0f11',
    accent2: '#3DDC00',
    particles: 'ice',
    tint: '#b8ff8c',
    phrase: 'A garra verde que começou tudo. Clássico, intenso, sem frescura.',
    stats: { sweet: 70, fresh: 60, intensity: 92 },
    notes: ['Cítrico', 'Taurina', 'Final doce'],
    nutrition: { kcal: '≈210', sugar: '≈54 g', caffeine: '≈150 mg' },
    lore: 'Unleash the beast.',
    ...f('original'),
    // reaproveita o loop neon do hero como fundo
    video: 'assets/hero/hero-loop.mp4',
    poster: 'assets/hero/poster.jpg',
  },
  {
    slug: 'zero-ultra',
    num: '02',
    name: 'Zero Ultra',
    line: 'ZERO SUGAR',
    accent: '#CFE8FF',
    body: '#e4e6ea',             // cor lisa do ombro da lata (fundo do rótulo)
    accent2: '#6FA8FF',          // cor de apoio (luz de recorte / brilho)
    particles: 'ice',            // 'ice' | 'mango' | 'watermelon' | 'citrus'
    tint: '#d9ecff',             // tom das partículas
    phrase: 'Gelo puro na veia. Leve, seco e sem açúcar nenhum.',
    stats: { sweet: 18, fresh: 96, intensity: 62 },
    notes: ['Cítrico leve', 'Final seco', 'Gás fino'],
    nutrition: { kcal: '≈10', sugar: '0 g', caffeine: '≈150 mg' },
    lore: 'O branco que não pede desculpa.',
    ...f('zero-ultra'),
  },
  {
    slug: 'mango-loco',
    num: '03',
    name: 'Mango Loco',
    line: 'JUICE',
    accent: '#1FA3FF',
    body: '#2fc4f0',
    accent2: '#FFB21F',
    particles: 'mango',
    tint: '#ffb84d',
    phrase: 'Manga, maracujá e caos tropical. Carnaval dentro da lata.',
    stats: { sweet: 84, fresh: 58, intensity: 78 },
    notes: ['Manga madura', 'Maracujá', 'Goiaba'],
    nutrition: { kcal: '≈220', sugar: '≈52 g', caffeine: '≈150 mg' },
    lore: 'Día de los Muertos em cada gole.',
    ...f('mango-loco'),
  },
  {
    slug: 'watermelon',
    num: '04',
    name: 'Ultra Watermelon',
    line: 'ULTRA',
    accent: '#E8202E',
    body: '#e04a55',
    accent2: '#5BE36B',
    particles: 'watermelon',
    tint: '#ff3b4a',
    phrase: 'Melancia gelada explodindo. Zero açúcar, cem por cento verão.',
    stats: { sweet: 46, fresh: 88, intensity: 70 },
    notes: ['Melancia', 'Toque de kiwi', 'Final limpo'],
    nutrition: { kcal: '≈10', sugar: '0 g', caffeine: '≈150 mg' },
    lore: 'Fogos de artifício em vermelho.',
    ...f('watermelon'),
  },
  {
    slug: 'pipeline-punch',
    num: '05',
    name: 'Pipeline Punch',
    line: 'JUICE',
    accent: '#FF4FA3',
    body: '#f9768f',
    accent2: '#FF9FCB',
    particles: 'ice',
    tint: '#ffb3d6',
    phrase: 'Maracujá, laranja e goiaba. Doce, rosa e direto na onda.',
    stats: { sweet: 90, fresh: 64, intensity: 74 },
    notes: ['Maracujá', 'Laranja', 'Goiaba'],
    nutrition: { kcal: '≈210', sugar: '≈50 g', caffeine: '≈150 mg' },
    lore: 'Nascido no North Shore.',
    ...f('pipeline-punch'),
  },
  {
    slug: 'ultra-fiesta',
    num: '06',
    name: 'Ultra Fiesta',
    line: 'ZERO SUGAR',
    accent: '#2DD4C4',
    body: '#20b3bb',
    accent2: '#FF8A1F',
    particles: 'citrus',
    tint: '#ff9a3a',
    phrase: 'Manga com limão e cempasúchil. Festa cítrica, zero açúcar.',
    stats: { sweet: 52, fresh: 82, intensity: 76 },
    notes: ['Manga', 'Limão', 'Laranja'],
    nutrition: { kcal: '≈10', sugar: '0 g', caffeine: '≈150 mg' },
    lore: 'Fiesta sem ressaca de açúcar.',
    ...f('ultra-fiesta'),
  },
];

/**
 * COLEÇÃO (carrossel da 1ª seção) — recortes da foto real da coleção.
 * Imagens em public/assets/collection/<slug>.webp (fundo transparente).
 */
// desc/notes: textos curtos do painel de destaque (editáveis à vontade)
export const COLLECTION = [
  { slug: 'original', name: 'Monster Energy', tag: 'O CLÁSSICO', color: '#7CFF00',
    desc: 'A garra verde que começou tudo. Doce na medida, cítrico no fundo e aquela energia que virou lenda.',
    notes: ['Cítrico', 'Doce', 'Intenso'] },
  { slug: 'ultra-paradise', name: 'Ultra Paradise', tag: 'ZERO AÇÚCAR', color: '#A6E22E',
    desc: 'Kiwi, pepino e um toque de lima num verde gelado. Leve, refrescante e sem açúcar.',
    notes: ['Kiwi', 'Pepino', 'Lima'] },
  { slug: 'pipeline-punch', name: 'Pipeline Punch', tag: 'JUICE', color: '#FF4FA3',
    desc: 'Maracujá, laranja e goiaba. Doce, rosa e com espírito de surf no Havaí.',
    notes: ['Maracujá', 'Laranja', 'Goiaba'] },
  { slug: 'khaotic', name: 'Khaotic', tag: 'JUICE // TROPICAL ORANGE', color: '#FF9A1F',
    desc: 'Laranja tropical intensa com suco de verdade. Caótico do jeito certo.',
    notes: ['Laranja', 'Tropical', 'Suco'] },
  { slug: 'absolutely-zero', name: 'Absolutely Zero', tag: 'ZERO AÇÚCAR', color: '#2F8CFF',
    desc: 'A pegada do clássico, só que sem açúcar. Azul-gelo, seco e direto ao ponto.',
    notes: ['Cítrico', 'Seco', 'Zero açúcar'] },
  { slug: 'ultra-fiesta', name: 'Ultra Fiesta', tag: 'ZERO AÇÚCAR // MANGO', color: '#2DD4C4',
    desc: 'Manga com um toque de limão. Uma festa mexicana dentro da lata, sem açúcar.',
    notes: ['Manga', 'Limão', 'Zero açúcar'] },
  { slug: 'pacific-punch', name: 'Pacific Punch', tag: 'JUICE', color: '#F2C94C',
    desc: 'Ponche de frutas tropicais com fundo cítrico. Dourado, doce e com cara de verão.',
    notes: ['Frutas tropicais', 'Cítrico', 'Doce'] },
  { slug: 'watermelon', name: 'Ultra Watermelon', tag: 'ZERO AÇÚCAR', color: '#E8202E',
    desc: 'Melancia suculenta e gelada, com fogos de artifício no rótulo. Zero açúcar, cem por cento verão.',
    notes: ['Melancia', 'Refrescante', 'Zero açúcar'] },
  { slug: 'mango-loco', name: 'Mango Loco', tag: 'JUICE', color: '#1FA3FF',
    desc: 'Manga, maracujá e goiaba com a alma do Día de los Muertos. Carnaval tropical em lata.',
    notes: ['Manga', 'Maracujá', 'Goiaba'] },
  { slug: 'ultra-white', name: 'Zero Ultra', tag: 'ZERO SUGAR', color: '#CFE8FF',
    desc: 'O branco que todo mundo conhece: cítrico leve, final seco e zero açúcar.',
    notes: ['Cítrico leve', 'Seco', 'Zero açúcar'] },
].map((c) => ({ ...c, img: `assets/collection/${c.slug}.webp` }));

/**
 * QUIZ — cada opção soma pontos para os slugs listados.
 * Empate: vence o que aparece primeiro em FLAVORS.
 */
export const QUIZ = [
  {
    q: 'Seu rolê ideal?',
    options: [
      { label: 'Praia', score: { 'mango-loco': 2, 'ultra-fiesta': 1 } },
      { label: 'Festa', score: { 'pipeline-punch': 2, watermelon: 1 } },
      { label: 'Academia', score: { original: 2, 'zero-ultra': 1, watermelon: 1 } },
      { label: 'Madrugada codando', score: { original: 2, 'zero-ultra': 1, 'mango-loco': 1 } },
      { label: 'Viagem', score: { 'ultra-fiesta': 2, 'pipeline-punch': 1 } },
    ],
  },
  {
    q: 'Sua vibe?',
    options: [
      { label: 'Gelado e calmo', score: { 'zero-ultra': 3 } },
      { label: 'Doce e intenso', score: { 'pipeline-punch': 2, 'mango-loco': 1 } },
      { label: 'Cítrico e elétrico', score: { 'ultra-fiesta': 2, watermelon: 1 } },
      { label: 'Tropical e caótico', score: { 'mango-loco': 2, watermelon: 1 } },
    ],
  },
  {
    q: 'Que horas você precisa de energia?',
    options: [
      { label: 'Manhã', score: { 'zero-ultra': 1, 'ultra-fiesta': 1 } },
      { label: 'Tarde', score: { watermelon: 2 } },
      { label: 'Noite', score: { original: 2, 'pipeline-punch': 1 } },
      { label: 'Sempre', score: { 'mango-loco': 2 } },
    ],
  },
];
