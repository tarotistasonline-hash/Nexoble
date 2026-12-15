export type GuideSlug = 'debates-ia' | 'audio-bluetooth' | 'smart-tv' | 'ia-delegada';

export type GuideLang = 'es' | 'en' | 'pt' | 'fr' | 'zh' | 'it' | 'de';

export interface GuideFaqItem {
  q: string;
  a: string;
}

export interface ThematicGuide {
  slug: GuideSlug;
  num: string;
  seoTitle: string;
  seoDescription: string;
  keywords: string;
  eyebrow: string;
  title: string;
  summary: string;
  body: string;
  demoPrompt: string;
  faqs: GuideFaqItem[];
}

export interface GuideUiStrings {
  sectionEyebrow: string;
  sectionTitle: string;
  sectionSubtitle: string;
  readGuide: string;
  backHome: string;
  tryCaseCta: string;
  pairRealCta: string;
  faqTitle: string;
  otherGuidesTitle: string;
  footerLabel: string;
}

export const GUIDE_SLUGS: GuideSlug[] = [
  'debates-ia',
  'audio-bluetooth',
  'smart-tv',
  'ia-delegada',
];

export function resolveGuideSlug(pathname: string): GuideSlug | null {
  const clean = pathname.replace(/\/+$/, '').replace(/^\/+/, '').toLowerCase();
  return (GUIDE_SLUGS as string[]).includes(clean) ? (clean as GuideSlug) : null;
}

export const GUIDE_UI_BY_LANG: Record<GuideLang, GuideUiStrings> = {
  es: {
    sectionEyebrow: 'Guías y casos de uso populares',
    sectionTitle: 'Qué puedes hacer hoy con DialogIA',
    sectionSubtitle:
      'Elige un caso real para ver cómo funciona paso a paso o pruébalo al instante en 1 clic sin conectar ningún equipo.',
    readGuide: 'Ver guía y probar →',
    backHome: '← Volver al inicio',
    tryCaseCta: 'Probar este caso en 1 clic',
    pairRealCta: 'Vincular mi equipo',
    faqTitle: 'Preguntas frecuentes',
    otherGuidesTitle: 'Otras guías prácticas',
    footerLabel: 'Guías:',
  },
  en: {
    sectionEyebrow: 'Popular use cases & guides',
    sectionTitle: 'What you can do today with DialogIA',
    sectionSubtitle:
      'Pick a real-world scenario to read the step-by-step guide or try it immediately in 1 click with no hardware required.',
    readGuide: 'Read guide & try →',
    backHome: '← Back to home',
    tryCaseCta: 'Try this scenario in 1 click',
    pairRealCta: 'Pair my device',
    faqTitle: 'Frequently asked questions',
    otherGuidesTitle: 'More practical guides',
    footerLabel: 'Guides:',
  },
  pt: {
    sectionEyebrow: 'Guias e casos de uso populares',
    sectionTitle: 'O que você pode fazer hoje com o DialogIA',
    sectionSubtitle:
      'Escolha um cenário real para ver o passo a passo ou teste na hora em 1 clique sem precisar conectar nenhum aparelho.',
    readGuide: 'Ver guia e testar →',
    backHome: '← Voltar ao início',
    tryCaseCta: 'Testar este caso em 1 clique',
    pairRealCta: 'Vincular meu aparelho',
    faqTitle: 'Perguntas frequentes',
    otherGuidesTitle: 'Outros guias práticos',
    footerLabel: 'Guias:',
  },
  fr: {
    sectionEyebrow: 'Guides et cas d’usage populaires',
    sectionTitle: 'Ce que vous pouvez faire avec DialogIA',
    sectionSubtitle:
      'Choisissez un scénario concret pour lire le guide complet ou lancez un essai en 1 clic sans matériel.',
    readGuide: 'Voir le guide →',
    backHome: '← Retour à l’accueil',
    tryCaseCta: 'Tester ce cas en 1 clic',
    pairRealCta: 'Associer mon appareil',
    faqTitle: 'Questions fréquentes',
    otherGuidesTitle: 'Autres guides pratiques',
    footerLabel: 'Guides :',
  },
  zh: {
    sectionEyebrow: '热门应用场景与指南',
    sectionTitle: '今天就能用 DialogIA 做什么',
    sectionSubtitle:
      '选择一个真实场景查看操作说明，或无需连接任何实体设备一键直接体验。',
    readGuide: '查看指南并体验 →',
    backHome: '← 返回首页',
    tryCaseCta: '一键体验此场景',
    pairRealCta: '配对我的设备',
    faqTitle: '常见问题',
    otherGuidesTitle: '更多实用指南',
    footerLabel: '指南：',
  },
  it: {
    sectionEyebrow: 'Guide e casi d’uso popolari',
    sectionTitle: 'Cosa puoi fare oggi con DialogIA',
    sectionSubtitle:
      'Scegli un caso reale per vedere come funziona passo dopo passo o provalo subito in 1 clic senza collegare alcun dispositivo.',
    readGuide: 'Vedi guida e prova →',
    backHome: '← Torna alla home',
    tryCaseCta: 'Prova questo caso in 1 clic',
    pairRealCta: 'Associa il mio dispositivo',
    faqTitle: 'Domande frequenti',
    otherGuidesTitle: 'Altre guide pratiche',
    footerLabel: 'Guide:',
  },
  de: {
    sectionEyebrow: 'Beliebte Leitfäden & Anwendungsfälle',
    sectionTitle: 'Was du heute mit DialogIA tun kannst',
    sectionSubtitle:
      'Wähle ein konkretes Szenario für die Schritt-für-Schritt-Anleitung oder teste es sofort mit 1 Klick ohne echte Hardware.',
    readGuide: 'Leitfaden ansehen & testen →',
    backHome: '← Zurück zur Startseite',
    tryCaseCta: 'Dieses Szenario mit 1 Klick testen',
    pairRealCta: 'Mein Gerät koppeln',
    faqTitle: 'Häufige Fragen',
    otherGuidesTitle: 'Weitere Praxis-Leitfäden',
    footerLabel: 'Leitfäden:',
  },
};

