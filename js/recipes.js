/*
 * Recetas · Receptes
 *   species  especies con las que se puede preparar (ids de data.js)
 *   time     minutos aproximados · serves  raciones
 */
window.RECIPES = [
  {
    id: 'rovellons-brasa', time: 20, serves: 4,
    species: ['lactarius-sanguifluus', 'lactarius-deliciosus'],
    es: {
      title: 'Níscalos a la brasa con ajo y perejil',
      intro: 'La forma más sencilla y sabrosa de comer níscalos recién recogidos.',
      ingredients: ['800 g de níscalos o robellones', '3 dientes de ajo', 'Un manojo de perejil', 'Aceite de oliva virgen extra', 'Sal gruesa'],
      steps: [
        'Limpia los níscalos con un cepillo o un paño húmedo, sin mojarlos. Corta la base del pie.',
        'Pica muy fino el ajo y el perejil y mézclalos con un buen chorro de aceite.',
        'Pon los níscalos en la brasa o en una plancha muy caliente con las láminas hacia arriba, 4–5 minutos.',
        'Dales la vuelta 2 minutos más, vuelve a girarlos y riégalos con la picada de ajo y perejil.',
        'Añade sal gruesa al servir.'
      ]
    },
    ca: {
      title: 'Rovellons a la brasa amb all i julivert',
      intro: 'La manera més senzilla i bona de menjar rovellons acabats de collir.',
      ingredients: ['800 g de rovellons o pinetells', '3 grans d’all', 'Un grapat de julivert', 'Oli d’oliva verge extra', 'Sal grossa'],
      steps: [
        'Neteja els rovellons amb un raspall o un drap humit, sense mullar-los. Talla la base del peu.',
        'Pica molt fi l’all i el julivert i barreja-ho amb un bon raig d’oli.',
        'Posa els rovellons a la brasa o a una planxa ben calenta amb les làmines cap amunt, 4–5 minuts.',
        'Gira’ls 2 minuts més, torna’ls a girar i amaneix-los amb la picada d’all i julivert.',
        'Afegeix-hi sal grossa en servir-los.'
      ]
    }
  },
  {
    id: 'remenat-ceps', time: 15, serves: 2,
    species: ['boletus-edulis', 'boletus-pinophilus', 'boletus-aereus', 'boletus-reticulatus'],
    es: {
      title: 'Revuelto de boletos',
      intro: 'Un clásico rápido: el boleto aporta todo el sabor.',
      ingredients: ['300 g de boletos', '4 huevos', '1 diente de ajo', 'Aceite de oliva', 'Sal y pimienta', 'Perejil o cebollino (opcional)'],
      steps: [
        'Limpia los boletos con un paño y córtalos en láminas.',
        'Dora el ajo laminado en una sartén con aceite y añade los boletos a fuego vivo 4–5 minutos. Sala.',
        'Baja el fuego, añade los huevos ligeramente batidos y remueve suavemente.',
        'Retira del fuego cuando el huevo aún esté jugoso. Termina con pimienta y hierbas.'
      ]
    },
    ca: {
      title: 'Remenat de ceps',
      intro: 'Un clàssic ràpid: el cep hi posa tot el gust.',
      ingredients: ['300 g de ceps', '4 ous', '1 gra d’all', 'Oli d’oliva', 'Sal i pebre', 'Julivert o cebollí (opcional)'],
      steps: [
        'Neteja els ceps amb un drap i talla’ls a làmines.',
        'Daura l’all a làmines en una paella amb oli i afegeix-hi els ceps a foc viu 4–5 minuts. Sala.',
        'Abaixa el foc, afegeix-hi els ous lleugerament batuts i remena suaument.',
        'Retira del foc quan l’ou encara sigui sucós. Acaba amb pebre i herbes.'
      ]
    }
  },
  {
    id: 'carpaccio-ceps', time: 15, serves: 2,
    species: ['boletus-edulis', 'boletus-aereus', 'boletus-pinophilus'],
    es: {
      title: 'Carpaccio de boletos',
      intro: 'Solo con ejemplares muy jóvenes, firmes y bien identificados.',
      ingredients: ['2–3 boletos pequeños y muy firmes', 'Zumo de medio limón', 'Aceite de oliva virgen extra', 'Lascas de parmesano', 'Rúcula', 'Sal en escamas y pimienta'],
      steps: [
        'Limpia los boletos con un paño (sin agua) y córtalos en láminas muy finas con mandolina o cuchillo afilado.',
        'Repártelos en un plato sobre una base de rúcula.',
        'Aliña con aceite, unas gotas de limón, sal en escamas y pimienta.',
        'Termina con lascas de parmesano y sirve enseguida.'
      ]
    },
    ca: {
      title: 'Carpaccio de ceps',
      intro: 'Només amb exemplars molt joves, ferms i ben identificats.',
      ingredients: ['2–3 ceps petits i ben ferms', 'Suc de mitja llimona', 'Oli d’oliva verge extra', 'Encenalls de parmesà', 'Ruca', 'Sal en escates i pebre'],
      steps: [
        'Neteja els ceps amb un drap (sense aigua) i talla’ls a làmines molt fines amb mandolina o un ganivet esmolat.',
        'Reparteix-los en un plat sobre una base de ruca.',
        'Amaneix amb oli, unes gotes de llimona, sal en escates i pebre.',
        'Acaba amb encenalls de parmesà i serveix de seguida.'
      ]
    }
  },
  {
    id: 'arros-bolets', time: 45, serves: 4,
    species: ['boletus-edulis', 'cantharellus-cibarius', 'lactarius-sanguifluus', 'lactarius-deliciosus', 'craterellus-cornucopioides', 'hydnum-repandum'],
    es: {
      title: 'Arroz de setas',
      intro: 'Arroz meloso que admite cualquier mezcla de setas de temporada.',
      ingredients: ['320 g de arroz redondo', '500 g de setas variadas', '1 cebolla', '2 dientes de ajo', '1 tomate maduro rallado', '1,2 l de caldo de verduras o de pollo caliente', 'Aceite de oliva, sal', 'Perejil'],
      steps: [
        'Limpia y trocea las setas. Saltéalas a fuego vivo con un poco de aceite, sala y resérvalas.',
        'En la misma cazuela sofríe la cebolla y el ajo picados a fuego lento 10 minutos. Añade el tomate y deja que se reduzca.',
        'Incorpora el arroz y nácaralo 1 minuto. Añade las setas y el caldo caliente.',
        'Cuece 16–18 minutos removiendo de vez en cuando. Rectifica de sal.',
        'Deja reposar 2 minutos y sirve con perejil picado.'
      ]
    },
    ca: {
      title: 'Arròs de bolets',
      intro: 'Arròs melós que admet qualsevol barreja de bolets de temporada.',
      ingredients: ['320 g d’arròs rodó', '500 g de bolets variats', '1 ceba', '2 grans d’all', '1 tomàquet madur ratllat', '1,2 l de brou de verdures o de pollastre calent', 'Oli d’oliva, sal', 'Julivert'],
      steps: [
        'Neteja i trosseja els bolets. Saltija’ls a foc viu amb una mica d’oli, sala’ls i reserva’ls.',
        'A la mateixa cassola fes un sofregit amb la ceba i l’all picats a foc lent 10 minuts. Afegeix-hi el tomàquet i deixa’l reduir.',
        'Incorpora l’arròs i nacra’l 1 minut. Afegeix-hi els bolets i el brou calent.',
        'Cou-ho 16–18 minuts remenant de tant en tant. Rectifica de sal.',
        'Deixa reposar 2 minuts i serveix amb julivert picat.'
      ]
    }
  },
  {
    id: 'fricando', time: 120, serves: 4,
    species: ['calocybe-gambosa', 'marasmius-oreades'],
    es: {
      title: 'Fricandó con perrechicos',
      intro: 'Guiso tradicional catalán de ternera con setas de primavera.',
      ingredients: ['800 g de ternera en filetes finos (tapa o redondo)', '200 g de perrechicos o 40 g de senderuelas secas', '1 cebolla grande', '2 tomates maduros', '1 vaso de vino blanco o rancio', 'Harina, aceite de oliva, sal y pimienta', 'Picada: 1 diente de ajo, 6 almendras tostadas, perejil'],
      steps: [
        'Salpimienta la carne, pásala por harina y dórala en aceite por tandas. Resérvala.',
        'En el mismo aceite sofríe la cebolla picada 15 minutos; añade el tomate rallado y deja reducir.',
        'Moja con el vino, deja evaporar el alcohol y vuelve a poner la carne. Cubre con agua y cuece tapado a fuego lento 1 hora.',
        'Añade las setas limpias (si son secas, hidratadas previamente) y la picada de ajo, almendras y perejil.',
        'Cuece 15–20 minutos más hasta que la salsa esté espesa. Mejor si reposa de un día para otro.'
      ]
    },
    ca: {
      title: 'Fricandó amb moixernons',
      intro: 'Guisat tradicional català de vedella amb bolets de primavera.',
      ingredients: ['800 g de vedella en filets prims (tapa o rodó)', '200 g de moixernons o 40 g de cama-secs secs', '1 ceba grossa', '2 tomàquets madurs', '1 got de vi blanc o ranci', 'Farina, oli d’oliva, sal i pebre', 'Picada: 1 gra d’all, 6 ametlles torrades, julivert'],
      steps: [
        'Salpebra la carn, enfarina-la i daura-la amb oli per tandes. Reserva-la.',
        'Al mateix oli fes un sofregit amb la ceba picada 15 minuts; afegeix-hi el tomàquet ratllat i deixa reduir.',
        'Mulla amb el vi, deixa evaporar l’alcohol i torna-hi la carn. Cobreix amb aigua i cou tapat a foc lent 1 hora.',
        'Afegeix-hi els bolets nets (si són secs, hidratats abans) i la picada d’all, ametlles i julivert.',
        'Cou 15–20 minuts més fins que la salsa sigui espessa. És millor si reposa d’un dia per l’altre.'
      ]
    }
  },
  {
    id: 'llenegues-botifarra', time: 30, serves: 4,
    species: ['hygrophorus-latitabundus', 'hygrophorus-russula'],
    es: {
      title: 'Llanegas con butifarra',
      intro: 'Plato de montaña de otoño e invierno.',
      ingredients: ['500 g de llanegas negras', '4 butifarras frescas', '2 dientes de ajo', 'Perejil', 'Aceite de oliva y sal'],
      steps: [
        'Limpia bien las llanegas: tienen el sombrero viscoso, pásalas por agua rápidamente y sécalas.',
        'Dora las butifarras en una sartén con un poco de aceite y resérvalas.',
        'En la misma sartén saltea las llanegas a fuego vivo hasta que suelten y evaporen el agua.',
        'Añade ajo y perejil picados, sala y vuelve a poner las butifarras troceadas un par de minutos.'
      ]
    },
    ca: {
      title: 'Llenegues amb botifarra',
      intro: 'Plat de muntanya de tardor i hivern.',
      ingredients: ['500 g de llenegues negres', '4 botifarres fresques', '2 grans d’all', 'Julivert', 'Oli d’oliva i sal'],
      steps: [
        'Neteja bé les llenegues: tenen el barret viscós, passa-les per aigua ràpidament i eixuga-les.',
        'Daura les botifarres en una paella amb una mica d’oli i reserva-les.',
        'A la mateixa paella saltija les llenegues a foc viu fins que deixin anar l’aigua i s’evapori.',
        'Afegeix-hi all i julivert picats, sala i torna-hi les botifarres trossejades un parell de minuts.'
      ]
    }
  },
  {
    id: 'pasta-trompetes', time: 25, serves: 4,
    species: ['craterellus-cornucopioides', 'craterellus-lutescens', 'cantharellus-cibarius'],
    es: {
      title: 'Pasta con trompetas de los muertos',
      intro: 'Las trompetas aportan un aroma intenso, ideal con nata o mantequilla.',
      ingredients: ['400 g de tagliatelle o pasta larga', '250 g de trompetas de los muertos (o 40 g secas)', '1 chalota', '200 ml de nata para cocinar', '30 g de mantequilla', 'Parmesano rallado', 'Sal y pimienta'],
      steps: [
        'Limpia bien las trompetas: ábrelas por la mitad para retirar tierra y hojas.',
        'Cuece la pasta en agua con sal.',
        'Mientras, pocha la chalota picada en la mantequilla, añade las trompetas y saltea 5 minutos.',
        'Agrega la nata y un poco de agua de cocción de la pasta; deja reducir 3 minutos.',
        'Mezcla con la pasta escurrida y sirve con parmesano y pimienta.'
      ]
    },
    ca: {
      title: 'Pasta amb trompetes de la mort',
      intro: 'Les trompetes aporten una aroma intensa, ideal amb nata o mantega.',
      ingredients: ['400 g de tagliatelle o pasta llarga', '250 g de trompetes de la mort (o 40 g seques)', '1 escalunya', '200 ml de nata per cuinar', '30 g de mantega', 'Parmesà ratllat', 'Sal i pebre'],
      steps: [
        'Neteja bé les trompetes: obre-les per la meitat per treure’n la terra i les fulles.',
        'Cou la pasta en aigua amb sal.',
        'Mentrestant, posa l’escalunya picada a foc suau amb la mantega, afegeix-hi les trompetes i saltija 5 minuts.',
        'Afegeix-hi la nata i una mica d’aigua de cocció de la pasta; deixa reduir 3 minuts.',
        'Barreja amb la pasta escorreguda i serveix amb parmesà i pebre.'
      ]
    }
  },
  {
    id: 'crema-bolets', time: 35, serves: 4,
    species: ['craterellus-lutescens', 'cantharellus-cibarius', 'hydnum-repandum', 'boletus-edulis', 'agaricus-campestris'],
    es: {
      title: 'Crema de setas',
      intro: 'Buena manera de aprovechar setas variadas o algo rotas.',
      ingredients: ['500 g de setas', '1 puerro', '1 patata mediana', '750 ml de caldo de verduras', '100 ml de nata (opcional)', 'Aceite de oliva o mantequilla, sal y pimienta'],
      steps: [
        'Pocha el puerro picado con aceite o mantequilla 8 minutos.',
        'Añade las setas troceadas (reserva unas cuantas para decorar) y saltea 5 minutos.',
        'Incorpora la patata en dados y el caldo. Cuece 20 minutos.',
        'Tritura, añade la nata si quieres y rectifica de sal y pimienta.',
        'Sirve con las setas reservadas salteadas por encima.'
      ]
    },
    ca: {
      title: 'Crema de bolets',
      intro: 'Bona manera d’aprofitar bolets variats o una mica trencats.',
      ingredients: ['500 g de bolets', '1 porro', '1 patata mitjana', '750 ml de brou de verdures', '100 ml de nata (opcional)', 'Oli d’oliva o mantega, sal i pebre'],
      steps: [
        'Posa el porro picat a foc suau amb oli o mantega 8 minuts.',
        'Afegeix-hi els bolets trossejats (reserva’n uns quants per decorar) i saltija 5 minuts.',
        'Incorpora la patata a daus i el brou. Cou 20 minuts.',
        'Tritura, afegeix-hi la nata si vols i rectifica de sal i pebre.',
        'Serveix amb els bolets reservats saltats per sobre.'
      ]
    }
  },
  {
    id: 'girgoles-planxa', time: 15, serves: 2,
    species: ['pleurotus-eryngii', 'pleurotus-ostreatus', 'agrocybe-aegerita'],
    es: {
      title: 'Setas de cardo a la plancha',
      intro: 'Carnosas y jugosas; perfectas como guarnición o tapa.',
      ingredients: ['400 g de setas de cardo u ostra', '2 dientes de ajo', 'Perejil', 'Aceite de oliva virgen extra', 'Sal en escamas', 'Unas gotas de limón (opcional)'],
      steps: [
        'Limpia las setas y, si son grandes, córtalas por la mitad.',
        'Pon una plancha muy caliente con un hilo de aceite y coloca las setas sin amontonarlas.',
        'Cocina 3 minutos por cada lado, presionando ligeramente.',
        'Sirve con ajo y perejil picados en aceite, sal en escamas y unas gotas de limón.'
      ]
    },
    ca: {
      title: 'Gírgoles a la planxa',
      intro: 'Carnoses i sucoses; perfectes com a guarnició o tapa.',
      ingredients: ['400 g de gírgoles de panical o gírgoles', '2 grans d’all', 'Julivert', 'Oli d’oliva verge extra', 'Sal en escates', 'Unes gotes de llimona (opcional)'],
      steps: [
        'Neteja les gírgoles i, si són grosses, talla-les per la meitat.',
        'Escalfa molt una planxa amb un fil d’oli i posa-hi les gírgoles sense amuntegar-les.',
        'Cou-les 3 minuts per cada costat, pressionant lleugerament.',
        'Serveix-les amb all i julivert picats amb oli, sal en escates i unes gotes de llimona.'
      ]
    }
  }
];
