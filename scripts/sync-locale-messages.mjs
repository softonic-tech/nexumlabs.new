/**
 * Builds tigerlabz.com/messages/{en,es,fr,nl}.json from apps/storefront/messages
 * plus tiger-specific keys (landing layout copy aligned with Nexum Labs).
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)), '..')
const outDir = path.join(root, 'tigerlabz.com', 'messages')
const storefrontDir = path.join(root, 'apps', 'storefront', 'messages')

const LOCALES = ['en', 'es', 'fr', 'nl']

function loadStore(locale) {
  const p = path.join(storefrontDir, `${locale}.json`)
  return JSON.parse(fs.readFileSync(p, 'utf8'))
}

function build(locale, sf) {
  const c = sf.common
  const f = sf.footer
  const h = sf.home
  const m = sf.meta
  const mq = sf.marquee

  return {
    meta: {
      title: m.title,
      description: m.description,
    },
    marquee: mq,
    common: {
      brand: c.brand,
      brandTagline: h.bannerLede,
      languages: c.languages,
      switchLanguage: c.switchLanguage,
      menu: c.menu,
      closeMenu: c.closeMenu,
      cart: c.cart,
      search: {
        ...c.search,
        submit:
          { en: 'Search', es: 'Buscar', fr: 'Rechercher', nl: 'Zoeken' }[locale] ?? 'Search',
      },
      account: c.account,
      addToCart: c.addToCart,
      checkout: c.checkout,
      nav: {
        menu: c.menu,
        shop: c.menuShop,
        products: c.nav.products,
        bundles: c.nav.bundles,
        certificates: c.nav.coa,
        faq: c.nav.faq,
        blog: c.nav.blog,
        contact: c.nav.contact,
        primaryNav: c.primaryNav,
        home: locale === 'en' ? 'Home' : { es: 'Inicio', fr: 'Accueil', nl: 'Home' }[locale] ?? 'Home',
        buildStack: locale === 'en' ? 'Build a Stack' : { es: 'Arma tu stack', fr: 'Composer un stack', nl: 'Stapel samenstellen' }[locale],
        about: f.about,
        labStandards: locale === 'en' ? 'Lab standards' : { es: 'Estándares de laboratorio', fr: 'Normes laboratoire', nl: 'Labstandaarden' }[locale],
        coa: c.nav.coa,
        shipping: f.shipping,
        allProducts: f.allProducts,
        signIn: c.account.signIn,
        myAccount: locale === 'en' ? 'My account' : { es: 'Mi cuenta', fr: 'Mon compte', nl: 'Mijn account' }[locale],
        signInRegister: locale === 'en' ? 'Sign in / Register' : { es: 'Entrar / Registro', fr: 'Connexion / Inscription', nl: 'Inloggen / Registreren' }[locale],
        viewCart: locale === 'en' ? 'View cart' : { es: 'Ver carrito', fr: 'Voir le panier', nl: 'Winkelwagen bekijken' }[locale],
      },
      shopCategories: {
        all: f.allProducts,
        cognitive: locale === 'en' ? 'Cognitive' : { es: 'Cognitivo', fr: 'Cognitif', nl: 'Cognitief' }[locale],
        glp: locale === 'en' ? 'GLP research' : { es: 'Investigación GLP', fr: 'Recherche GLP', nl: 'GLP-onderzoek' }[locale],
        supplies: locale === 'en' ? 'Laboratory supplies' : { es: 'Material de laboratorio', fr: 'Fournitures labo', nl: 'Labbenodigdheden' }[locale],
        longevity: locale === 'en' ? 'Longevity' : { es: 'Longevidad', fr: 'Longévité', nl: 'Longevity' }[locale],
        recovery: locale === 'en' ? 'Recovery' : { es: 'Recuperación', fr: 'Récupération', nl: 'Herstel' }[locale],
        stacks: c.nav.bundles,
        skincare: locale === 'en' ? 'Skin care' : { es: 'Cuidado de la piel', fr: 'Soin de la peau', nl: 'Huidverzorging' }[locale],
      },
    },
    footer: {
      blurb: f.blurb,
      shopHeading: f.commerceHeading,
      supportHeading: f.helpHeading,
      infoHeading: f.legalHeading,
      products: c.nav.products,
      buildStack: locale === 'en' ? 'Build your stack' : { es: 'Arma tu stack', fr: 'Composer votre stack', nl: 'Stel je stack samen' }[locale],
      newArrivals: locale === 'en' ? 'New arrivals' : { es: 'Novedades', fr: 'Nouveautés', nl: 'Nieuw' }[locale],
      bestSellers: locale === 'en' ? 'Best sellers' : { es: 'Más vendidos', fr: 'Meilleures ventes', nl: 'Bestsellers' }[locale],
      contact: f.contact,
      faq: f.faq,
      shipping: f.shipping,
      returns: f.returns,
      privacy: f.privacy,
      terms: f.terms,
      disclaimer: f.disclaimerLead,
      rights: f.rights,
      madeIn: f.madeIn,
      ships: f.shipsEurope,
    },
    home: {
      trustLabel: h.trustLabel,
      trust: h.trust,
      bannerTitle: h.bannerTitle,
      bannerLede: h.bannerLede,
      bannerStrong: h.bannerStrong,
      bannerImageAlt: h.bannerImageAlt,
      ctaCatalog: h.ctaCatalog,
      ctaCertificates: h.ctaCertificates,
    },
    landing: {
      skipCategories: locale === 'en' ? 'Skip to categories' : { es: 'Saltar a categorías', fr: 'Aller aux catégories', nl: 'Naar categorieën' }[locale],
      filmAria: locale === 'en' ? 'Nexum Labs introduction' : { es: 'Introducción Nexum Labs', fr: 'Introduction Nexum Labs', nl: 'Introductie Nexum Labs' }[locale],
      heroEyebrow: locale === 'en' ? 'PRECISION RESEARCH' : { es: 'INVESTIGACIÓN DE PRECISIÓN', fr: 'RECHERCHE DE PRÉCISION', nl: 'PRECISIEONDERZOEK' }[locale],
      heroTitle: h.bannerTitle,
      heroTitleEm: h.bannerStrong,
      heroDescription: h.bannerLede,
      heroCta: h.ctaCatalog,
      signature: locale === 'en' ? 'THE NEXUM\nSIGNATURE' : { es: 'LA FIRMA\nNEXUM', fr: 'LA SIGNATURE\nNEXUM', nl: 'HET NEXUM\nHANDTEKENING' }[locale],
      chapterEyebrow: locale === 'en' ? '02 / THE COLLECTION' : { es: '02 / LA COLECCIÓN', fr: '02 / LA COLLECTION', nl: '02 / DE COLLECTIE' }[locale],
      chapterTitle: locale === 'en' ? 'Small scale.' : { es: 'Pequeña escala.', fr: 'Petite échelle.', nl: 'Kleine schaal.' }[locale],
      chapterTitleEm: locale === 'en' ? 'Infinite\ncuriosity.' : { es: 'Curiosidad\ninfinita.', fr: 'Curiosité\ninfinie.', nl: 'Oneindige\nnieuwsgierigheid.' }[locale],
      chapterLead: h.featuredTitle,
      chapterCta: h.featuredViewAll,
      conceptCaption: f.disclaimerLead,
      scrollCue: locale === 'en' ? 'Scroll to explore' : { es: 'Desplázate para explorar', fr: 'Faites défiler', nl: 'Scroll om te verkennen' }[locale],
      trustStrip: mq.items,
      capabilities: {
        eu: f.madeIn,
        dispatch: h.trust[1]?.title ?? 'Fast shipping',
        secure: f.trustSecureTitle,
        batch: h.trust[2]?.title ?? 'Batch traceability',
        support: f.trustSupportTitle,
        packaging: locale === 'en' ? 'Discreet packaging' : { es: 'Embalaje discreto', fr: 'Emballage discret', nl: 'Discrete verpakking' }[locale],
      },
      categoriesEyebrow: h.categoriesEyebrow,
      categoriesTitle: h.categoriesTitle,
      categoriesLead: h.certificatesLede,
      shopAll: h.featuredViewAll,
      explore: locale === 'en' ? 'Explore' : { es: 'Explorar', fr: 'Explorer', nl: 'Ontdekken' }[locale],
      viewLibrary: h.ctaCertificates,
      categories: [
        { key: 'cognitive', title: locale === 'en' ? 'Cognitive' : { es: 'Cognitivo', fr: 'Cognitif', nl: 'Cognitief' }[locale], body: locale === 'en' ? 'Nootropic and neuroprotective research peptides.' : { es: 'Péptidos de investigación nootrópicos y neuroprotectores.', fr: 'Peptides de recherche nootropiques et neuroprotecteurs.', nl: 'Nootropische en neuroprotectieve onderzoekspeptiden.' }[locale] },
        { key: 'glp', title: locale === 'en' ? 'GLP research' : { es: 'Investigación GLP', fr: 'Recherche GLP', nl: 'GLP-onderzoek' }[locale], body: locale === 'en' ? 'GLP-1, GIP and glucagon-axis research compounds.' : { es: 'Compuestos de investigación del eje GLP-1, GIP y glucagón.', fr: 'Composés de recherche sur les axes GLP-1, GIP et glucagon.', nl: 'Onderzoeksverbindingen voor GLP-1-, GIP- en glucagon-as.' }[locale] },
        { key: 'supplies', title: locale === 'en' ? 'Laboratory supplies' : { es: 'Material de laboratorio', fr: 'Fournitures labo', nl: 'Labbenodigdheden' }[locale], body: locale === 'en' ? 'Sterile bacteriostatic water and ancillary research consumables.' : { es: 'Agua bacteriostática estéril y consumibles de laboratorio.', fr: 'Eau bactériostatique stérile et consommables de laboratoire.', nl: 'Steriel bacteriostatisch water en labverbruik.' }[locale] },
        { key: 'longevity', title: locale === 'en' ? 'Longevity' : { es: 'Longevidad', fr: 'Longévité', nl: 'Longevity' }[locale], body: locale === 'en' ? 'Cellular energy, NAD pathway, and mitochondrial research.' : { es: 'Energía celular, vía NAD e investigación mitocondrial.', fr: 'Énergie cellulaire, voie NAD et recherche mitochondriale.', nl: 'Celenergie, NAD-pad en mitochondriaal onderzoek.' }[locale] },
        { key: 'recovery', title: locale === 'en' ? 'Recovery' : { es: 'Recuperación', fr: 'Récupération', nl: 'Herstel' }[locale], body: locale === 'en' ? 'Secretagogue and tissue-repair research peptides.' : { es: 'Péptidos secretagogos y de reparación tisular.', fr: 'Peptides sécrétagogues et de réparation tissulaire.', nl: 'Secretagoge en weefselherstel-peptiden.' }[locale] },
        { key: 'stacks', title: c.nav.bundles, body: locale === 'en' ? 'Curated multi-peptide stacks for advanced protocols.' : { es: 'Stacks multipéptido para protocolos avanzados.', fr: 'Stacks multi-peptides pour protocoles avancés.', nl: 'Samengestelde multi-peptide stacks.' }[locale] },
        { key: 'skincare', title: locale === 'en' ? 'Skin care' : { es: 'Cuidado de la piel', fr: 'Soin de la peau', nl: 'Huidverzorging' }[locale], body: locale === 'en' ? 'Copper peptides and related research compounds.' : { es: 'Péptidos de cobre y compuestos afines.', fr: 'Peptides cuivrés et composés associés.', nl: 'Koperpeptiden en verwante verbindingen.' }[locale] },
        { key: 'coa', title: c.nav.coa, body: h.certificatesLede },
      ],
      researchNotice: f.disclaimerLead,
      researchTitle: locale === 'en' ? 'For the lab.' : { es: 'Para el laboratorio.', fr: 'Pour le labo.', nl: 'Voor het lab.' }[locale],
      researchTitleAccent: locale === 'en' ? 'Not for human use.' : { es: 'No para uso humano.', fr: 'Pas pour usage humain.', nl: 'Niet voor menselijk gebruik.' }[locale],
      researchBody: f.disclaimer,
    },
    shop: {
      skipCatalogue: locale === 'en' ? 'Skip to catalogue' : { es: 'Saltar al catálogo', fr: 'Aller au catalogue', nl: 'Naar catalogus' }[locale],
      eyebrow: locale === 'en' ? 'Research today' : { es: 'Investiga hoy', fr: 'Recherchez aujourd’hui', nl: 'Onderzoek vandaag' }[locale],
      title: locale === 'en' ? 'Premium research' : { es: 'Investigación premium', fr: 'Recherche premium', nl: 'Premium onderzoek' }[locale],
      titleEm: locale === 'en' ? 'peptides' : { es: 'péptidos', fr: 'peptides', nl: 'peptiden' }[locale],
      lead: h.bannerLede,
      trustLab: h.trust[0]?.title ?? 'Lab reports',
      trustHplc: locale === 'en' ? 'HPLC tested' : { es: 'Análisis HPLC', fr: 'Testé HPLC', nl: 'HPLC-getest' }[locale],
      trustResearch: f.disclaimerLead,
      claims: [locale === 'en' ? 'Quality' : { es: 'Calidad', fr: 'Qualité', nl: 'Kwaliteit' }[locale], locale === 'en' ? 'Purity' : { es: 'Pureza', fr: 'Pureté', nl: 'Zuiverheid' }[locale], locale === 'en' ? 'Precision' : { es: 'Precisión', fr: 'Précision', nl: 'Precisie' }[locale]],
      brandSub: c.brand,
      brandEm: h.bannerLede,
      fullCatalogue: locale === 'en' ? 'Full catalogue' : { es: 'Catálogo completo', fr: 'Catalogue complet', nl: 'Volledige catalogus' }[locale],
      allProducts: f.allProducts,
      catalogueNote: f.disclaimer,
      complianceTitle: locale === 'en' ? 'For the lab.' : { es: 'Para el laboratorio.', fr: 'Pour le labo.', nl: 'Voor het lab.' }[locale],
      complianceEm: locale === 'en' ? 'Not for human use.' : { es: 'No para uso humano.', fr: 'Pas pour usage humain.', nl: 'Niet voor menselijk gebruik.' }[locale],
      sortFeatured: locale === 'en' ? 'Featured' : { es: 'Destacados', fr: 'À la une', nl: 'Uitgelicht' }[locale],
      sortBestsellers: locale === 'en' ? 'Bestsellers' : { es: 'Más vendidos', fr: 'Meilleures ventes', nl: 'Bestsellers' }[locale],
      sortPriceAsc: locale === 'en' ? 'Price ↑' : { es: 'Precio ↑', fr: 'Prix ↑', nl: 'Prijs ↑' }[locale],
      sortPriceDesc: locale === 'en' ? 'Price ↓' : { es: 'Precio ↓', fr: 'Prix ↓', nl: 'Prijs ↓' }[locale],
      sortName: locale === 'en' ? 'Name A–Z' : { es: 'Nombre A–Z', fr: 'Nom A–Z', nl: 'Naam A–Z' }[locale],
      verifiedDocs: locale === 'en' ? 'Verified docs' : { es: 'Docs verificados', fr: 'Docs vérifiés', nl: 'Geverifieerde docs' }[locale],
      researchGrade: locale === 'en' ? 'Research grade' : { es: 'Grado investigación', fr: 'Qualité recherche', nl: 'Onderzoeksgraad' }[locale],
      add: c.addToCart,
      added: locale === 'en' ? 'Added' : { es: 'Añadido', fr: 'Ajouté', nl: 'Toegevoegd' }[locale],
      loading: locale === 'en' ? 'Loading catalogue…' : { es: 'Cargando catálogo…', fr: 'Chargement du catalogue…', nl: 'Catalogus laden…' }[locale],
      noResults: locale === 'en' ? 'No compounds match that search.' : { es: 'Ningún compuesto coincide.', fr: 'Aucun composé ne correspond.', nl: 'Geen verbindingen gevonden.' }[locale],
      reset: locale === 'en' ? 'Reset filters' : { es: 'Restablecer filtros', fr: 'Réinitialiser', nl: 'Filters wissen' }[locale],
      complianceResearch: locale === 'en' ? 'Research use only' : { es: 'Solo uso en investigación', fr: 'Usage recherche uniquement', nl: 'Alleen onderzoeksgebruik' }[locale],
      complianceResearchEm: locale === 'en' ? 'Laboratory and in-vitro applications' : { es: 'Aplicaciones de laboratorio e in vitro', fr: 'Applications de laboratoire et in vitro', nl: 'Laboratorium- en in-vitrotoepassingen' }[locale],
      complianceNoHuman: locale === 'en' ? 'Not for human consumption' : { es: 'No para consumo humano', fr: 'Pas pour consommation humaine', nl: 'Niet voor menselijke consumptie' }[locale],
      complianceNoHumanEm: locale === 'en' ? 'No veterinary or clinical use' : { es: 'Sin uso veterinario ni clínico', fr: 'Pas d’usage vétérinaire ou clinique', nl: 'Geen veterinair of klinisch gebruik' }[locale],
      complianceDocs: locale === 'en' ? 'Documented purity' : { es: 'Pureza documentada', fr: 'Pureté documentée', nl: 'Gedocumenteerde zuiverheid' }[locale],
      complianceDocsEm: h.certificatesLede,
      complianceShip: h.trust[1]?.title ?? 'Fast shipping',
      complianceShipEm: h.trust[1]?.body ?? '',
      whatsappSupport: locale === 'en' ? 'WhatsApp support' : { es: 'Soporte WhatsApp', fr: 'Support WhatsApp', nl: 'WhatsApp-ondersteuning' }[locale],
      emailSupport: locale === 'en' ? 'Email support' : { es: 'Soporte por correo', fr: 'Support par e-mail', nl: 'E-mailondersteuning' }[locale],
      coaLibrary: c.nav.coa,
      freeShippingMarquee: mq.items.find((i) => i.toLowerCase().includes('250') || i.toLowerCase().includes('€')) ?? mq.items[mq.items.length - 1],
      promoCardStrong:
        locale === 'en'
          ? '15% off your first order'
          : { es: '15% en tu primer pedido', fr: '15 % sur votre première commande', nl: '15% korting op je eerste bestelling' }[locale],
      promoCardHint:
        locale === 'en'
          ? 'Use code NEXUM15 at checkout'
          : { es: 'Código NEXUM15 en el checkout', fr: 'Code NEXUM15 au paiement', nl: 'Code NEXUM15 bij afrekenen' }[locale],
      searchPlaceholder: c.search?.placeholder ?? 'Search products…',
      searchSubmit: { en: 'Search', es: 'Buscar', fr: 'Rechercher', nl: 'Zoeken' }[locale] ?? 'Search',
      assureCoaTitle: locale === 'en' ? 'Batch COAs' : { es: 'COA por lote', fr: 'COA par lot', nl: 'COA per batch' }[locale],
      assureCoaEm: h.certificatesLede?.slice(0, 80) ?? 'Every batch documented',
      assurePayTitle:
        locale === 'en' ? 'Secure checkout' : { es: 'Pago seguro', fr: 'Paiement sécurisé', nl: 'Veilig afrekenen' }[locale],
      assurePayEm:
        locale === 'en' ? 'Whop hosted payment' : { es: 'Pago alojado Whop', fr: 'Paiement Whop', nl: 'Whop-checkout' }[locale],
    },
    blog: {
      homeEyebrow: sf.blog.homeEyebrow,
      indexTitle: sf.blog.indexTitle,
      indexLede: sf.blog.indexLede,
      empty: sf.blog.empty,
    },
    faq: sf.faq,
    contact: sf.contact,
    about: sf.about,
    cart: sf.cart,
    checkout: sf.checkout,
    coa: sf.coa,
    signIn: sf.signIn,
    signUp: sf.signUp,
    legal: sf.legal,
    trust: sf.trust,
    floatingShop: c.nav.products,
    whatsapp: {
      order: locale === 'en' ? 'Hi Nexum Labs, I have a question about my order.' : { es: 'Hola Nexum Labs, tengo una pregunta sobre mi pedido.', fr: 'Bonjour Nexum Labs, j’ai une question sur ma commande.', nl: 'Hoi Nexum Labs, ik heb een vraag over mijn bestelling.' }[locale],
      shipment: locale === 'en' ? 'Hi Nexum Labs, I have a question about my shipment.' : { es: 'Hola Nexum Labs, tengo una pregunta sobre mi envío.', fr: 'Bonjour Nexum Labs, j’ai une question sur mon envoi.', nl: 'Hoi Nexum Labs, ik heb een vraag over mijn zending.' }[locale],
      coa: locale === 'en' ? 'Hi Nexum Labs, I would like the COA for' : { es: 'Hola Nexum Labs, me gustaría el COA de', fr: 'Bonjour Nexum Labs, je souhaite le COA pour', nl: 'Hoi Nexum Labs, ik wil het COA voor' }[locale],
    },
  }
}

fs.mkdirSync(outDir, { recursive: true })
for (const locale of LOCALES) {
  const sf = loadStore(locale)
  const data = build(locale, sf)
  fs.writeFileSync(path.join(outDir, `${locale}.json`), `${JSON.stringify(data, null, 2)}\n`)
}
console.log(`Wrote ${LOCALES.length} locale files to ${outDir}`)