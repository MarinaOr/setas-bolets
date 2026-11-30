/*
 * Recetas por especie (3ª tanda) · Receptes per espècie (3a tanda)
 * Cada receta aparece solo en las setas de su título; las de setas variadas llevan mixed: true.
 */
window.RECIPES.push(
  {
    id: 'rossinyols-ou', time: 30, serves: 2,
    species: ['cantharellus-cibarius'],
    es: {
      title: 'Rebozuelos con patatas y huevo frito',
      intro: 'El rebozuelo, salteado con patata y yema, es un plato sencillo y redondo.',
      ingredients: ['300 g de rebozuelos', '2 patatas medianas', '2 huevos', '1 diente de ajo', 'Perejil', 'Aceite de oliva y sal'],
      steps: [
        'Corta las patatas en dados pequeños y fríelas a fuego medio hasta que estén doradas y tiernas. Sálalas y resérvalas.',
        'Limpia los rebozuelos con un pincel; si son grandes, ábrelos por la mitad a lo largo.',
        'Saltéalos con un poco de aceite a fuego vivo hasta que se evapore el agua. Añade el ajo y el perejil picados al final.',
        'Mezcla las setas con las patatas, fríe los huevos y sírvelos encima.'
      ]
    },
    ca: {
      title: 'Rossinyols amb patates i ou ferrat',
      intro: 'El rossinyol, saltat amb patata i rovell, és un plat senzill i rodó.',
      ingredients: ['300 g de rossinyols', '2 patates mitjanes', '2 ous', '1 gra d’all', 'Julivert', 'Oli d’oliva i sal'],
      steps: [
        'Talla les patates a daus petits i fregeix-les a foc mitjà fins que siguin daurades i tendres. Sala-les i reserva-les.',
        'Neteja els rossinyols amb un pinzell; si són grossos, obre’ls per la meitat de dalt a baix.',
        'Saltija’ls amb una mica d’oli a foc viu fins que s’evapori l’aigua. Afegeix-hi l’all i el julivert picats al final.',
        'Barreja els bolets amb les patates, fregeix els ous i posa’ls al damunt.'
      ]
    }
  },
  {
    id: 'truita-camagrocs', time: 20, serves: 2,
    species: ['craterellus-lutescens'],
    es: {
      title: 'Tortilla de angulas de monte',
      intro: 'Las angulas de monte son finas y aromáticas: perfectas para una tortilla jugosa.',
      ingredients: ['200 g de angulas de monte', '4 huevos', '1 chalota o 1/2 cebolla', 'Aceite de oliva y sal'],
      steps: [
        'Limpia bien las angulas de monte (suelen traer hojas y tierra) y córtalas en trozos si son largas.',
        'Pocha la chalota picada y añade las setas a fuego vivo hasta que pierdan el agua.',
        'Bate los huevos con sal, incorpora las setas y cuaja la tortilla por los dos lados, dejándola jugosa por dentro.'
      ]
    },
    ca: {
      title: 'Truita de camagrocs',
      intro: 'Els camagrocs són prims i aromàtics: perfectes per a una truita sucosa.',
      ingredients: ['200 g de camagrocs', '4 ous', '1 escalunya o 1/2 ceba', 'Oli d’oliva i sal'],
      steps: [
        'Neteja bé els camagrocs (solen portar fulles i terra) i talla’ls a trossos si són llargs.',
        'Posa l’escalunya picada a foc suau i afegeix-hi els bolets a foc viu fins que perdin l’aigua.',
        'Bat els ous amb sal, incorpora-hi els bolets i qualla la truita per les dues bandes, deixant-la sucosa per dins.'
      ]
    }
  },
  {
    id: 'llengua-bou-ceba', time: 35, serves: 4,
    species: ['hydnum-repandum'],
    es: {
      title: 'Lengua de vaca con cebolla y vino rancio',
      intro: 'Una seta firme que aguanta muy bien la cocción lenta con cebolla.',
      ingredients: ['500 g de lenguas de vaca', '2 cebollas', '1 copa de vino rancio o blanco', '1 hoja de laurel', 'Aceite de oliva, sal y pimienta'],
      steps: [
        'Limpia las setas y retira los aguijones si están muy oscuros. Si los ejemplares son grandes, escáldalos 2 minutos y desecha el agua.',
        'Pocha la cebolla en juliana con el laurel a fuego lento 20 minutos, hasta que esté dorada.',
        'Añade las setas troceadas y cocínalas 10 minutos.',
        'Moja con el vino, deja que se evapore el alcohol, salpimienta y sirve. Va muy bien con carne o butifarra.'
      ]
    },
    ca: {
      title: 'Llengua de bou amb ceba i vi ranci',
      intro: 'Un bolet ferm que aguanta molt bé la cocció lenta amb ceba.',
      ingredients: ['500 g de llengües de bou', '2 cebes', '1 copa de vi ranci o blanc', '1 fulla de llorer', 'Oli d’oliva, sal i pebre'],
      steps: [
        'Neteja els bolets i treu-ne les agulles si són molt fosques. Si els exemplars són grossos, escalda’ls 2 minuts i llença l’aigua.',
        'Posa la ceba a la juliana amb el llorer a foc lent 20 minuts, fins que sigui daurada.',
        'Afegeix-hi els bolets trossejats i cou-los 10 minuts.',
        'Mulla amb el vi, deixa que s’evapori l’alcohol, salpebra i serveix. Lliga molt bé amb carn o botifarra.'
      ]
    }
  },
  {
    id: 'camperols-farcits', time: 30, serves: 4,
    species: ['agaricus-campestris'],
    es: {
      title: 'Champiñones silvestres rellenos',
      intro: 'Los sombreros grandes se rellenan con sus propios pies picados.',
      ingredients: ['12 champiñones silvestres grandes', '50 g de jamón en taquitos', '1 diente de ajo', 'Perejil', '2 cucharadas de pan rallado', 'Queso rallado (opcional)', 'Aceite de oliva y sal'],
      steps: [
        'Comprueba que las láminas sean rosadas o marrones (nunca blancas). Separa los pies y pícalos muy fino.',
        'Sofríe el ajo, el jamón y los pies picados 5 minutos. Añade perejil y el pan rallado.',
        'Rellena los sombreros, cúbrelos con un poco de queso si quieres y riégalos con un hilo de aceite.',
        'Hornea a 200 °C unos 15 minutos.'
      ]
    },
    ca: {
      title: 'Camperols farcits',
      intro: 'Els barrets grossos es farceixen amb els seus mateixos peus picats.',
      ingredients: ['12 camperols grossos', '50 g de pernil a daus', '1 gra d’all', 'Julivert', '2 cullerades de pa ratllat', 'Formatge ratllat (opcional)', 'Oli d’oliva i sal'],
      steps: [
        'Comprova que les làmines siguin rosades o marrons (mai blanques). Separa’n els peus i pica’ls molt fi.',
        'Sofregeix l’all, el pernil i els peus picats 5 minuts. Afegeix-hi julivert i el pa ratllat.',
        'Farceix els barrets, cobreix-los amb una mica de formatge si vols i amaneix-los amb un fil d’oli.',
        'Enforna a 200 °C uns 15 minuts.'
      ]
    }
  },
  {
    id: 'fredelugues-planxa', time: 15, serves: 2,
    species: ['tricholoma-portentosum'],
    es: {
      title: 'Capuchinas a la plancha con ajo',
      intro: 'De final de otoño, carnosas y con un ligero sabor a harina.',
      ingredients: ['400 g de capuchinas', '2 dientes de ajo', 'Perejil', 'Aceite de oliva virgen extra', 'Sal gruesa'],
      steps: [
        'Limpia las setas retirando la base del pie con tierra. Si son grandes, córtalas por la mitad.',
        'Ponlas en una plancha caliente con un hilo de aceite, 3 minutos por cada lado.',
        'Sírvelas con ajo y perejil picados en aceite y sal gruesa.'
      ]
    },
    ca: {
      title: 'Fredelugues a la planxa amb all',
      intro: 'De final de tardor, carnoses i amb un lleuger gust de farina.',
      ingredients: ['400 g de fredelugues', '2 grans d’all', 'Julivert', 'Oli d’oliva verge extra', 'Sal grossa'],
      steps: [
        'Neteja els bolets traient la base del peu amb terra. Si són grossos, talla’ls per la meitat.',
        'Posa’ls en una planxa calenta amb un fil d’oli, 3 minuts per cada costat.',
        'Serveix-los amb all i julivert picats amb oli i sal grossa.'
      ]
    }
  },
  {
    id: 'carlets-costella', time: 50, serves: 4,
    species: ['hygrophorus-russula'],
    es: {
      title: 'Higróforos rosados con costilla de cerdo',
      intro: 'Guiso de montaña: la seta absorbe todo el sabor de la carne.',
      ingredients: ['500 g de higróforos rosados', '600 g de costilla de cerdo troceada', '1 cebolla', '2 tomates maduros', '1 vaso de vino blanco', 'Aceite de oliva, sal y pimienta', 'Picada: 1 diente de ajo, 6 almendras tostadas, perejil'],
      steps: [
        'Salpimienta la costilla y dórala en una cazuela con aceite.',
        'Añade la cebolla picada y, cuando esté dorada, el tomate rallado. Deja reducir.',
        'Moja con el vino, cubre con agua y cuece tapado a fuego suave 20 minutos.',
        'Incorpora las setas limpias y troceadas y la picada. Cuece 15 minutos más.'
      ]
    },
    ca: {
      title: 'Carlets amb costella de porc',
      intro: 'Guisat de muntanya: el bolet absorbeix tot el gust de la carn.',
      ingredients: ['500 g de carlets', '600 g de costella de porc trossejada', '1 ceba', '2 tomàquets madurs', '1 got de vi blanc', 'Oli d’oliva, sal i pebre', 'Picada: 1 gra d’all, 6 ametlles torrades, julivert'],
      steps: [
        'Salpebra la costella i daura-la en una cassola amb oli.',
        'Afegeix-hi la ceba picada i, quan sigui daurada, el tomàquet ratllat. Deixa reduir.',
        'Mulla amb el vi, cobreix amb aigua i cou tapat a foc suau 20 minuts.',
        'Incorpora-hi els bolets nets i trossejats i la picada. Cou 15 minuts més.'
      ]
    }
  },
  {
    id: 'pollancrons-pernil', time: 15, serves: 2,
    species: ['agrocybe-aegerita'],
    es: {
      title: 'Setas de chopo salteadas con jamón',
      intro: 'Crujientes y con sabor a avellana; crecen en grupos sobre chopos y álamos.',
      ingredients: ['300 g de setas de chopo', '60 g de jamón en tiras', '1 diente de ajo', '1 chorrito de vino blanco', 'Aceite de oliva y sal'],
      steps: [
        'Usa los sombreros y la parte tierna del pie. Límpialos con un paño.',
        'Dora el ajo laminado y el jamón en una sartén con aceite.',
        'Añade las setas a fuego vivo y saltéalas 5 minutos. Moja con el vino, deja evaporar y sala si hace falta.'
      ]
    },
    ca: {
      title: 'Pollancrons saltats amb pernil',
      intro: 'Cruixents i amb gust d’avellana; creixen en grups sobre pollancres i àlbers.',
      ingredients: ['300 g de pollancrons', '60 g de pernil a tires', '1 gra d’all', '1 raig de vi blanc', 'Oli d’oliva i sal'],
      steps: [
        'Fes servir els barrets i la part tendra del peu. Neteja’ls amb un drap.',
        'Daura l’all a làmines i el pernil en una paella amb oli.',
        'Afegeix-hi els bolets a foc viu i saltija’ls 5 minuts. Mulla amb el vi, deixa evaporar i sala si cal.'
      ]
    }
  },
  {
    id: 'pollastre-cama-secs', time: 75, serves: 4,
    species: ['marasmius-oreades'],
    es: {
      title: 'Pollo con senderuelas',
      intro: 'Un guiso catalán tradicional; las senderuelas secas aportan muchísimo aroma.',
      ingredients: ['1 pollo troceado', '200 g de senderuelas frescas (o 30 g secas)', '1 cebolla', '2 tomates maduros', '1 vaso de vino rancio', 'Harina, aceite de oliva, sal y pimienta', 'Picada: 1 diente de ajo, 6 avellanas tostadas, perejil'],
      steps: [
        'Si son secas, hidrata las senderuelas 30 minutos en agua tibia (guarda el agua colada). Usa solo los sombreros.',
        'Salpimienta y enharina el pollo y dóralo en aceite. Resérvalo.',
        'En el mismo aceite haz un sofrito con la cebolla y el tomate.',
        'Vuelve a poner el pollo, moja con el vino y el agua de las setas (o caldo) y cuece tapado 30 minutos.',
        'Añade las senderuelas y la picada y cuece 15 minutos más.'
      ]
    },
    ca: {
      title: 'Pollastre amb cama-secs',
      intro: 'Un guisat català tradicional; els cama-secs secs aporten moltíssima aroma.',
      ingredients: ['1 pollastre a trossos', '200 g de cama-secs frescos (o 30 g secs)', '1 ceba', '2 tomàquets madurs', '1 got de vi ranci', 'Farina, oli d’oliva, sal i pebre', 'Picada: 1 gra d’all, 6 avellanes torrades, julivert'],
      steps: [
        'Si són secs, hidrata els cama-secs 30 minuts en aigua tèbia (guarda l’aigua colada). Fes servir només els barrets.',
        'Salpebra i enfarina el pollastre i daura’l amb oli. Reserva’l.',
        'Al mateix oli fes un sofregit amb la ceba i el tomàquet.',
        'Torna-hi el pollastre, mulla amb el vi i l’aigua dels bolets (o brou) i cou tapat 30 minuts.',
        'Afegeix-hi els cama-secs i la picada i cou 15 minuts més.'
      ]
    }
  },
  {
    id: 'remenat-moixernons', time: 15, serves: 2,
    species: ['calocybe-gambosa'],
    es: {
      title: 'Revuelto de perrechicos',
      intro: 'El plato más clásico de primavera en el norte: pocos ingredientes y mucho sabor.',
      ingredients: ['250 g de perrechicos', '4 huevos', '1 diente de ajo', 'Aceite de oliva y sal'],
      steps: [
        'Limpia los perrechicos con un paño y córtalos en láminas.',
        'Saltéalos con el ajo picado y un poco de aceite a fuego medio 5–6 minutos.',
        'Baja el fuego, añade los huevos batidos con sal y remueve hasta que cuajen jugosos.'
      ]
    },
    ca: {
      title: 'Remenat de moixernons',
      intro: 'El plat més clàssic de la primavera: pocs ingredients i molt de gust.',
      ingredients: ['250 g de moixernons', '4 ous', '1 gra d’all', 'Oli d’oliva i sal'],
      steps: [
        'Neteja els moixernons amb un drap i talla’ls a làmines.',
        'Saltija’ls amb l’all picat i una mica d’oli a foc mitjà 5–6 minuts.',
        'Abaixa el foc, afegeix-hi els ous batuts amb sal i remena fins que quallin sucosos.'
      ]
    }
  },
  {
    id: 'coca-bolets', time: 45, serves: 4,
    mixed: true, species: [],
    suggested: ['lactarius-sanguifluus', 'boletus-edulis', 'cantharellus-cibarius', 'craterellus-cornucopioides', 'pleurotus-ostreatus'],
    es: {
      title: 'Coca de setas',
      intro: 'Coca de masa fina con escalivada y setas de temporada.',
      ingredients: ['1 lámina de masa de pan o de coca (unos 300 g)', '300 g de setas variadas', '1 cebolla', '1 pimiento rojo', '1 diente de ajo', 'Tomillo', 'Aceite de oliva y sal'],
      steps: [
        'Pocha la cebolla y el pimiento en tiras con aceite a fuego lento 15 minutos.',
        'Saltea aparte las setas troceadas con el ajo hasta que pierdan el agua.',
        'Extiende la masa sobre papel de horno, reparte la verdura y las setas, añade tomillo, sal y un hilo de aceite.',
        'Hornea a 220 °C unos 15–20 minutos, hasta que la base esté crujiente.'
      ]
    },
    ca: {
      title: 'Coca de bolets',
      intro: 'Coca de massa fina amb verdura i bolets de temporada.',
      ingredients: ['1 làmina de massa de pa o de coca (uns 300 g)', '300 g de bolets variats', '1 ceba', '1 pebrot vermell', '1 gra d’all', 'Farigola', 'Oli d’oliva i sal'],
      steps: [
        'Posa la ceba i el pebrot a tires a foc lent amb oli 15 minuts.',
        'A part, saltija els bolets trossejats amb l’all fins que perdin l’aigua.',
        'Estén la massa sobre paper de forn, reparteix-hi la verdura i els bolets, afegeix-hi farigola, sal i un fil d’oli.',
        'Enforna a 220 °C uns 15–20 minuts, fins que la base sigui cruixent.'
      ]
    }
  }
);
