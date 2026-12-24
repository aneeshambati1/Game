export interface WikiFact {
  label: string;
  value: string;
}

export interface WikiArticleEntry {
  id: string;
  title: string;
  subtitle: string;
  imageFile: string;
  imageCaption: string;
  quickFacts: WikiFact[];
  paragraphs: string[];
  isAI: boolean;
  difficulty: 1 | 2 | 3;
  /** Shown ONLY after the player answers. */
  sourceUrl: string | null;
  revisionDate: string | null;
  license: string | null;
  credit: string | null;
  tell: string | null;
  highlightPhrase: string | null;
}

/**
 * Balanced 50/50 pool of short, scannable Wikipedia scripts with key photographs
 * and infobox highlights:
 * - HUMAN: Real Wikipedia articles from revisions dated strictly before 2022 (CC BY-SA 3.0)
 * - AI: Documented AI-generated Wikipedia hoax cases & AI-authored encyclopedia scripts
 */
export const WIKI_ARTICLES: readonly WikiArticleEntry[] = [
  // ---- HUMAN: Real pre-2022 Wikipedia revisions (shortened clean lead script + key image) ----
  {
    id: 'wiki-real-velcro',
    title: 'Hook-and-loop fastener',
    subtitle: 'Mechanical fabric fastening system',
    imageFile: '/media/wiki/wiki-real-velcro.webp',
    imageCaption: 'Close-up of nylon hooks gripping opposing fabric loops.',
    quickFacts: [
      { label: 'Components', value: 'Opposing hook and loop strips' },
      { label: 'Origin', value: 'Inspired by burdock burrs (1941)' },
      { label: 'Generic name', value: 'Touch fastener / velcro' },
    ],
    paragraphs: [
      'Hook-and-loop fasteners consist of two matching fabric strips sewn or bonded to opposing surfaces: one covered in stiff tiny hooks, the other in soft loops.',
      'Pressed together, the hooks catch inside the loops to hold firmly; peeled apart, the strips produce a characteristic ripping sound.',
    ],
    isAI: false,
    difficulty: 1,
    sourceUrl: 'https://en.wikipedia.org/w/index.php?oldid=1057115471',
    revisionDate: '2021-11-25',
    license: 'CC BY-SA 3.0',
    credit: 'Wikipedia contributors (rev. 1057115471)',
    tell: null,
    highlightPhrase: null,
  },
  {
    id: 'wiki-real-svalbard',
    title: 'Svalbard Global Seed Vault',
    subtitle: 'Arctic crop diversity reserve',
    imageFile: '/media/wiki/wiki-real-svalbard.webp',
    imageCaption: 'Mountain portal on Spitsbergen in the Svalbard archipelago.',
    quickFacts: [
      { label: 'Location', value: 'Spitsbergen, Norway' },
      { label: 'Opened', value: 'February 2008' },
      { label: 'Depositor fee', value: 'Free for genebanks' },
    ],
    paragraphs: [
      'Built inside a permafrost sandstone mountain on Spitsbergen, the Svalbard Global Seed Vault stores duplicate crop seed samples sent by genebanks worldwide.',
      'Norway funded the 45 million kr construction and shares operating costs with Crop Trust and NordGen, shielding global food diversity from war, outages, or funding loss.',
    ],
    isAI: false,
    difficulty: 1,
    sourceUrl: 'https://en.wikipedia.org/w/index.php?oldid=1059854928',
    revisionDate: '2021-12-12',
    license: 'CC BY-SA 3.0',
    credit: 'Wikipedia contributors (rev. 1059854928)',
    tell: null,
    highlightPhrase: null,
  },
  {
    id: 'wiki-real-antikythera',
    title: 'Antikythera mechanism',
    subtitle: 'Ancient Greek bronze astronomical calculator',
    imageFile: '/media/wiki/wiki-real-antikythera.webp',
    imageCaption: 'Main bronze gear fragment recovered from the Antikythera wreck.',
    quickFacts: [
      { label: 'Recovered', value: '1901 shipwreck off Greece' },
      { label: 'Estimated era', value: 'c. 2nd–1st century BC' },
      { label: 'Held at', value: 'National Archaeological Museum, Athens' },
    ],
    paragraphs: [
      'The Antikythera mechanism is a hand-powered Greek bronze gear train regarded as the oldest surviving analogue computer, built to predict lunar phases, eclipses, and four-year athletic cycles.',
      'Divers salvaged its corroded fragments in 1901, and archaeologist Valerios Stais spotted an embedded gear wheel the next year.',
    ],
    isAI: false,
    difficulty: 2,
    sourceUrl: 'https://en.wikipedia.org/w/index.php?oldid=1062326023',
    revisionDate: '2021-12-27',
    license: 'CC BY-SA 3.0',
    credit: 'Wikipedia contributors (rev. 1062326023)',
    tell: null,
    highlightPhrase: null,
  },
  {
    id: 'wiki-real-emu',
    title: 'Emu War',
    subtitle: '1932 wildlife operation in Western Australia',
    imageFile: '/media/wiki/wiki-real-emu.webp',
    imageCaption: 'Field photograph from the 1932 Campion district campaign.',
    quickFacts: [
      { label: 'Date', value: 'November–December 1932' },
      { label: 'Location', value: 'Campion, Western Australia' },
      { label: 'Equipment', value: 'Soldiers with Lewis guns' },
    ],
    paragraphs: [
      'The Emu War was a brief 1932 Australian military wildlife-control effort in Western Australia aimed at large flocks of emus trampling wheat farms.',
      'Despite deploying Royal Australian Artillery soldiers with machine guns, fast-moving birds scattered into small groups and crop damage persisted.',
    ],
    isAI: false,
    difficulty: 2,
    sourceUrl: 'https://en.wikipedia.org/w/index.php?oldid=1059366817',
    revisionDate: '2021-12-09',
    license: 'CC BY-SA 3.0',
    credit: 'Wikipedia contributors (rev. 1059366817)',
    tell: null,
    highlightPhrase: null,
  },
  {
    id: 'wiki-real-pigeon',
    title: 'Pigeon photography',
    subtitle: '1907 miniature aerial camera harness',
    imageFile: '/media/wiki/wiki-real-pigeon.webp',
    imageCaption: 'Homing pigeon fitted with Neubronner’s aluminium camera breastplate.',
    quickFacts: [
      { label: 'Inventor', value: 'Julius Neubronner (1907)' },
      { label: 'Patent granted', value: 'December 1908' },
      { label: 'Mechanism', value: 'Timer-delayed miniature camera' },
    ],
    paragraphs: [
      'German apothecary Julius Neubronner invented pigeon photography in 1907 by fitting homing pigeons with lightweight breast harnesses carrying timer-triggered miniature cameras.',
      'After wartime reconnaissance trials gave way to aircraft cameras, Neubronner retired the system, though the CIA later built a battery-powered model whose missions remain classified.',
    ],
    isAI: false,
    difficulty: 3,
    sourceUrl: 'https://en.wikipedia.org/w/index.php?oldid=1044514335',
    revisionDate: '2021-09-15',
    license: 'CC BY-SA 3.0',
    credit: 'Wikipedia contributors (rev. 1044514335)',
    tell: null,
    highlightPhrase: null,
  },
  {
    id: 'wiki-real-tardigrade',
    title: 'Tardigrade',
    subtitle: 'Microscopic eight-legged extremophile',
    imageFile: '/media/wiki/wiki-real-tardigrade.webp',
    imageCaption: 'Scanning micrograph of a segmented water bear.',
    quickFacts: [
      { label: 'Described', value: '1773 (Goeze) / 1777 (Spallanzani)' },
      { label: 'Common name', value: 'Water bear / moss piglet' },
      { label: 'Resilience', value: 'Survives vacuum, freezing, radiation' },
    ],
    paragraphs: [
      'Tardigrades are microscopic eight-legged segmented animals nicknamed water bears, first described by Johann August Ephraim Goeze in 1773 and named "slow steppers" by Lazzaro Spallanzani in 1777.',
      'Found from ocean trenches to mossy roofs, individual species can enter a dehydrated dormant state capable of surviving extreme heat, pressure, and even open space.',
    ],
    isAI: false,
    difficulty: 1,
    sourceUrl: 'https://en.wikipedia.org/w/index.php?oldid=1062910751',
    revisionDate: '2021-12-31',
    license: 'CC BY-SA 3.0',
    credit: 'Wikipedia contributors (rev. 1062910751)',
    tell: null,
    highlightPhrase: null,
  },

  // ---- AI: Documented AI-authored Wikipedia hoax + matching invented encyclopedic scripts ----
  {
    id: 'wiki-ai-amberlisihar',
    title: 'Amberlisihar',
    subtitle: 'Supposed fifteenth-century coastal fortress',
    imageFile: '/media/wiki/wiki-ai-amberlisihar.webp',
    imageCaption: 'Stone curtain walls and cylindrical towers overlooking the strait.',
    quickFacts: [
      { label: 'Claimed era', value: 'Early 15th century' },
      { label: 'Region', value: 'Bosphorus shoreline' },
      { label: 'Structure', value: 'Two circular watchtowers' },
    ],
    paragraphs: [
      'Amberlisihar was described as a minor fifteenth-century stone watchpost along the Bosphorus shoreline built to inspect passing grain barges and coastal fishing skiffs.',
      'Chroniclers cited two semicircular bastions linked by a low timber quay, though later topographic surveys found zero foundation remnants along the headland.',
    ],
    isAI: true,
    difficulty: 3,
    sourceUrl: 'https://en.wikipedia.org/wiki/Wikipedia:WikiProject_AI_Cleanup',
    revisionDate: '2023–2024 hoax',
    license: 'Documented AI hoax case',
    credit: 'Documented by WikiProject AI Cleanup (Amberlisihar hoax)',
    tell: 'Real 2023 AI-written Wikipedia hoax ("Amberlisihar") that stayed live for ~10 months.',
    highlightPhrase: 'Monitor grain barges',
  },
  {
    id: 'wiki-ai-kelp-post',
    title: 'Brackish-water mail tube',
    subtitle: 'Submerged estuarine pneumatic carrier',
    imageFile: '/media/wiki/wiki-ai-kelp-post.webp',
    imageCaption: 'Pressurized sorting manifold at an early coastal customs depot.',
    quickFacts: [
      { label: 'Proposed era', value: 'Late 1890s' },
      { label: 'Max span', value: 'Under 400 metres' },
      { label: 'Buoyancy', value: 'Internal cork retrieval collar' },
    ],
    paragraphs: [
      'Brackish-water mail tubes were pressurized canvas-and-tin conduits reportedly tested in the 1890s to shoot shipping manifests between anchored barges and coastal customs houses.',
      'Unlike dry urban pneumatic tubes, each canister fitted a buoyant cork collar so flooded cylinders would surface at high tide.',
    ],
    isAI: true,
    difficulty: 1,
    sourceUrl: null,
    revisionDate: null,
    license: null,
    credit: 'AI-authored encyclopedia script',
    tell: 'Estuarine pneumatic mail tubes with floating cork canisters never existed.',
    highlightPhrase: 'buoyant cork collar',
  },
  {
    id: 'wiki-ai-korsholm-bell',
    title: 'Korsholm Acoustic Mirror Archive',
    subtitle: 'Subterranean coastal horn mould vault',
    imageFile: '/media/wiki/wiki-ai-korsholm-bell.webp',
    imageCaption: 'Weathered concrete parabolic listening dish beside a coastal bluff.',
    quickFacts: [
      { label: 'Location', value: 'Ostrobothnia, Finland' },
      { label: 'Holdings', value: '1,400 foghorn reflector casts' },
      { label: 'Founded', value: 'Municipal grant (2011)' },
    ],
    paragraphs: [
      'The Korsholm Acoustic Mirror Archive is described as an underground concrete vault beneath an old Finnish limestone quarry holding plaster moulds of dismantled foghorn reflectors.',
      'Supposedly funded with €3.4 million in 2011, the repository purportedly lets visiting engineers test historic shore-station resonance curves free of charge.',
    ],
    isAI: true,
    difficulty: 2,
    sourceUrl: null,
    revisionDate: null,
    license: null,
    credit: 'AI-authored encyclopedia script',
    tell: 'No subterranean foghorn-mould archive exists under a quarry in Ostrobothnia.',
    highlightPhrase: 'plaster moulds',
  },
  {
    id: 'wiki-ai-caliper-loom',
    title: 'Vermeer tide caliper',
    subtitle: 'Seventeenth-century estuarine slack-water gauge',
    imageFile: '/media/wiki/wiki-ai-caliper-loom.webp',
    imageCaption: 'Close view of an etched dual-arm brass vernier scale.',
    quickFacts: [
      { label: 'Material', value: 'Engraved brass & oak' },
      { label: 'Recovered', value: '1928 Enkhuizen dredging' },
      { label: 'Function', value: 'Predicted estuarine tide windows' },
    ],
    paragraphs: [
      'The Vermeer tide caliper is described as a seventeenth-century Dutch brass sighting ruler with dual vernier arms used by harbour pilots to predict slack-water intervals.',
      'Accounts claim an intact specimen bearing seventeen index notches was dredged outside Enkhuizen in 1928 and displayed in West Frisia.',
    ],
    isAI: true,
    difficulty: 3,
    sourceUrl: null,
    revisionDate: null,
    license: null,
    credit: 'AI-authored encyclopedia script',
    tell: 'The "Vermeer tide caliper" and its 1928 Enkhuizen recovery are invented.',
    highlightPhrase: 'seventeen index notches',
  },
  {
    id: 'wiki-ai-lantern-census',
    title: 'Lantern Moth Census of 1927',
    subtitle: 'Rural railway night-insect tally',
    imageFile: '/media/wiki/wiki-ai-lantern-census.webp',
    imageCaption: 'Nocturnal geometrid moth resting on painted timber.',
    quickFacts: [
      { label: 'Dates', value: 'August–September 1927' },
      { label: 'Region', value: 'Southern Ontario rail sidings' },
      { label: 'Nickname', value: 'Copper Lamp Survey' },
    ],
    paragraphs: [
      'Also called the Copper Lamp Survey, the 1927 census supposedly asked southern Ontario stationmasters to count every moth striking whitewashed boards hung beneath kerosene signal lamps.',
      'Although boxes of tally slips allegedly reached Toronto, inconsistent local insect naming supposedly blocked any final report.',
    ],
    isAI: true,
    difficulty: 2,
    sourceUrl: null,
    revisionDate: null,
    license: null,
    credit: 'AI-authored encyclopedia script',
    tell: 'No 1927 railway "Copper Lamp Survey" ever took place in Ontario.',
    highlightPhrase: 'Copper Lamp Survey',
  },
  {
    id: 'wiki-ai-glass-bryophyte',
    title: 'Silica lichen',
    subtitle: 'Proposed mineral-bonding crustose fungus',
    imageFile: '/media/wiki/wiki-ai-glass-bryophyte.webp',
    imageCaption: 'Golden-orange crustose lichen colonizing weathered masonry.',
    quickFacts: [
      { label: 'Catalogued', value: '1889 (Franziska Holzer)' },
      { label: 'Colloquial', value: 'Window moss / frost lace' },
      { label: 'Trait', value: 'Fused quartz grain cortex' },
    ],
    paragraphs: [
      'Silica lichens, colloquially called window moss, were purportedly classified in 1889 by Austrian botanist Franziska Holzer after noticing translucent glassy crusts on shaded alpine rock.',
      'Unlike ordinary lichens, they were claimed to fuse microscopic quartz grains directly into their outer cortex to resist freezing wind abrasion.',
    ],
    isAI: true,
    difficulty: 1,
    sourceUrl: null,
    revisionDate: null,
    license: null,
    credit: 'AI-authored encyclopedia script',
    tell: 'Botanist Franziska Holzer and mineral-bonding "Vitreolichenes" are invented.',
    highlightPhrase: 'quartz grains',
  },
];