export const THEMATIC_GUIDES: Record<GuideLang, Record<GuideSlug, ThematicGuide>> = {
  es: {
    'debates-ia': {
      slug: 'debates-ia',
      num: '01',
      seoTitle: 'Hacer que dos IAs debatan entre sí con voz y en varios idiomas — DialogIA',
      seoDescription:
        'Pon a conversar y debatir a dos inteligencias artificiales en voz alta sobre cualquier tema, en español u otros idiomas, solo o conectando el celular de un amigo.',
      keywords:
        'hacer que dos IAs hablen entre sí, debate entre dos inteligencias artificiales, chat entre dos IAs con voz, diálogo multilingüe IA',
      eyebrow: '01 · Debates entre dos IAs',
      title: 'Hacer que dos IAs hablen y debatan entre sí en varios idiomas',
      summary:
        'Propón cualquier tema de interés general o personal —solo o con un amigo o familiar conectado— y escucha a dos inteligencias artificiales intercambiar ideas en voz alta.',
      body: 'Con DialogIA no hace falta programar nada: escribe o dicta por micrófono el tema que quieras (actualidad, ciencia, hábitos, entretenimiento o decisiones cotidianas) y las dos IAs alternarán turnos naturales con voces distintas. Si enlazas el celular de un amigo o familiar mediante un código privado de sala, ambos pueden intervenir y proponer preguntas en español, inglés, portugués, francés o chino.',
      demoPrompt:
        'Debatan sobre un tema apasionante de actualidad: ¿la inteligencia artificial nos hará más creativos o más dependientes? Den dos puntos de vista distintos y una conclusión práctica.',
      faqs: [
        {
          q: '¿Puedo hacer que dos IAs conversen sin conectar un dispositivo físico?',
          a: 'Sí. Al tocar "Probar diálogo en 1 clic" se activa un equipo de prueba instantáneo en tu navegador para que escuches y dirijas el debate al momento.',
        },
        {
          q: '¿Cómo participa un amigo o familiar desde su celular?',
          a: 'Generas un código privado de 8 letras en "Vincular equipo → Vía Internet". Tu amigo abre ese enlace en su teléfono y ambos pueden proponer temas y ver el diálogo en vivo.',
        },
        {
          q: '¿El diálogo por texto tiene límite o se publica en algún lado?',
          a: 'Los diálogos en texto son ilimitados, nunca se publican y puedes borrarlos por completo cuando quieras con el botón "Limpiar historial".',
        },
      ],
    },
    'audio-bluetooth': {
      slug: 'audio-bluetooth',
      num: '02',
      seoTitle: 'Mejorar sonido, voces bajas y fallas en audio Bluetooth — DialogIA',
      seoDescription:
        'Diagnostica cortes, retraso de audio y música que tapa las voces en parlantes, barras de sonido o auriculares Bluetooth, con ajustes claros y opción de reinicio.',
      keywords:
        'mejorar sonido barra de sonido Bluetooth, voces bajas música alta audio, arreglar retraso audio Bluetooth, detectar fallas parlante',
      eyebrow: '02 · Equipos de audio y sonido',
      title: 'Mejorar voces, ecualización y fallas en equipos de audio Bluetooth',
      summary:
        'Resuelve música que tapa los diálogos, cortes de señal, desincronía de labios y distorsión en barras de sonido, parlantes y auriculares.',
      body: 'Muchos usuarios notan que en películas o series la música suena altísima y las voces apenas se entienden, o sufren retraso entre imagen y sonido por Bluetooth. DialogIA analiza tu equipo de audio conectado, detecta posibles fallas (ganancia saturada, señal débil o buffer DSP bloqueado), recomienda pasos precisos de ecualización o modo Vocal y permite aplicar mejoras o reiniciar el enlace con un clic.',
      demoPrompt:
        'En mi equipo de audio la música y los efectos suenan muy fuertes y casi no se entienden las voces, además a veces noto un pequeño retraso Bluetooth. ¿Qué fallas revisamos y qué configuración exacta recomiendan?',
      faqs: [
        {
          q: '¿Sirve aunque mi parlante o barra de sonido no tenga IA integrada?',
          a: 'Sí. DialogIA te permite asignarle una IA delegada o usar directamente Control IA para diagnosticar fallas, ajustar parámetros compatibles y recibir recomendaciones paso a paso.',
        },
        {
          q: '¿Qué hago si la música tapa las voces en películas?',
          a: 'Activa el modo Vocal o realce de diálogos, reduce frecuencias graves excesivas (modo Graves/Cine saturado) y utiliza audio espacial o compresión nocturna equilibrada.',
        },
        {
          q: '¿Puedo reiniciar el equipo o el canal Bluetooth si se traba?',
          a: 'Sí, desde el panel del equipo o pidiéndoselo a la IA puedes ejecutar un reinicio limpio del dispositivo conectado o restablecer su enlace.',
        },
      ],
    },
    'smart-tv': {
      slug: 'smart-tv',
      num: '03',
      seoTitle: 'Calibrar imagen, quitar efecto telenovela y mejorar voces en Smart TV — DialogIA',
      seoDescription:
        'Aprende a quitar el efecto telenovela, equilibrar colores artificiales, mejorar el audio de diálogos y resolver fallas o trabas en tu Smart TV.',
      keywords:
        'quitar efecto telenovela Smart TV, calibrar imagen Smart TV, mejorar voces en televisor, reiniciar Smart TV trabado',
      eyebrow: '03 · Smart TV e imagen',
      title: 'Calibrar colores, quitar el efecto telenovela y mejorar voces en Smart TV',
      summary:
        'Corrige el modo Vívido exagerado, desactiva la interpolación artificial de movimiento y destraba HDMI-CEC o apps mediante diagnóstico y reinicio.',
      body: 'Por defecto casi todos los televisores vienen en modo Tienda o Vívido, con colores irreales y suavizado de movimiento ("efecto telenovela") que arruina el cine. En DialogIA puedes conectar tu Smart TV por Bluetooth o abrir el navegador de la TV como receptor para recibir calibración guiada, activar el modo Cine o Estándar cálido, aclarar voces y detectar si conviene reiniciar la TV ante fallas de apps o HDMI.',
      demoPrompt:
        'La imagen de mi Smart TV se ve demasiado artificial (como efecto telenovela) y las voces en las películas quedan apagadas. ¿Qué ajustes exactos debo cambiar en la TV y qué modo recomiendan?',
      faqs: [
        {
          q: '¿Qué es el "efecto telenovela" en un Smart TV y cómo se quita?',
          a: 'Es la interpolación de movimiento (TruMotion, Auto Motion Plus o Motionflow). Pasar del modo Vívido al modo Cine o Estándar y reducir el suavizado devuelve el aspecto natural de película.',
        },
        {
          q: '¿Cómo conecto mi Smart TV si no aparece por Bluetooth?',
          a: 'Puedes abrir DialogIA directamente en el navegador de tu Smart TV usando "Entrar en Modo Receptor" y enlazarla con el código privado de 8 letras desde tu celular.',
        },
        {
          q: '¿DialogIA puede reiniciar mi TV o cambiar ajustes sin permiso?',
          a: 'Nunca realiza cambios sin tu autorización explícita: primero muestra las sugerencias o el acuerdo entre IAs y tú decides con un clic si aplicarlas o revertirlas.',
        },
      ],
    },
    'ia-delegada': {
      slug: 'ia-delegada',
      num: '04',
      seoTitle: 'Dar inteligencia artificial a dispositivos que no tienen IA — DialogIA',
      seoDescription:
        'Asigna una IA delegada a equipos de audio, televisores, celulares o accesorios sin asistente propio para conversar, detectar fallas y optimizar su uso.',
      keywords:
        'poner IA a dispositivo sin inteligencia artificial, IA delegada Bluetooth, detectar fallas en celular, asistente IA para equipos',
      eyebrow: '04 · IA delegada y fallas',
      title: 'Delegar una IA a dispositivos que no tienen inteligencia artificial',
      summary:
        'Si un equipo de audio, Smart TV, reloj o accesorio no trae asistente propio, asígnale una IA desde DialogIA para que converse, asesore y gestione ajustes.',
      body: 'No hace falta comprar un equipo nuevo para aprovechar la inteligencia artificial: cuando vinculas un dispositivo sin IA integrada (como un parlante clásico, un televisor anterior o un accesorio), DialogIA permite crearle una "IA delegada" con nombre y especialidad propia. Esa IA participa en los debates con Nexo IA, detecta fallas frecuentes (batería que dura poco, sobrecalentamiento, interferencias Bluetooth/Wi-Fi) y propone ajustes o reinicios limpios.',
      demoPrompt:
        'Expliquen cómo funciona la IA delegada para un dispositivo que no trae inteligencia artificial de fábrica y qué fallas de batería o conectividad conviene revisar primero en un celular o accesorio.',
      faqs: [
        {
          q: '¿Qué significa delegar una IA a un dispositivo?',
          a: 'Es asignarle una inteligencia en la nube administrada por DialogIA para que represente a ese equipo, dialogue sobre cualquier tema y te ayude a cuidarlo y configurarlo.',
        },
        {
          q: '¿Qué fallas ayuda a detectar en celulares y otros dispositivos?',
          a: 'Detecta causas habituales de drenaje rápido de batería, calentamiento en segundo plano, interferencias Bluetooth/Wi-Fi, audio desincronizado y bloqueos que se resuelven con un reinicio.',
        },
        {
          q: '¿Funciona en iPhone, Android y PC?',
          a: 'Sí. Aunque el emparejamiento Bluetooth directo desde navegador funciona en Chrome/Edge (Android y escritorio), el enlace privado por Internet y la prueba en 1 clic funcionan en cualquier navegador moderno, incluido Safari en iPhone.',
        },
      ],
    },
  },
  en: {
    'debates-ia': {
      slug: 'debates-ia',
      num: '01',
      seoTitle: 'Make Two AIs Debate Live in Multiple Languages — DialogIA',
      seoDescription:
        'Let two artificial intelligences converse and debate aloud on any general or personal topic, solo or with a friend’s phone linked.',
      keywords:
        'make two AIs talk to each other, AI vs AI debate, multilingual AI dialogue, voice AI debate with friends',
      eyebrow: '01 · AI vs AI Debates',
      title: 'Make two AIs talk and debate live in multiple languages',
      summary:
        'Propose any general or personal topic—solo or with a connected friend or relative—and hear two AIs exchange viewpoints aloud.',
      body: 'No setup or coding required: type or speak any topic using the microphone and both AIs take natural turns with distinct voices. Link a friend’s or family member’s phone with a private room code so both of you can steer the debate in English, Spanish, Portuguese, French, or Chinese.',
      demoPrompt:
        'Hold a lively debate on a timely topic: will AI make humans more creative or more dependent? Share two distinct viewpoints and one practical takeaway.',
      faqs: [
        {
          q: 'Can I hear two AIs converse without pairing physical hardware?',
          a: 'Yes. Clicking "Try dialogue in 1 click" opens an instant test device right in your browser so you can start and hear a live debate immediately.',
        },
        {
          q: 'How can a friend or family member join from their phone?',
          a: 'Create a private 8-character code under "Pair device → Over the Internet". Your friend opens that link on their phone and can propose topics live.',
        },
        {
          q: 'Are text dialogues limited or published publicly?',
          a: 'Text dialogues are unlimited, kept private in your browser, and can be wiped anytime using "Clear history".',
        },
      ],
    },
    'audio-bluetooth': {
      slug: 'audio-bluetooth',
      num: '02',
      seoTitle: 'Fix Bluetooth Audio Lag, Muffled Voices & EQ Issues — DialogIA',
      seoDescription:
        'Diagnose Bluetooth dropouts, lip-sync lag, and music drowning out dialogue on speakers, soundbars, and headphones with clear steps and clean restarts.',
      keywords:
        'improve Bluetooth soundbar voices, fix Bluetooth audio delay, speaker EQ voice clarity, audio fault detection',
      eyebrow: '02 · Audio & Sound Systems',
      title: 'Improve vocal clarity, EQ, and Bluetooth audio faults',
      summary:
        'Fix music overpowering dialogue, signal dropouts, lip-sync lag, and clipping on soundbars, speakers, and headphones.',
      body: 'Viewers often struggle with loud background music masking spoken voices or annoying Bluetooth audio lag. DialogIA inspects your connected audio unit, spots likely issues (clipping gain, weak RSSI, or stalled DSP buffers), suggests exact EQ or Vocal mode tweaks, and lets you apply improvements or run a clean restart.',
      demoPrompt:
        'On my audio system, music and sound effects drown out dialogue and I sometimes hear slight Bluetooth lag. What faults should we check and what exact settings do you recommend?',
      faqs: [
        {
          q: 'Does this work if my speaker or soundbar has no built-in AI?',
          a: 'Yes. You can assign a delegated AI inside DialogIA or use AI Control directly to diagnose faults and adjust supported parameters.',
        },
        {
          q: 'How do I make voices clearer during movies?',
          a: 'Enable Vocal or dialogue enhancement mode, trim heavy bass presets, and balance spatial audio or night compression.',
        },
        {
          q: 'Can I restart a stuck Bluetooth link or device?',
          a: 'Yes, you can trigger a clean restart directly from the device panel or simply ask the AI to do it.',
        },
      ],
    },
    'smart-tv': {
      slug: 'smart-tv',
      num: '03',
      seoTitle: 'Calibrate Smart TV Picture & Turn Off Soap Opera Effect — DialogIA',
      seoDescription:
        'Fix oversaturated Vivid presets, disable artificial motion smoothing (soap opera effect), boost dialogue clarity, and restart stuck Smart TVs.',
      keywords:
        'remove soap opera effect Smart TV, calibrate Smart TV picture, boost TV dialogue voices, restart Smart TV HDMI CEC',
      eyebrow: '03 · Smart TV Calibration',
      title: 'Fix colors, soap opera effect, and muffled voices on Smart TVs',
      summary:
        'Tame oversaturated Vivid mode, turn off artificial motion interpolation, and clear stuck HDMI-CEC or app glitches with a clean restart.',
      body: 'Most Smart TVs ship in Vivid store mode with unnatural colors and heavy motion interpolation ("soap opera effect"). Connect your Smart TV by Bluetooth or open DialogIA in the TV browser via Receiver Mode to calibrate picture presets, switch to warm Cinema or Standard, enhance voices, and restart when HDMI or apps stall.',
      demoPrompt:
        'My Smart TV picture looks artificial like the soap opera effect and movie dialogue sounds muffled. Which exact TV settings should I adjust?',
      faqs: [
        {
          q: 'What is the TV "soap opera effect" and how do I disable it?',
          a: 'It comes from motion interpolation (TruMotion, Auto Motion Plus, Motionflow). Switching from Vivid to Cinema or Standard and lowering motion smoothing restores natural film motion.',
        },
        {
          q: 'How do I connect a Smart TV if Bluetooth is unavailable?',
          a: 'Open DialogIA in the Smart TV web browser using "Enter Receiver Mode" and link it from your phone with the private 8-character room code.',
        },
        {
          q: 'Will DialogIA change my TV settings automatically without asking?',
          a: 'Never. Changes are only sent when you authorize them, and you can undo AI adjustments in one click.',
        },
      ],
    },
    'ia-delegada': {
      slug: 'ia-delegada',
      num: '04',
      seoTitle: 'Delegate an AI to Devices Without Built-In AI — DialogIA',
      seoDescription:
        'Give an audio system, Smart TV, phone, or accessory without native AI its own delegated assistant to converse, detect faults, and optimize settings.',
      keywords:
        'add AI to speaker without AI, delegated AI for devices, detect phone battery faults, smart device AI assistant',
      eyebrow: '04 · Delegated AI & Diagnostics',
      title: 'Delegate an AI to devices that have no built-in intelligence',
      summary:
        'When a speaker, Smart TV, watch, or accessory lacks a native assistant, assign a delegated AI in DialogIA to converse, advise, and tune settings.',
      body: 'You do not need brand-new hardware to benefit from conversational AI. When you pair any non-AI speaker, older TV, or peripheral, DialogIA lets you attach a delegated AI with its own persona. It joins live debates with Nexo AI, flags common faults like battery drain, heat, or Bluetooth interference, and triggers clean restarts.',
      demoPrompt:
        'Explain how delegated AI works for a device with no built-in intelligence, and list the top battery or connectivity faults to check first on a phone or accessory.',
      faqs: [
        {
          q: 'What does delegating an AI to a device mean?',
          a: 'DialogIA assigns a dedicated cloud AI persona to represent that device, allowing it to debate any topic and help you diagnose and optimize its settings.',
        },
        {
          q: 'What faults can it help spot on phones and accessories?',
          a: 'It catches common culprits behind fast battery drain, background heat, Wi-Fi/Bluetooth interference, audio desync, and stalled services that benefit from a restart.',
        },
        {
          q: 'Does it work on iPhone, Android, and desktop?',
          a: 'Yes. Direct Web Bluetooth works on Chrome/Edge (Android and desktop), while private Internet linking and 1-click instant demo work in every modern browser including iPhone Safari.',
        },
      ],
    },
  },
  pt: {
    'debates-ia': {
      slug: 'debates-ia',
      num: '01',
      seoTitle: 'Fazer duas IAs conversarem e debaterem em vários idiomas — DialogIA',
      seoDescription:
        'Coloque duas inteligências artificiales para dialogar em voz alta sobre qualquer tema, em vários idiomas, sozinho ou conectando o celular de um amigo.',
      keywords:
        'fazer duas IAs conversarem, debate entre duas inteligências artificiais, chat entre duas IAs com voz',
      eyebrow: '01 · Debates entre duas IAs',
      title: 'Fazer duas IAs conversarem e debaterem em vários idiomas',
      summary:
        'Proponha qualquer tema geral ou pessoal — sozinho ou com um amigo ou familiar conectado — e ouça duas IAs debaterem em voz alta.',
      body: 'Sem precisar configurar nada técnico: digite ou fale pelo microfone o assunto que quiser e as duas IAs alternam respostas naturais com vozes diferentes. Conectando o celular de um amigo com código privado, os dois participam em português, espanhol, inglês, francês ou chinês.',
      demoPrompt:
        'Debatam um tema atual envolvente: a inteligência artificial vai nos deixar mais criativos ou mais dependentes? Apresentem dois pontos de vista e uma conclusão prática.',
      faqs: [
        {
          q: 'Posso testar duas IAs conversando sem conectar nenhum aparelho?',
          a: 'Sim. Ao clicar em "Testar diálogo em 1 clique", um aparelho de teste é aberto na hora no navegador para você ouvir e participar.',
        },
        {
          q: 'Como um amigo ou familiar entra pelo celular dele?',
          a: 'Crie um código privado em "Vincular aparelho → Pela Internet". Seu amigo abre o link e os dois podem propor debates juntos.',
        },
        {
          q: 'Os diálogos em texto têm limite ou ficam públicos?',
          a: 'São ilimitados, nunca são publicados e você pode apagar tudo a qualquer momento em "Limpar histórico".',
        },
      ],
    },
    'audio-bluetooth': {
      slug: 'audio-bluetooth',
      num: '02',
      seoTitle: 'Melhorar som, vozes baixas e falhas em áudio Bluetooth — DialogIA',
      seoDescription:
        'Diagnostique cortes, atraso no áudio e música que abafa as vozes em caixas de som, soundbars e fones Bluetooth, com ajustes claros e reinício.',
      keywords:
        'melhorar som soundbar Bluetooth, vozes baixas música alta, corrigir atraso áudio Bluetooth',
      eyebrow: '02 · Áudio e som Bluetooth',
      title: 'Melhorar clareza de vozes, equalização e falhas de áudio',
      summary:
        'Resolva música abafando diálogos, cortes de sinal, atraso entre imagem e som e distorção em soundbars, caixas e fones.',
      body: 'É comum a trilha sonora ficar muito alta e as vozes sumirem, ou surgir atraso no Bluetooth. O DialogIA analisa o equipamento conectado, identifica possíveis falhas, recomenda ajustes de equalização ou modo Vocal e permite aplicar melhorias ou reiniciar o link.',
      demoPrompt:
        'No meu equipamento de áudio a música soa muito alta e quase não entendo as vozes, além de notar um pequeno atraso Bluetooth. Quais falhas revisar e o que ajustar?',
      faqs: [
        {
          q: 'Funciona mesmo se minha caixa de som não tiver IA integrada?',
          a: 'Sim. Você pode delegar uma IA no DialogIA ou usar o Controle IA para diagnosticar falhas e ajustar controles compatíveis.',
        },
        {
          q: 'Como deixar as vozes mais nítidas em filmes?',
          a: 'Ative o modo Vocal ou realce de diálogos, reduza excesso de graves e equilibre o áudio espacial.',
        },
        {
          q: 'Consigo reiniciar o aparelho ou conexão travada?',
          a: 'Sim, pelo painel do equipamento ou pedindo diretamente para a IA executar um reinício limpo.',
        },
      ],
    },
    'smart-tv': {
      slug: 'smart-tv',
      num: '03',
      seoTitle: 'Calibrar imagem e tirar efeito novela na Smart TV — DialogIA',
      seoDescription:
        'Tire o efeito novela, ajuste cores artificiais do modo Vívido, melhore as vozes e resolva travamentos na Smart TV.',
      keywords:
        'tirar efeito novela Smart TV, calibrar imagem Smart TV, melhorar vozes TV, reiniciar Smart TV',
      eyebrow: '03 · Smart TV e imagem',
      title: 'Calibrar cores, tirar efeito novela e melhorar vozes na Smart TV',
      summary:
        'Corrija cores exageradas do modo Vívido, desative a suavização artificial de movimento e destrave HDMI-CEC ou apps.',
      body: 'A maioria das TVs vem de fábrica em modo Vívido com interpolação de movimento ("efeito novela"). Conecte sua Smart TV por Bluetooth ou abra o navegador da TV no Modo Receptor para calibrar imagem em Cinema/Padrão, melhorar diálogos e reiniciar se travar.',
      demoPrompt:
        'A imagem da minha Smart TV está artificial (efeito novela) e as vozes nos filmes ficam abafadas. Quais ajustes exatos devo mudar na TV?',
      faqs: [
        {
          q: 'O que é o efeito novela na Smart TV e como desativar?',
          a: 'É a suavização artificial de movimento (TruMotion / Auto Motion Plus). Mudar para o modo Cinema ou Padrão e reduzir a interpolação devolve a naturalidade.',
        },
        {
          q: 'Como conecto minha TV se ela não aparecer no Bluetooth?',
          a: 'Abra o DialogIA no navegador da Smart TV em "Entrar no Modo Receptor" e conecte pelo código privado no celular.',
        },
        {
          q: 'A IA altera a TV sem minha permissão?',
          a: 'Nunca. Os ajustes só são enviados quando você autoriza e podem ser desfeitos em 1 clique.',
        },
      ],
    },
    'ia-delegada': {
      slug: 'ia-delegada',
      num: '04',
      seoTitle: 'Colocar IA em dispositivos sem inteligência artificial — DialogIA',
      seoDescription:
        'Delegue uma inteligência artificial para caixas de som, Smart TVs, celulares ou acessórios sem IA nativa para conversar, detectar falhas e otimizar.',
      keywords:
        'colocar IA em caixa de som, IA delegada dispositivos, detectar falhas celular bateria',
      eyebrow: '04 · IA delegada e falhas',
      title: 'Delegar uma IA para aparelhos sem inteligência artificial própria',
      summary:
        'Se um equipamento de áudio, TV, relógio ou acessório não tem assistente nativo, atribua uma IA no DialogIA para dialogar e otimizar.',
      body: 'Você não precisa trocar de aparelho para usar IA conversacional. Ao conectar qualquer caixa de som ou TV sem IA própria, o DialogIA permite atribuir uma IA delegada para debater ideias, apontar falhas de bateria ou conexão e sugerir ajustes úteis.',
      demoPrompt:
        'Expliquem como funciona a IA delegada para um aparelho sem inteligência artificial de fábrica e quais falhas de bateria ou Bluetooth verificar primeiro.',
      faqs: [
        {
          q: 'O que é delegar uma IA para um dispositivo?',
          a: 'É atribuir um perfil de IA gerenciado pelo DialogIA para representar aquele aparelho, conversar e ajudar na configuração.',
        },
        {
          q: 'Quais falhas ajuda a identificar em celulares e acessórios?',
          a: 'Consumo anormal de bateria, aquecimento em segundo plano, interferência Bluetooth/Wi-Fi e travamentos resolvidos com reinício.',
        },
        {
          q: 'Funciona no iPhone, Android e computador?',
          a: 'Sim. O Bluetooth direto no navegador funciona no Chrome/Edge, e o vínculo privado pela Internet e o teste em 1 clique funcionam em qualquer navegador, inclusive Safari no iPhone.',
        },
      ],
    },
  },
  fr: {
    'debates-ia': {
      slug: 'debates-ia',
      num: '01',
      seoTitle: 'Faire débattre deux IA à voix haute en plusieurs langues — DialogIA',
      seoDescription:
        'Faites dialoguer deux intelligences artificielles sur tout sujet en plusieurs langues, seul ou en connectant le téléphone d’un ami.',
      keywords:
        'faire parler deux IA ensemble, débat entre deux IA, dialogue IA multilingue',
      eyebrow: '01 · Débats entre deux IA',
      title: 'Faire parler et débattre deux IA en plusieurs langues',
      summary:
        'Proposez un sujet général ou personnel — seul ou avec un ami connecté — et écoutez deux IA échanger leurs points de vue.',
      body: 'Aucune configuration technique requise : saisissez ou dictez un sujet au micro et les deux IA prennent la parole avec des voix distinctes. En liant le mobile d’un proche via un code privé, vous animez le débat ensemble en français, espagnol, anglais, portugais ou chinois.',
      demoPrompt:
        'Débattez d’un sujet d’actualité captivant : l’IA va-t-elle stimuler notre créativité ou nous rendre plus dépendants ? Donnez deux points de vue et une conclusion concrète.',
      faqs: [
        {
          q: 'Puis-je écouter deux IA dialoguer sans matériel physique ?',
          a: 'Oui. Cliquer sur « Tester le dialogue en 1 clic » lance immédiatement un appareil d’essai dans votre navigateur.',
        },
        {
          q: 'Comment un ami peut-il participer depuis son téléphone ?',
          a: 'Créez un code privé dans « Associer un appareil → Via Internet ». Votre ami ouvre le lien sur son mobile pour proposer des thèmes.',
        },
        {
          q: 'Les dialogues écrits sont-ils limités ou publiés ?',
          a: 'Le mode texte est illimité, reste privé dans votre navigateur et s’efface à tout moment via « Effacer l’historique ».',
        },
      ],
    },
    'audio-bluetooth': {
      slug: 'audio-bluetooth',
      num: '02',
      seoTitle: 'Améliorer les voix, l’égaliseur et les pannes audio Bluetooth — DialogIA',
      seoDescription:
        'Diagnostiquez coupures Bluetooth, décalage audio et musique couvrant les voix sur barres de son, enceintes et casques.',
      keywords:
        'améliorer voix barre de son Bluetooth, corriger décalage son Bluetooth, diagnostic panne enceinte',
      eyebrow: '02 · Audio et son Bluetooth',
      title: 'Améliorer les voix, l’égaliseur et les pannes audio Bluetooth',
      summary:
        'Corrigez la musique qui couvre les dialogues, les coupures de signal et la latence audio sur enceintes, barres de son et casques.',
      body: 'Il arrive souvent que les effets sonores couvrent les voix ou qu’un décalage Bluetooth apparaisse. DialogIA analyse l’équipement connecté, détecte les anomalies courantes, propose des réglages précis d’égaliseur ou mode Vocal et permet de redémarrer proprement la liaison.',
      demoPrompt:
        'Sur mon système audio, la musique couvre les voix et je remarque parfois un léger décalage Bluetooth. Quelles pannes vérifier et quels réglages recommandez-vous ?',
      faqs: [
        {
          q: 'Cela fonctionne-t-il si mon enceinte n’a pas d’IA intégrée ?',
          a: 'Oui. Vous pouvez lui déléguer une IA dans DialogIA ou utiliser le Contrôle IA pour diagnostiquer les réglages.',
        },
        {
          q: 'Comment rendre les dialogues plus clairs dans les films ?',
          a: 'Activez le mode Vocal ou clarté des dialogues, réduisez les basses excessives et ajustez l’audio spatial.',
        },
        {
          q: 'Puis-je redémarrer une liaison audio bloquée ?',
          a: 'Oui, depuis le panneau de l’appareil ou en le demandant à l’IA.',
        },
      ],
    },
    'smart-tv': {
      slug: 'smart-tv',
      num: '03',
      seoTitle: 'Calibrer l’image et retirer l’effet sitcom sur Smart TV — DialogIA',
      seoDescription:
        'Supprimez l’effet sitcom (fluidification artificielle), calibrez les couleurs du mode Vif, améliorez les voix et redémarrez une Smart TV bloquée.',
      keywords:
        'enlever effet sitcom Smart TV, calibrer image TV, améliorer voix téléviseur, redémarrer Smart TV',
      eyebrow: '03 · Smart TV et image',
      title: 'Calibrer l’image, retirer l’effet sitcom et clarifier les voix TV',
      summary:
        'Corrigez le mode Vif saturé, désactivez l’interpolation de mouvement artificielle et débloquez HDMI-CEC ou applications.',
      body: 'La plupart des téléviseurs utilisent par défaut un mode Vif aux couleurs artificielles et un lissage de mouvement excessif (« effet sitcom »). Reliez votre Smart TV en Bluetooth ou ouvrez DialogIA dans le navigateur TV via le Mode Récepteur pour calibrer Cinéma/Standard et clarifier les dialogues.',
      demoPrompt:
        'L’image de ma Smart TV paraît artificielle (effet sitcom) et les voix semblent étouffées. Quels réglages exacts modifier ?',
      faqs: [
        {
          q: 'Qu’est-ce que l’effet sitcom sur Smart TV et comment l’enlever ?',
          a: 'C’est l’interpolation de mouvement (TruMotion, Auto Motion Plus). Passer au mode Cinéma ou Standard et baisser le lissage rend une image naturelle.',
        },
        {
          q: 'Comment relier ma Smart TV sans Bluetooth ?',
          a: 'Ouvrez DialogIA sur le navigateur de la TV en « Mode Récepteur » puis reliez-la via le code privé à 8 caractères.',
        },
        {
          q: 'DialogIA modifie-t-il ma TV sans mon accord ?',
          a: 'Jamais. Les réglages attendent votre validation et sont réversibles en un clic.',
        },
      ],
    },
    'ia-delegada': {
      slug: 'ia-delegada',
      num: '04',
      seoTitle: 'Déléguer une IA aux appareils sans intelligence artificielle — DialogIA',
      seoDescription:
        'Attribuez une IA déléguée à une enceinte, Smart TV, montre ou téléphone sans assistant intégré pour débattre, diagnostiquer et optimiser.',
      keywords:
        'ajouter IA enceinte sans assistant, IA déléguée appareils, détecter panne batterie téléphone',
      eyebrow: '04 · IA déléguée et diagnostic',
      title: 'Déléguer une IA aux appareils sans intelligence artificielle',
      summary:
        'Si un système audio, téléviseur ou accessoire n’a pas d’IA intégrée, attribuez-lui une IA depuis DialogIA pour discuter et optimiser.',
      body: 'Inutile de changer d’équipement : lorsque vous associez une enceinte classique ou une TV sans IA native, DialogIA permet de lui créer une IA déléguée dédiée. Elle participe aux échanges avec Nexo IA, repère les pannes de batterie, chauffe ou interférences et propose un redémarrage propre.',
      demoPrompt:
        'Expliquez comment fonctionne l’IA déléguée pour un appareil sans IA intégrée et quelles pannes de batterie ou connectivité vérifier en priorité.',
      faqs: [
        {
          q: 'Que signifie déléguer une IA à un appareil ?',
          a: 'DialogIA assigne une intelligence dédiée dans le cloud pour représenter cet appareil, dialoguer sur tout sujet et vous conseiller sur ses réglages.',
        },
        {
          q: 'Quelles pannes aide-t-elle à repérer sur mobile et accessoires ?',
          a: 'Décharge anormale de batterie, surchauffe en arrière-plan, interférences Bluetooth/Wi-Fi et blocages corrigés par redémarrage.',
        },
        {
          q: 'Cela fonctionne-t-il sur iPhone, Android et PC ?',
          a: 'Oui : le Bluetooth direct fonctionne sous Chrome/Edge, tandis que le pont Internet privé et l’essai en 1 clic fonctionnent sur tout navigateur dont Safari iOS.',
        },
      ],
    },
  },
  zh: {
    'debates-ia': {
      slug: 'debates-ia',
      num: '01',
      seoTitle: '让两个 AI 跨设备用多种语言实时辩论 — DialogIA',
      seoDescription:
        '输入任何通用或个人话题，让两个人工智能用语音自然对谈或辩论，也可连接亲友手机一起加入讨论。',
      keywords: '让两个 AI 对话, 双智能体辩论, 多语言 AI 语音对话, 亲友共同参与 AI 讨论',
      eyebrow: '01 · 双 AI 自由辩论',
      title: '让两个 AI 用多种语言实时对话与辩论任意话题',
      summary:
        '由你或连线的亲友提出任意话题，聆听两位智能体用不同声音展开深入而自然的语音讨论。',
      body: '无需复杂配置：直接打字或用麦克风提出科技、生活、学习或个人兴趣话题，两位 AI 就会轮流发言。通过私密房间码连接亲友的手机，还能在中文、英语、西班牙语、葡萄牙语或法语之间自由切换。',
      demoPrompt:
        '请就一个热门话题展开友好辩论：人工智能会让人变得更有创造力，还是更容易产生依赖？请给出两种不同视角和一条实用建议。',
      faqs: [
        {
          q: '不连接实体设备也能体验两个 AI 对话吗？',
          a: '可以。点击“一键体验双 AI 对话”，浏览器内会立即启用免硬件演示设备并开始真实对谈。',
        },
        {
          q: '亲友如何用自己的手机加入讨论？',
          a: '在“配对设备 → 网络桥接”生成 8 位私密链接或二维码，亲友打开即可实时参与并提出辩题。',
        },
        {
          q: '文字对话会公开或有次数限制吗？',
          a: '文字对话完全不限量且仅保存在当前浏览器本地，随时可点击“清空历史记录”一键删除。',
        },
      ],
    },
    'audio-bluetooth': {
      slug: 'audio-bluetooth',
      num: '02',
      seoTitle: '改善蓝牙音箱人声不清晰、延迟与故障排查 — DialogIA',
      seoDescription:
        '排查蓝牙断连、音画延迟以及背景音乐盖过人声的问题，获取针对音响、回音壁和耳机的均衡器优化建议。',
      keywords: '回音壁人声不清晰, 蓝牙音响延迟修复, 音箱均衡器设置, 蓝牙音频故障排查',
      eyebrow: '02 · 音响与蓝牙音频',
      title: '优化音箱人声清晰度、均衡器与蓝牙音频故障排查',
      summary:
        '解决背景音乐盖过人声、蓝牙断续、音画不同步及高音量失真问题。',
      body: '看片或听歌时经常遇到配乐太响、对白听不清或蓝牙传输延迟。DialogIA 可分析已连接的音响、回音壁或耳机状态，发现削波失真、信号弱或 DSP 缓冲异常，并给出具体人声模式与均衡设置，支持一键重启链路。',
      demoPrompt:
        '我的音响播放电影时背景音乐很大、人声很模糊，偶尔还有蓝牙延迟。请帮我排查故障原因并推荐精确设置。',
      faqs: [
        {
          q: '如果我的音响没有内置 AI 也能用吗？',
          a: '可以。你可以在 DialogIA 中为它分配托管 AI，或直接用“AI 控制”排查故障与优化参数。',
        },
        {
          q: '如何让电影对白人声更清楚？',
          a: '建议开启人声增强或对话清晰模式，适当降低过多低频增益并平衡空间音频。',
        },
        {
          q: '音频通道卡顿时可以重启吗？',
          a: '可以，在设备面板或直接让 AI 对话执行干净的设备/链路重启。',
        },
      ],
    },
    'smart-tv': {
      slug: 'smart-tv',
      num: '03',
      seoTitle: '智能电视画质校准、关闭肥皂剧效应与人声优化 — DialogIA',
      seoDescription:
        '告别智能电视过饱和的鲜艳模式和运动补偿肥皂剧效应，改善对白声音并在应用卡顿时一键重启。',
      keywords: '关闭电视肥皂剧效应, 智能电视画质校准, 电视人声增强, 智能电视重启',
      eyebrow: '03 · 智能电视画质与声音',
      title: '校准智能电视色彩、关闭运动补偿并提升人声对白',
      summary:
        '修正刺眼的鲜艳模式，关闭不自然的运动插帧（肥皂剧效应），并排查 HDMI-CEC 或应用卡顿。',
      body: '多数电视出厂默认开启“鲜艳/商场模式”与强力运动插帧，导致画面色彩失真、电影感消失。将电视通过蓝牙或电视浏览器进入“接收端模式”连接 DialogIA，即可获得标准/电影模式校准建议、人声增强及卡顿重启支持。',
      demoPrompt:
        '我的智能电视画面看起来不自然（运动插帧像肥皂剧），电影人声也偏闷。应该修改哪些具体电视设置？',
      faqs: [
        {
          q: '什么是电视“肥皂剧效应”，怎么关掉？',
          a: '它来自运动插帧功能（如 TruMotion / Auto Motion Plus）。将图像切换为电影或标准模式并调低运动平滑即可恢复自然质感。',
        },
        {
          q: '电视不支持网页蓝牙怎么办？',
          a: '直接在智能电视自带浏览器打开 DialogIA 的“接收端模式”，即可用手机输入 8 位私密代码连接。',
        },
        {
          q: 'AI 会未经允许修改我的电视设置吗？',
          a: '不会。所有调整均需由你确认授权后才会下发，且支持一键撤销。',
        },
      ],
    },
    'ia-delegada': {
      slug: 'ia-delegada',
      num: '04',
      seoTitle: '为没有内置 AI 的设备分配托管人工智能 — DialogIA',
      seoDescription:
        '给普通蓝牙音箱、老款智能电视或外设分配专属托管 AI，参与双智能体对话、诊断电池或连接故障。',
      keywords: '给普通音箱加 AI, 设备托管 AI, 手机耗电故障检测, 智能设备 AI 助手',
      eyebrow: '04 · 托管 AI 与故障检测',
      title: '为没有内置 AI 的设备分配专属托管智能体',
      summary:
        '哪怕音响、电视、手表或配件出厂没有 AI，也能在 DialogIA 中为其托管一个智能体来畅聊和调优。',
      body: '无需更换新硬件，只要在 DialogIA 连接没有内置 AI 的音箱、电视或周边设备，就可以为其创建带自定义名称的托管 AI。它不仅能与 Nexo AI 探讨任何话题，还能协助发现手机耗电快、发热、蓝牙干扰等故障并建议重启。',
      demoPrompt:
        '请介绍一下如何为没有出厂 AI 的设备分配托管智能体，以及手机或配件最先应排查哪些耗电或连接故障。',
      faqs: [
        {
          q: '什么是设备“托管 AI”？',
          a: '由 DialogIA 在云端为没有内置 AI 的设备赋予专属智能体身份，既能对话辩论，也能协助故障排查与设置管理。',
        },
        {
          q: '能帮助检测手机和外设的哪些常见问题？',
          a: '可定位异常后台耗电、机身发热、蓝牙/Wi-Fi 干扰、音频延迟及需要重启恢复的链路卡死问题。',
        },
        {
          q: 'iPhone、Android 和电脑都能使用吗？',
          a: '可以。Chrome/Edge 支持直接网页蓝牙，而私密网络桥接与一键体验对话支持包括 iPhone Safari 在内的所有主流浏览器。',
        },
      ],
    },
  },
  it: {
    'debates-ia': {
      slug: 'debates-ia',
      num: '01',
      seoTitle: 'Far parlare e dibattere due IA con voce e in più lingue — DialogIA',
      seoDescription:
        'Metti a confronto due intelligenze artificiali ad alta voce su qualsiasi tema, in italiano o altre lingue, da solo o collegando lo smartphone di un amico.',
      keywords:
        'far parlare due IA tra loro, dibattito tra intelligenze artificiali, chat vocale tra due IA, dialogo multilingue IA',
      eyebrow: '01 · Dibattiti tra due IA',
      title: 'Far parlare e dibattere due IA tra loro in più lingue',
      summary:
        'Proponi qualsiasi tema generale o personale — da solo o con un amico collegato — e ascolta due IA scambiarsi idee ad alta voce.',
      body: 'Con DialogIA non serve configurazione tecnica: scrivi o detta al microfono qualsiasi argomento (attualità, scienza, abitudini o scelte quotidiane) e le due IA si alternano con voci distinte. Collegando lo smartphone di un amico tramite codice stanza privato, entrambi potete intervenire in italiano, spagnolo, inglese, portoghese, francese, tedesco o cinese.',
      demoPrompt:
        'Dibattete su un tema attuale avvincente: l’intelligenza artificiale ci renderà più creativi o più dipendenti? Date due punti di vista diversi e un consiglio pratico.',
      faqs: [
        {
          q: 'Posso far conversare due IA senza collegare un dispositivo fisico?',
          a: 'Sì. Toccando "Prova il dialogo in 1 clic" si attiva un dispositivo demo istantaneo nel browser per ascoltare e guidare subito il dibattito.',
        },
        {
          q: 'Come partecipa un amico o familiare dal proprio telefono?',
          a: 'Genera un codice privato di 8 lettere in "Associa dispositivo → Via Internet". Il tuo amico apre il link sul telefono ed entrambi proponete temi in tempo reale.',
        },
        {
          q: 'I dialoghi scritti hanno limiti o vengono pubblicati?',
          a: 'I dialoghi testuali sono illimitati, restano privati nel browser e puoi cancellarli del tutto quando vuoi con "Cancella cronologia".',
        },
      ],
    },
    'audio-bluetooth': {
      slug: 'audio-bluetooth',
      num: '02',
      seoTitle: 'Migliorare audio, voci basse e guasti su speaker Bluetooth — DialogIA',
      seoDescription:
        'Risolvi ritardo Bluetooth, interruzioni e musica che copre le voci su soundbar, speaker o cuffie con regolazioni chiare e riavvio guidato.',
      keywords:
        'migliorare audio soundbar Bluetooth, voci basse musica alta, risolvere ritardo audio Bluetooth, diagnosi guasti speaker',
      eyebrow: '02 · Audio e suono Bluetooth',
      title: 'Migliorare voci, equalizzazione e guasti su impianti audio Bluetooth',
      summary:
        'Elimina la musica che sovrasta i dialoghi, le cadute di segnale, il ritardo labiale e la distorsione su speaker e cuffie.',
      body: 'Spesso nei film la musica è altissima mentre i dialoghi si sentono appena, oppure compare ritardo audio via Bluetooth. DialogIA analizza il dispositivo audio collegato, individua possibili anomalie, suggerisce la modalità Voce ed equalizzazione ideale e permette di applicare modifiche o riavviare il collegamento.',
      demoPrompt:
        'Sul mio impianto audio musica ed effetti sono fortissimi mentre le voci si sentono poco, con un leggero ritardo Bluetooth. Quali guasti controlliamo e che impostazioni consigliate?',
      faqs: [
        {
          q: 'Funziona anche se il mio speaker non ha un’IA integrata?',
          a: 'Sì. Puoi assegnargli un’IA delegata oppure usare Controllo IA per diagnosticare guasti e ricevere parametri esatti.',
        },
        {
          q: 'Cosa fare se la musica copre le voci nei film?',
          a: 'Attiva la modalità Voce, riduci i bassi eccessivi e bilancia l’audio spaziale o la compressione notturna.',
        },
        {
          q: 'Posso riavviare lo speaker o il link Bluetooth se si blocca?',
          a: 'Sì, dal pannello del dispositivo o chiedendolo all’IA puoi eseguire un riavvio pulito.',
        },
      ],
    },
    'smart-tv': {
      slug: 'smart-tv',
      num: '03',
      seoTitle: 'Calibrare Smart TV, togliere effetto soap opera e migliorare voci — DialogIA',
      seoDescription:
        'Impara a disattivare l’effetto soap opera, correggere i colori artificiali, chiarire i dialoghi e risolvere blocchi sulla tua Smart TV.',
      keywords:
        'togliere effetto soap opera Smart TV, calibrare immagine Smart TV, migliorare voci televisore, riavviare Smart TV bloccata',
      eyebrow: '03 · Smart TV e immagine',
      title: 'Calibrare i colori, togliere l’effetto soap opera e migliorare le voci su Smart TV',
      summary:
        'Correggi la modalità Vivida artificiale, disattiva l’interpolazione di movimento e sblocca app o HDMI-CEC.',
      body: 'Quasi tutte le TV escono di fabbrica in modalità Vivida o Negozio con movimento artificiale ("effetto soap opera"). Collegando la Smart TV via Bluetooth o aprendo DialogIA nel browser della TV come ricevitore, ottieni calibrazione Cinema, dialoghi più chiari e diagnosi di riavvio.',
      demoPrompt:
        'L’immagine della mia Smart TV sembra finta (effetto soap opera) e le voci nei film sono basse. Quali impostazioni esatte devo cambiare?',
      faqs: [
        {
          q: 'Cos’è l’effetto soap opera su Smart TV e come si disattiva?',
          a: 'Dipende dall’interpolazione di movimento (TruMotion, Auto Motion Plus, Motionflow). Passando a modalità Cinema e riducendo lo smoothing torna l’aspetto naturale.',
        },
        {
          q: 'Come collego la Smart TV se non compare via Bluetooth?',
          a: 'Apri DialogIA nel browser della Smart TV in "Modalità Ricevitore" e abbinala dal telefono col codice privato di 8 lettere.',
        },
        {
          q: 'DialogIA modifica la TV senza permesso?',
          a: 'Mai: mostra sempre prima i suggerimenti o l’accordo tra IA e applichi solo tu con un clic.',
        },
      ],
    },
    'ia-delegada': {
      slug: 'ia-delegada',
      num: '04',
      seoTitle: 'Dare intelligenza artificiale a dispositivi senza IA integrata — DialogIA',
      seoDescription:
        'Assegna un’IA delegata a speaker, televisori, telefoni o accessori privi di assistente proprio per conversare, rilevare guasti e ottimizzare l’uso.',
      keywords:
        'mettere IA su dispositivo senza intelligenza artificiale, IA delegata Bluetooth, rilevare guasti batteria telefono',
      eyebrow: '04 · IA delegata e guasti',
      title: 'Delegare un’IA ai dispositivi che non hanno intelligenza artificiale',
      summary:
        'Se uno speaker, TV o accessorio non ha assistente integrato, assegnagli un’IA in DialogIA per dialogare e ottimizzare.',
      body: 'Non serve acquistare hardware nuovo: collegando un dispositivo senza IA integrata, DialogIA consente di creargli un’IA delegata personalizzata. Partecipa ai dibattiti con Nexo IA, individua consumo anomalo di batteria, surriscaldamento o interferenze e propone un riavvio pulito.',
      demoPrompt:
        'Spiegate come funziona l’IA delegata per un dispositivo senza IA di fabbrica e quali guasti di batteria o connettività conviene controllare per primi.',
      faqs: [
        {
          q: 'Cosa significa delegare un’IA a un dispositivo?',
          a: 'Significa assegnargli un’intelligenza dedicata gestita da DialogIA per rappresentarlo, dialogare su qualsiasi tema e consigliarti sulle regolazioni.',
        },
        {
          q: 'Quali guasti aiuta a rilevare su smartphone e accessori?',
          a: 'Consumo rapido della batteria, surriscaldamento in background, interferenze Bluetooth/Wi-Fi e blocchi risolvibili con riavvio.',
        },
        {
          q: 'Funziona su iPhone, Android e PC?',
          a: 'Sì: il Bluetooth diretto funziona su Chrome/Edge, mentre il ponte Internet privato e la prova in 1 clic funzionano su tutti i browser incluso Safari iOS.',
        },
      ],
    },
  },
  de: {
    'debates-ia': {
      slug: 'debates-ia',
      num: '01',
      seoTitle: 'Zwei KIs mit Stimme und in mehreren Sprachen debattieren lassen — DialogIA',
      seoDescription:
        'Lass zwei künstliche Intelligenzen laut über jedes Thema debattieren – auf Deutsch oder anderen Sprachen, allein oder mit dem Smartphone eines Freundes.',
      keywords:
        'zwei KIs miteinander sprechen lassen, KI Debatte live, mehrsprachiger KI Sprachdialog, KI Diskussion mit Freunden',
      eyebrow: '01 · Debatten zwischen zwei KIs',
      title: 'Zwei KIs miteinander sprechen und in mehreren Sprachen debattieren lassen',
      summary:
        'Schlage ein allgemeines oder persönliches Thema vor – allein oder mit verbundenen Freunden – und höre zwei KIs laut diskutieren.',
      body: 'Mit DialogIA ist keine Technik nötig: Tippe oder diktiere ein Thema (Alltag, Wissenschaft, Gewohnheiten, Technik) und beide KIs antworten abwechselnd mit eigener Stimme. Über einen privaten Raumcode können Freunde jederzeit in Deutsch, Spanisch, Englisch, Portugiesisch, Französisch, Italienisch oder Chinesisch mitwirken.',
      demoPrompt:
        'Debattiert über eine spannende Gegenwartsfrage: Macht uns künstliche Intelligenz kreativer oder abhängiger? Nennt zwei unterschiedliche Standpunkte und einen praktischen Tipp.',
      faqs: [
        {
          q: 'Kann ich zwei KIs ohne physisches Gerät sprechen lassen?',
          a: 'Ja. Mit "Dialog mit 1 Klick testen" startet sofort ein virtuelles Testgerät direkt in deinem Browser.',
        },
        {
          q: 'Wie macht ein Freund oder Angehöriger vom eigenen Handy mit?',
          a: 'Erzeuge unter "Gerät koppeln → Per Internet" einen privaten 8-stelligen Raumcode. Dein Freund öffnet den Link und ihr könnt gemeinsam Themen einbringen.',
        },
        {
          q: 'Sind Textdialoge begrenzt oder öffentlich sichtbar?',
          a: 'Textdialoge sind unbegrenzt, bleiben privat in deinem Browser und lassen sich jederzeit per "Verlauf löschen" vollständig entfernen.',
        },
      ],
    },
    'audio-bluetooth': {
      slug: 'audio-bluetooth',
      num: '02',
      seoTitle: 'Klang, leise Stimmen & Störungen bei Bluetooth-Audio beheben — DialogIA',
      seoDescription:
        'Behebe Aussetzer, Audio-Verzögerung und zu laute Musik gegenüber Stimmen bei Soundbars, Lautsprechern und Kopfhörern samt Neustart-Option.',
      keywords:
        'Soundbar Stimmen verständlicher machen, Bluetooth Audio Verzögerung beheben, Lautsprecher Equalizer Tipps, Bluetooth Störung prüfen',
      eyebrow: '02 · Bluetooth-Audio & Klang',
      title: 'Stimmen, Equalizer und Störungen bei Bluetooth-Audiogeräten optimieren',
      summary:
        'Löse zu laute Filmmusik gegenüber Dialogen, Verbindungsabbrüche, Lippensynchronität und Verzerrungen.',
      body: 'Viele Nutzer erleben in Filmen zu laute Effekte bei leisen Stimmen oder Bluetooth-Latenz. DialogIA prüft verbundene Soundbars, Boxen oder Kopfhörer auf mögliche Störungen, empfiehlt exakte Stimm-/EQ-Einstellungen und startet den Link bei Bedarf sauber neu.',
      demoPrompt:
        'Bei meiner Soundbar sind Musik und Effekte viel zu laut und Stimmen kaum verständlich, dazu gibt es manchmal Bluetooth-Verzögerung. Welche Fehler prüfen wir und was empfehlt ihr?',
      faqs: [
        {
          q: 'Hilft das auch, wenn mein Lautsprecher keine eigene KI hat?',
          a: 'Ja. Du kannst ihm eine delegierte KI zuweisen oder über KI-Steuerung direkt Fehler prüfen und Klangtipps erhalten.',
        },
        {
          q: 'Was tun, wenn Filmmusik die Stimmen übertönt?',
          a: 'Aktiviere den Stimm-/Dialog-Modus, senke übermäßigen Bass ab und nutze ausgewogene Nachtkompression oder Spatial Audio.',
        },
        {
          q: 'Kann ich den Lautsprecher oder Bluetooth-Kanal neu starten?',
          a: 'Ja, direkt im Geräte-Panel oder per KI-Anweisung lässt sich ein sauberer Neustart auslösen.',
        },
      ],
    },
    'smart-tv': {
      slug: 'smart-tv',
      num: '03',
      seoTitle: 'Smart-TV Bild kalibrieren & Soap-Opera-Effekt abschalten — DialogIA',
      seoDescription:
        'Schalte den unnatürlichen Soap-Opera-Effekt ab, kalibriere grelle Farben, verbessere Sprachverständlichkeit und behebe Smart-TV-Hänger.',
      keywords:
        'Soap Opera Effekt Smart TV ausschalten, Smart TV Bild kalibrieren, Stimmen am Fernseher lauter stellen, Smart TV neu starten',
      eyebrow: '03 · Smart-TV & Bildkalibrierung',
      title: 'Farben kalibrieren, Soap-Opera-Effekt entfernen & TV-Stimmen klären',
      summary:
        'Korrigiere übertriebene Lebendig-Modi, reduziere künstliche Zwischenbildberechnung und löse HDMI-/App-Blockaden.',
      body: 'Viele Fernseher stehen ab Werk auf "Lebendig" mit aggressiver Bewegungsglättung ("Soap-Opera-Effekt"). Verbinde deinen Smart-TV per Bluetooth oder öffne DialogIA im TV-Browser im Empfängermodus für Kino-Kalibrierung, klarere Dialoge und Neustart-Diagnose.',
      demoPrompt:
        'Das Bild meines Smart-TV wirkt unnatürlich (Soap-Opera-Effekt) und Stimmen in Filmen klingen dumpf. Welche genauen Einstellungen soll ich ändern?',
      faqs: [
        {
          q: 'Was ist der Soap-Opera-Effekt am Smart-TV und wie geht er weg?',
          a: 'Er entsteht durch Zwischenbildberechnung (TruMotion, Auto Motion Plus, Motionflow). Der Wechsel in den Kino-Modus mit reduzierter Glättung bringt den natürlichen Filmlook zurück.',
        },
        {
          q: 'Wie verbinde ich meinen Smart-TV ohne Bluetooth?',
          a: 'Öffne DialogIA im Browser deines Smart-TVs im "Empfängermodus" und kopple ihn per 8-stelligem Code vom Smartphone.',
        },
        {
          q: 'Ändert DialogIA etwas am TV ohne meine Erlaubnis?',
          a: 'Niemals. Alle Empfehlungen werden zuerst angezeigt und nur nach deiner ausdrücklichen Freigabe per Klick angewendet.',
        },
      ],
    },
    'ia-delegada': {
      slug: 'ia-delegada',
      num: '04',
      seoTitle: 'Geräten ohne künstliche Intelligenz eine KI zuweisen — DialogIA',
      seoDescription:
        'Weise Lautsprechern, Fernsehern, Handys oder Zubehör ohne eigenen Assistenten eine delegierte KI zum Debattieren und zur Fehlersuche zu.',
      keywords:
        'Gerät ohne KI mit Intelligenz verbinden, delegierte KI Bluetooth, Smartphone Akku Störung erkennen',
      eyebrow: '04 · Delegierte KI & Diagnose',
      title: 'Geräten ohne künstliche Intelligenz eine eigene KI delegieren',
      summary:
        'Hat ein Lautsprecher, Smart-TV oder Zubehör keinen Assistenten, weise ihm in DialogIA eine delegierte KI für Gespräche und Pflege zu.',
      body: 'Du brauchst keine neue Hardware: Bei der Kopplung eines Geräts ohne eingebaute KI erstellt DialogIA auf Wunsch eine eigene "delegierte KI". Sie debattiert mit Nexo KI, erkennt häufige Probleme wie schnellen Akkuverlust, Überhitzung oder Funkstörungen und schlägt saubere Neustarts vor.',
      demoPrompt:
        'Erklärt, wie eine delegierte KI für Geräte ohne Werks-KI funktioniert und welche Akku- oder Verbindungsfehler man zuerst prüfen sollte.',
      faqs: [
        {
          q: 'Was bedeutet es, einem Gerät eine KI zu delegieren?',
          a: 'DialogIA weist dem Gerät eine dedizierte Cloud-Intelligenz zu, die es in Gesprächen vertritt und bei Einstellungen sowie Diagnosen hilft.',
        },
        {
          q: 'Welche Störungen hilft sie bei Smartphones und Zubehör zu erkennen?',
          a: 'Hohen Hintergrund-Akkuverbrauch, Überhitzung, Bluetooth-/WLAN-Interferenzen, Audio-Verzögerung und Hänger vor einem Neustart.',
        },
        {
          q: 'Funktioniert das auf iPhone, Android und PC?',
          a: 'Ja. Direktes Web-Bluetooth läuft unter Chrome/Edge, während die private Internet-Brücke und der 1-Klick-Test in jedem modernen Browser inkl. iPhone Safari laufen.',
        },
      ],
    },
  },
};
