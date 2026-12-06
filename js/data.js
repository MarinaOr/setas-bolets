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

/*
 * Paraules per reconèixer cada bolet en un text (receptes importades d'internet).
 * Sense accents i en minúscules; s'hi comparen paraules senceres.
 */
window.SPECIES_KEYWORDS = {
  'boletus-edulis': ['cep', 'ceps', 'boleto', 'boletos', 'boletus', 'boletus edulis', 'porcini', 'siureny', 'siurenys', 'sureny', 'surenys', 'hongo calabaza', 'hongos calabaza'],
  'boletus-aereus': ['cep negre', 'ceps negres', 'boleto negro', 'boletos negros', 'boletus aereus'],
  'boletus-pinophilus': ['cep de pi', 'ceps de pi', 'boleto pinicola', 'boletus pinophilus'],
  'boletus-reticulatus': ['cep d estiu', 'ceps d estiu', 'boleto de verano', 'boletus reticulatus', 'boletus aestivalis'],
  'lactarius-sanguifluus': ['rovello', 'rovellons', 'esclata-sang', 'esclata-sangs', 'esclatasang', 'esclatasangs', 'robellon', 'robellones', 'niscalo de sangre', 'niscalos de sangre', 'lactarius sanguifluus'],
  'lactarius-deliciosus': ['pinetell', 'pinetells', 'robellon', 'robellones', 'niscalo', 'niscalos', 'mizcalo', 'mizcalos', 'lactarius deliciosus'],
  'cantharellus-cibarius': ['rossinyol', 'rossinyols', 'rebozuelo', 'rebozuelos', 'chantarela', 'chantarelas', 'cantharellus'],
  'craterellus-cornucopioides': ['trompeta', 'trompetes', 'trompetas', 'trompeta de les morts', 'trompetes de les morts', 'trompeta de la mort', 'trompetes de la mort', 'trompeta dels morts', 'trompetes dels morts', 'trompeta de los muertos', 'trompetas de los muertos', 'craterellus cornucopioides'],
  'craterellus-lutescens': ['camagroc', 'camagrocs', 'angula de monte', 'angulas de monte', 'craterellus lutescens'],
  'hydnum-repandum': ['gamuza', 'gamuzas', 'llengua de bou', 'llengues de bou', 'lengua de vaca', 'lenguas de vaca', 'hydnum'],
  'tricholoma-terreum': ['fredolic', 'fredolics', 'negrilla', 'negrillas', 'tricholoma terreum'],
  'tricholoma-portentosum': ['fredeluga', 'fredelugues', 'capuchina', 'capuchinas', 'tricholoma portentosum'],
  'hygrophorus-latitabundus': ['babosa', 'babosas', 'llenega', 'llenegues', 'llanega', 'llanegas', 'hygrophorus latitabundus', 'hygrophorus limacinus'],
  'hygrophorus-russula': ['carlet', 'carlets', 'escarlet', 'escarlets', 'higroforo rosado', 'higroforos rosados', 'hygrophorus russula'],
  'hygrophorus-marzuolus': ['marcot', 'marcots', 'seta de marzo', 'setas de marzo', 'marzuelo', 'marzuelos'],
  'calocybe-gambosa': ['moixerno', 'moixernons', 'perrechico', 'perrechicos', 'seta de san jorge', 'setas de san jorge', 'calocybe gambosa'],
  'marasmius-oreades': ['cama-sec', 'cama-secs', 'camasec', 'camasecs', 'senderuela', 'senderuelas', 'carrerilla', 'carrerillas', 'marasmius'],
  'pleurotus-eryngii': ['girgola de panical', 'girgoles de panical', 'seta de cardo', 'setas de cardo', 'pleurotus eryngii'],
  'pleurotus-ostreatus': ['girgola', 'girgoles', 'seta de ostra', 'setas de ostra', 'pleurotus ostreatus'],
  'amanita-caesarea': ['reig', 'reigs', 'amanita de los cesares', 'ou de reig', 'ous de reig', 'oronja', 'oronjas', 'amanita caesarea'],
  'amanita-ponderosa': ['gurumelo', 'gurumelos', 'amanita ponderosa'],
  'macrolepiota-procera': ['apagallums', 'parasol', 'parasoles', 'galamperna', 'galampernas', 'macrolepiota'],
  'morchella-esculenta': ['murgula', 'murgules', 'murgola', 'murgoles', 'colmenilla', 'colmenillas', 'morilla', 'morillas', 'morchella'],
  'russula-cyanoxantha': ['carbonera', 'carboneres', 'carboneras', 'russula cyanoxantha'],
  'russula-virescens': ['llora', 'llores', 'gorros verdes', 'gorro verde', 'russula virescens'],
  'agaricus-campestris': ['camperol', 'camperols', 'champinon silvestre', 'champinones silvestres', 'agaricus campestris'],
  'lepista-nuda': ['pimpinella morada', 'pimpinelles morades', 'pie azul', 'pies azules', 'lepista nuda'],
  'coprinus-comatus': ['bolet de tinta', 'bolets de tinta', 'barbuda', 'barbudas', 'coprinus'],
  'suillus-granulatus': ['molleric', 'mollerics', 'boleto granulado', 'boletos granulados', 'suillus'],
  'armillaria-mellea': ['bolet de soca', 'bolets de soca', 'armilaria', 'seta de miel', 'setas de miel', 'armillaria'],
  'agrocybe-aegerita': ['pollancro', 'pollancrons', 'seta de chopo', 'setas de chopo', 'agrocybe'],
  'fistulina-hepatica': ['fetge de bou', 'lengua de buey', 'fistulina'],
  'ramaria-spp': ['clavaria', 'clavarias', 'peu de rata', 'peus de rata', 'pata de gallina', 'patas de gallina', 'ramaria'],
  'clitocybe-nebularis': ['pardilla', 'pardillas', 'bolet de boira', 'bolets de boira', 'clitocybe nebularis'],
  'tuber-melanosporum': ['tofona', 'tofones', 'trufa', 'trufas', 'trufado', 'trufados', 'trufada', 'trufadas', 'tofona negra', 'tofones negres', 'trufa negra', 'trufas negras', 'tuber melanosporum'],
  'tuber-aestivum': ['tofona', 'tofones', 'trufa', 'trufas', 'trufado', 'trufados', 'trufada', 'trufadas', 'tofona d estiu', 'tofones d estiu', 'trufa de verano', 'trufas de verano', 'tuber aestivum']
};
/* Paraules que semblen un bolet però no ho són */
window.NOT_SPECIES = ['trufa de chocolate', 'trufas de chocolate', 'tofona de xocolata', 'tofones de xocolata'];
/* Bolets en general: la recepta va a «bolets variats» */
window.GENERIC_MUSHROOMS = ['bolet', 'bolets', 'seta', 'setas', 'hongo', 'hongos', 'xampinyo', 'xampinyons', 'champinon', 'champinones', 'shiitake', 'portobello'];
