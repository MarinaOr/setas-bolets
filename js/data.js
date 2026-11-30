/*
 * Especies predefinidas habituales en España · Espècies predefinides habituals a Espanya
 * ed: exc = excelente, good = buen comestible, caut = con precaución, unk = desconocido
 * Los nombres se pueden editar desde la propia aplicación (Catálogo).
 */
window.PREDEFINED_SPECIES = [
  { id: 'boletus-edulis',            sci: 'Boletus edulis',             es: 'Boleto (hongo)',                ca: 'Cep',                 ed: 'exc' },
  { id: 'boletus-aereus',            sci: 'Boletus aereus',             es: 'Boleto negro',                  ca: 'Cep negre',           ed: 'exc' },
  { id: 'boletus-pinophilus',        sci: 'Boletus pinophilus',         es: 'Boleto pinícola',               ca: 'Cep de pi',           ed: 'exc' },
  { id: 'boletus-reticulatus',       sci: 'Boletus reticulatus',        es: 'Boleto de verano',              ca: 'Cep d’estiu',    ed: 'exc' },
  { id: 'lactarius-deliciosus',      sci: 'Lactarius deliciosus',       es: 'Níscalo / Robellón',            ca: 'Pinetell',            ed: 'good' },
  { id: 'lactarius-sanguifluus',     sci: 'Lactarius sanguifluus',      es: 'Níscalo de sangre',             ca: 'Rovelló',             ed: 'exc' },
  { id: 'cantharellus-cibarius',     sci: 'Cantharellus cibarius',      es: 'Rebozuelo',                     ca: 'Rossinyol',           ed: 'exc' },
  { id: 'craterellus-cornucopioides',sci: 'Craterellus cornucopioides', es: 'Trompeta de los muertos',       ca: 'Trompeta dels morts', ed: 'exc' },
  { id: 'craterellus-lutescens',     sci: 'Craterellus lutescens',      es: 'Angula de monte',               ca: 'Camagroc',            ed: 'exc' },
  { id: 'hydnum-repandum',           sci: 'Hydnum repandum',            es: 'Lengua de vaca / Gamuza',       ca: 'Llengua de bou',      ed: 'good' },
  { id: 'tricholoma-terreum',        sci: 'Tricholoma terreum',         es: 'Negrilla',                      ca: 'Fredolic',            ed: 'good' },
  { id: 'tricholoma-portentosum',    sci: 'Tricholoma portentosum',     es: 'Capuchina',                     ca: 'Fredeluga',           ed: 'good' },
  { id: 'hygrophorus-latitabundus',  sci: 'Hygrophorus latitabundus',   es: 'Llanega negra / Babosa',        ca: 'Llenega negra',       ed: 'good' },
  { id: 'hygrophorus-russula',       sci: 'Hygrophorus russula',        es: 'Higróforo rosado',              ca: 'Carlet',              ed: 'good' },
  { id: 'hygrophorus-marzuolus',     sci: 'Hygrophorus marzuolus',      es: 'Seta de marzo',                 ca: 'Marçot',              ed: 'exc' },
  { id: 'calocybe-gambosa',          sci: 'Calocybe gambosa',           es: 'Perrechico / Seta de San Jorge',ca: 'Moixernó',            ed: 'exc' },
  { id: 'marasmius-oreades',         sci: 'Marasmius oreades',          es: 'Senderuela',                    ca: 'Cama-sec',            ed: 'good' },
  { id: 'pleurotus-eryngii',         sci: 'Pleurotus eryngii',          es: 'Seta de cardo',                 ca: 'Gírgola de panical',  ed: 'exc' },
  { id: 'pleurotus-ostreatus',       sci: 'Pleurotus ostreatus',        es: 'Seta de ostra',                 ca: 'Gírgola',             ed: 'good' },
  { id: 'amanita-caesarea',          sci: 'Amanita caesarea',           es: 'Oronja / Amanita de los césares',ca: 'Ou de reig',         ed: 'exc' },
  { id: 'amanita-ponderosa',         sci: 'Amanita ponderosa',          es: 'Gurumelo',                      ca: 'Gurumelo',            ed: 'exc' },
  { id: 'macrolepiota-procera',      sci: 'Macrolepiota procera',       es: 'Parasol / Galamperna',          ca: 'Apagallums / Paloma', ed: 'good' },
  { id: 'morchella-esculenta',       sci: 'Morchella esculenta',        es: 'Colmenilla / Morilla',          ca: 'Múrgola',             ed: 'caut' },
  { id: 'russula-cyanoxantha',       sci: 'Russula cyanoxantha',        es: 'Carbonera',                     ca: 'Carbonera',           ed: 'good' },
  { id: 'russula-virescens',         sci: 'Russula virescens',          es: 'Gorro verde',                   ca: 'Llora',               ed: 'good' },
  { id: 'agaricus-campestris',       sci: 'Agaricus campestris',        es: 'Champiñón silvestre',           ca: 'Camperol',            ed: 'good' },
  { id: 'lepista-nuda',              sci: 'Lepista nuda',               es: 'Pie azul',                      ca: 'Pimpinella morada',   ed: 'good' },
  { id: 'coprinus-comatus',          sci: 'Coprinus comatus',           es: 'Barbuda',                       ca: 'Bolet de tinta',      ed: 'good' },
  { id: 'suillus-granulatus',        sci: 'Suillus granulatus',         es: 'Boleto granulado',              ca: 'Molleric',            ed: 'good' },
  { id: 'armillaria-mellea',         sci: 'Armillaria mellea',          es: 'Seta de miel',                  ca: 'Bolet de soca',       ed: 'caut' },
  { id: 'agrocybe-aegerita',         sci: 'Agrocybe aegerita',          es: 'Seta de chopo',                 ca: 'Pollancró',           ed: 'good' },
  { id: 'fistulina-hepatica',        sci: 'Fistulina hepatica',         es: 'Lengua de buey',                ca: 'Fetge de bou',        ed: 'good' },
  { id: 'ramaria-spp',               sci: 'Ramaria spp.',               es: 'Pata de gallina / Clavaria',    ca: 'Peu de rata',         ed: 'caut' },
  { id: 'clitocybe-nebularis',       sci: 'Clitocybe nebularis',        es: 'Pardilla',                      ca: 'Bolet de boira',      ed: 'caut' },
  { id: 'tuber-melanosporum',        sci: 'Tuber melanosporum',         es: 'Trufa negra',                   ca: 'Tòfona negra',        ed: 'exc' },
  { id: 'tuber-aestivum',            sci: 'Tuber aestivum',             es: 'Trufa de verano',               ca: 'Tòfona d’estiu', ed: 'good' },
  { id: 'other',                     sci: '',                           es: 'Otras setas',                   ca: 'Altres bolets',       ed: 'unk' }
];

