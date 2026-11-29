/*
 * Propiedades culinarias y nutricionales · Propietats culinàries i nutricionals
 *   flavor / texture / uses / keep  etiquetas (textos en i18n.js: 'tag.*', 'use.*', 'keep.*')
 *   note  nota culinaria ('note.<id>')     nut  nota nutricional ('nut.<id>')
 * Los valores nutricionales concretos solo se dan cuando hay una referencia fiable;
 * para el resto se muestra el perfil general de las setas silvestres.
 */
window.CULINARY = {
  'boletus-edulis':             { flavor: ['nutty', 'intense'], texture: ['meaty', 'firm'], uses: ['raw', 'saute', 'eggs', 'rice', 'cream'], keep: ['dry', 'freezeRaw'], nut: 'boletus' },
  'boletus-aereus':             { flavor: ['nutty', 'intense'], texture: ['meaty', 'firm'], uses: ['raw', 'saute', 'eggs', 'rice', 'cream'], keep: ['dry', 'freezeRaw'], nut: 'boletus' },
  'boletus-pinophilus':         { flavor: ['nutty', 'intense'], texture: ['meaty', 'firm'], uses: ['raw', 'saute', 'eggs', 'rice', 'cream'], keep: ['dry', 'freezeRaw'], nut: 'boletus' },
  'boletus-reticulatus':        { flavor: ['nutty', 'mild'], texture: ['meaty', 'tender'], uses: ['saute', 'eggs', 'rice', 'cream'], keep: ['dry', 'freezeRaw'], nut: 'boletus' },
  'lactarius-deliciosus':       { flavor: ['resinous', 'mild'], texture: ['firm', 'crunchy'], uses: ['grill', 'griddle', 'stew', 'pickle'], keep: ['freezeCooked', 'oil'], note: 'lactarius' },
  'lactarius-sanguifluus':      { flavor: ['mild', 'nutty'], texture: ['firm', 'crunchy'], uses: ['grill', 'griddle', 'stew'], keep: ['freezeCooked', 'oil'], note: 'lactarius' },
  'cantharellus-cibarius':      { flavor: ['fruity', 'mild'], texture: ['firm', 'elastic'], uses: ['saute', 'eggs', 'rice', 'cream', 'stew'], keep: ['freezeCooked'], note: 'cantharellus', nut: 'cantharellus' },
  'craterellus-cornucopioides': { flavor: ['aromatic', 'intense'], texture: ['thin', 'tender'], uses: ['cream', 'saute', 'rice'], keep: ['dry'] },
  'craterellus-lutescens':      { flavor: ['aromatic', 'fruity'], texture: ['thin', 'elastic'], uses: ['saute', 'stew', 'rice', 'cream'], keep: ['dry', 'freezeCooked'] },
  'hydnum-repandum':            { flavor: ['mild'], texture: ['firm'], uses: ['saute', 'stew', 'rice'], keep: ['freezeCooked'], note: 'hydnum' },
  'tricholoma-terreum':         { flavor: ['mild', 'earthy'], texture: ['tender'], uses: ['saute', 'stew', 'rice'], keep: ['freezeCooked'] },
  'tricholoma-portentosum':     { flavor: ['floury', 'mild'], texture: ['meaty', 'tender'], uses: ['saute', 'stew', 'eggs'], keep: ['freezeCooked'] },
  'hygrophorus-latitabundus':   { flavor: ['mild'], texture: ['slimy', 'tender'], uses: ['saute', 'stew', 'rice'], keep: ['freezeCooked'], note: 'llenega' },
  'hygrophorus-russula':        { flavor: ['mild'], texture: ['meaty', 'firm'], uses: ['stew', 'saute', 'pickle'], keep: ['oil', 'freezeCooked'] },
  'hygrophorus-marzuolus':      { flavor: ['mild', 'nutty'], texture: ['meaty', 'firm'], uses: ['saute', 'eggs', 'stew'], keep: ['freezeCooked'] },
  'calocybe-gambosa':           { flavor: ['floury', 'intense'], texture: ['firm', 'meaty'], uses: ['stew', 'eggs', 'saute'], keep: ['freezeCooked'] },
  'marasmius-oreades':          { flavor: ['nutty', 'aromatic'], texture: ['elastic', 'tender'], uses: ['stew', 'cream', 'rice'], keep: ['dry'], note: 'marasmius' },
  'pleurotus-eryngii':          { flavor: ['mild', 'nutty'], texture: ['meaty', 'firm'], uses: ['grill', 'griddle', 'saute', 'stew'], keep: ['freezeCooked', 'oil'], nut: 'pleurotus' },
  'pleurotus-ostreatus':        { flavor: ['mild'], texture: ['tender', 'meaty'], uses: ['griddle', 'saute', 'stew', 'rice'], keep: ['freezeCooked'], nut: 'pleurotus' },
  'amanita-caesarea':           { flavor: ['nutty', 'sweet'], texture: ['tender', 'meaty'], uses: ['raw', 'griddle', 'saute'], keep: ['fresh'], note: 'caesarea' },
  'amanita-ponderosa':          { flavor: ['mild', 'earthy'], texture: ['meaty', 'firm'], uses: ['stew', 'eggs', 'saute'], keep: ['freezeCooked'] },
  'macrolepiota-procera':       { flavor: ['nutty', 'mild'], texture: ['tender'], uses: ['breaded', 'griddle', 'grill'], keep: ['fresh'], note: 'macrolepiota' },
  'morchella-esculenta':        { flavor: ['intense', 'earthy'], texture: ['spongy'], uses: ['cream', 'stew', 'stuffed'], keep: ['dry'], note: 'morchella', nut: 'morchella' },
  'russula-cyanoxantha':        { flavor: ['mild', 'nutty'], texture: ['firm'], uses: ['griddle', 'saute', 'stew'], keep: ['freezeCooked'] },
  'russula-virescens':          { flavor: ['nutty', 'sweet'], texture: ['firm', 'crunchy'], uses: ['grill', 'griddle', 'saute'], keep: ['freezeCooked'] },
  'agaricus-campestris':        { flavor: ['mild'], texture: ['tender'], uses: ['raw', 'saute', 'griddle', 'cream'], keep: ['freezeCooked'], nut: 'agaricus' },
  'lepista-nuda':               { flavor: ['aromatic', 'fruity'], texture: ['meaty', 'tender'], uses: ['stew', 'saute'], keep: ['freezeCooked'], note: 'mustCook' },
  'coprinus-comatus':           { flavor: ['mild'], texture: ['tender'], uses: ['saute', 'cream', 'eggs'], keep: ['fresh'], note: 'coprinus' },
  'suillus-granulatus':         { flavor: ['mild'], texture: ['tender', 'slimy'], uses: ['saute', 'stew'], keep: ['dry'], note: 'suillus' },
  'armillaria-mellea':          { flavor: ['intense'], texture: ['firm'], uses: ['stew', 'pickle'], keep: ['oil'], note: 'armillaria' },
  'agrocybe-aegerita':          { flavor: ['nutty', 'intense'], texture: ['firm', 'crunchy'], uses: ['saute', 'stew', 'rice'], keep: ['freezeCooked'] },
  'fistulina-hepatica':         { flavor: ['acidic'], texture: ['meaty', 'juicy'], uses: ['raw', 'griddle'], keep: ['fresh'], note: 'fistulina' },
  'ramaria-spp':                { flavor: ['mild'], texture: ['firm', 'crunchy'], uses: ['stew', 'saute'], keep: ['freezeCooked'], note: 'ramaria' },
  'clitocybe-nebularis':        { flavor: ['intense'], texture: ['tender'], uses: [], keep: [], note: 'nebularis' },
  'tuber-melanosporum':         { flavor: ['aromatic', 'intense'], texture: ['firm'], uses: ['grated', 'raw', 'eggs'], keep: ['freezeRaw'], note: 'tuber', nut: 'tuber' },
  'tuber-aestivum':             { flavor: ['aromatic', 'mild'], texture: ['firm', 'crunchy'], uses: ['grated', 'raw'], keep: ['freezeRaw'], note: 'tuber', nut: 'tuber' }
};