/* Gráficos predefinidos del panel · Gràfics predefinits del tauler */
window.DEFAULT_WIDGETS = [
  { id: 'w-species',  type: 'donut', dim: 'species',  breakdown: '',        metric: 'weight' },
  { id: 'w-location', type: 'hbar',  dim: 'location', breakdown: '',        metric: 'weight' },
  { id: 'w-season',   type: 'bar',   dim: 'campaign', breakdown: '',        metric: 'weight' },
  { id: 'w-month',    type: 'line',  dim: 'month',    breakdown: '',        metric: 'weight' },
  { id: 'w-year',     type: 'bar',   dim: 'year',     breakdown: 'species', metric: 'weight' }
];

/*
 * Información de cada especie · Informació de cada espècie
 *   months  meses habituales de recolección en España (1 = enero)
 *   warn    aviso de confusiones peligrosas (textos en i18n.js, clave 'warn.<warn>')
 *   wiki    título del artículo de Wikipedia (si no coincide con el nombre científico)
 * La foto y la descripción se obtienen de Wikipedia al abrir la ficha (y quedan guardadas para usar sin conexión).
 */
window.SPECIES_INFO = {
  'boletus-edulis':             { months: [8, 9, 10, 11], warn: 'boletus' },
  'boletus-aereus':             { months: [6, 7, 8, 9, 10], warn: 'boletus' },
  'boletus-pinophilus':         { months: [5, 6, 9, 10, 11], warn: 'boletus' },
  'boletus-reticulatus':        { months: [5, 6, 7, 8, 9], warn: 'boletus' },
  'lactarius-deliciosus':       { months: [9, 10, 11, 12], warn: 'lactarius' },
  'lactarius-sanguifluus':      { months: [9, 10, 11], warn: 'lactarius' },
  'cantharellus-cibarius':      { months: [6, 7, 8, 9, 10, 11], warn: 'cantharellus' },
  'craterellus-cornucopioides': { months: [9, 10, 11, 12] },
  'craterellus-lutescens':      { months: [10, 11, 12, 1] },
  'hydnum-repandum':            { months: [9, 10, 11, 12] },
  'tricholoma-terreum':         { months: [10, 11, 12, 1], warn: 'tricholoma' },
  'tricholoma-portentosum':     { months: [10, 11, 12, 1], warn: 'tricholoma' },
  'hygrophorus-latitabundus':   { months: [10, 11, 12, 1] },
  'hygrophorus-russula':        { months: [9, 10, 11] },
  'hygrophorus-marzuolus':      { months: [2, 3, 4] },
  'calocybe-gambosa':           { months: [3, 4, 5, 6], warn: 'calocybe' },
  'marasmius-oreades':          { months: [4, 5, 6, 9, 10, 11], warn: 'marasmius' },
  'pleurotus-eryngii':          { months: [3, 4, 5, 10, 11] },
  'pleurotus-ostreatus':        { months: [10, 11, 12, 1, 2] },
  'amanita-caesarea':           { months: [6, 7, 8, 9, 10], warn: 'caesarea' },
  'amanita-ponderosa':          { months: [2, 3, 4], warn: 'amanitaWhite' },
  'macrolepiota-procera':       { months: [8, 9, 10, 11], warn: 'lepiota' },
  'morchella-esculenta':        { months: [3, 4, 5], warn: 'morchella' },
  'russula-cyanoxantha':        { months: [6, 7, 8, 9, 10], warn: 'russula' },
  'russula-virescens':          { months: [6, 7, 8, 9], warn: 'russula' },
  'agaricus-campestris':        { months: [5, 6, 9, 10, 11], warn: 'agaricus' },
  'lepista-nuda':               { months: [10, 11, 12], warn: 'lepista' },
  'coprinus-comatus':           { months: [4, 5, 9, 10, 11] },
  'suillus-granulatus':         { months: [5, 6, 9, 10, 11] },
  'armillaria-mellea':          { months: [9, 10, 11, 12], warn: 'armillaria' },
  'agrocybe-aegerita':          { months: [3, 4, 5, 9, 10, 11], wiki: 'Cyclocybe cylindracea' },
  'fistulina-hepatica':         { months: [8, 9, 10] },
  'ramaria-spp':                { months: [8, 9, 10, 11], warn: 'ramaria', wiki: 'Ramaria' },
  'clitocybe-nebularis':        { months: [10, 11, 12], warn: 'nebularis' },
  'tuber-melanosporum':         { months: [12, 1, 2, 3] },
  'tuber-aestivum':             { months: [5, 6, 7, 8] },
  'other':                      { months: [] }
};
