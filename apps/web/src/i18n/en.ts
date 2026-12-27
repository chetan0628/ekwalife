export const en = {
  brand: 'Ekwalife',
  nav: {
    home: 'Home',
    report: 'Report',
    findHelp: 'Find Help',
    track: 'Track',
  },
  language: {
    label: 'Language',
    english: 'English',
    kannada: 'ಕನ್ನಡ',
  },
  footer: {
    title: 'Ekwalife (Project K) — India',
    disclaimer:
      'Early-development platform. Submitting a report records details only and does not guarantee immediate rescue dispatch.',
  },
  home: {
    noticeTitle: 'Early Development Notice',
    noticeBody:
      'Ekwalife is in early development. Always also call a local vet or animal helpline directly.',
    heroTitle: 'Report an injured or distressed animal',
    heroSubtitle:
      'Ekwalife helps citizens record clear location and injury details so animal rescue coordination can happen faster and more safely across India.',
    ctaReport: 'Report an injured animal',
    ctaFindHelp: 'Find help',
    howItWorksTitle: 'How it works',
    step1Title: 'Share location and details:',
    step1Body:
      'Select the animal category, describe what happened, and provide GPS or manual coordinates.',
    step2Title: 'Honest confirmation:',
    step2BodyPrefix: 'Your report is saved with status',
    step2BodySuffix:
      'Ekwalife does not dispatch help automatically—we only confirm responder assignment once a real responder accepts.',
    step3Title: 'Wildlife safety:',
    step3Body:
      'Wild animals are tracked separately from domestic animals so they can be routed to authorized wildlife responders.',
  },
  report: {
    title: 'Report an injured animal',
    subtitle:
      'Provide what you can see safely. If GPS is unavailable, you can type coordinates manually.',
    offlineBanner: 'You are offline. Your report cannot be sent yet.',
    successTitle: 'Report Submitted',
    successTranslatedNote: '',
    reportIdLabel: 'Report ID:',
    statusLabel: 'Status:',
    validationBannerTitle: 'Please check your report details',
    validationBannerMessage: 'The server could not accept some fields:',
    serviceUnavailableTitle: 'Service temporarily unavailable',
    networkErrorTitle: 'Connection error',
    categoryLabel: 'Animal category',
    categoryDefaultHint:
      'Choose the closest match. Wildlife follows a separate authorized workflow.',
    categoryPlaceholder: 'Select animal category...',
    categories: {
      dog_cat: {
        label: 'Dog or Cat',
        hint: 'Community or domestic dogs, cats, puppies, or kittens.',
      },
      livestock: {
        label: 'Livestock',
        hint: 'Cows, buffaloes, goats, sheep, horses, or donkeys.',
      },
      bird: {
        label: 'Bird',
        hint: 'Pigeons, kites, crows, owls, or other injured birds.',
      },
      wildlife: {
        label: 'Wildlife',
        hint: 'Wild animals follow a separate workflow and will be routed to authorized wildlife responders.',
      },
      exotic: {
        label: 'Exotic / Pet',
        hint: 'Rabbits, turtles, hamsters, or non-native companion animals.',
      },
      unknown: {
        label: 'Unknown / Not sure',
        hint: 'Use this if you cannot safely get close enough to tell.',
      },
    },
    descriptionLabel: 'Description of injury or situation',
    descriptionHint:
      'Describe visible injuries, consciousness, and immediate hazards (1–1000 characters).',
    descriptionPlaceholder:
      'Example: Injured stray dog near metro pillar 42, unable to stand on back leg.',
    locationSectionTitle: 'Location coordinates *',
    locationSectionHint: 'Use GPS, tap the map, or enter latitude and longitude manually.',
    useMyLocation: 'Use my current location',
    locating: 'Getting location...',
    geoUnsupported:
      'Location detection is not supported in this browser. Please enter latitude and longitude manually.',
    geoSuccess: 'Location filled from your device GPS. Please verify the numbers below.',
    geoDenied:
      'Could not access your location (permission denied or unavailable). You can still enter latitude and longitude manually below.',
    mapLoading: 'Loading map...',
    mapTileError:
      'Map tiles could not load. You can still enter latitude and longitude manually below.',
    latitudeLabel: 'Latitude',
    latitudeHint: 'Between -90 and 90 (e.g. 12.9716)',
    longitudeLabel: 'Longitude',
    longitudeHint: 'Between -180 and 180 (e.g. 77.5946)',
    locationTextLabel: 'Landmark or address (optional)',
    locationTextHint: 'Helpful if GPS is approximate (max 200 characters).',
    locationTextPlaceholder: 'Near Indiranagar Metro Gate 2',
    phoneLabel: 'Contact phone (optional)',
    phoneHint: 'Optional 7–15 digit phone number if a future responder needs directions.',
    photosLabel: 'Photos (optional, up to 3)',
    photosHint: 'JPEG, PNG, or WebP up to 5 MB each. GPS/EXIF metadata is stripped automatically.',
    photosTooMany: 'You can attach at most 3 photos.',
    photosInvalidFile: 'must be a JPEG, PNG, or WebP image under 5 MB.',
    photosUploadedNote: 'Photos attached:',
    photosFailedNote: 'Photo upload failed, but your report was still received:',
    trackingCodeTitle: 'Save this tracking code',
    trackingCodeWarning:
      'Save this code now — you will need both your Report ID and this code to check status later.',
    submit: 'Submit report',
    submitting: 'Submitting report...',
  },
  findHelp: {
    title: 'Find Help & Nearby Responders',
    subtitle:
      'Search for verified veterinary hospitals, ambulances, NGOs, or wildlife authorities nearby.',
    searchTitle: 'Search nearby verified responders',
    allCategories: 'All animal categories',
    searchButton: 'Search nearby',
    searching: 'Searching...',
    demoBadge: 'DEMO DATA',
    distanceSuffix: 'km away',
    callButton: 'Call',
    noPhone: 'No public phone listed',
    whatToDoTitle: 'What to do right now',
    tip1Title: 'Stay safe first:',
    tip1Body:
      'Watch for traffic and do not approach an animal that is panicking, aggressive, or in an unsafe roadway.',
    tip2Title: 'Do not force food or medicine:',
    tip2Body:
      'Never give human painkillers or force water into an injured or unconscious animal.',
    tip3Title: 'Keep it calm and shaded:',
    tip3Body: 'Reduce crowding and noise around the animal if you can do so safely.',
    tip4Title: 'Keep distance from wildlife:',
    tip4Body:
      'Do not touch, pick up, or corner wild animals or birds of prey—observe from a safe distance for authorized wildlife responders.',
    ctaReport: 'Report an injured animal',
  },
  track: {
    title: 'Track a Report',
    subtitle: 'Enter your Report ID and the tracking code shown when you submitted.',
    reportIdLabel: 'Report ID (UUID)',
    trackingCodeLabel: 'Tracking code',
    checkButton: 'Check status',
    checking: 'Checking...',
    missingFields: 'Please enter both your Report ID and tracking code.',
    responderAcceptedYes: 'A verified responder has accepted this case.',
    responderAcceptedNo: 'No responder has accepted this case yet.',
    lastUpdatedLabel: 'Last updated:',
    ctaSubmit: 'Submit a new report',
    ctaHome: 'Back to Home',
  },
  notFound: {
    title: 'Page not found',
    body: 'The page you are looking for does not exist or may have moved.',
    ctaReport: 'Report an injured animal',
    ctaHome: 'Go Home',
  },
  responder: {
    title: 'Responder Portal',
    stubDisabled:
      'Responder authentication is not enabled in this environment. Set VITE_DEV_AUTH_STUB=true locally to test.',
    devLoginTitle: 'DEV-ONLY Responder Login',
    actorLabel: 'Actor ID',
    roleLabel: 'Role',
    orgIdLabel: 'Organization ID (UUID)',
    signIn: 'Sign in (Dev Stub)',
    signOut: 'Sign out',
    refresh: 'Refresh offers',
    noOffers: 'No active offers or assigned cases for your organization.',
    approxDistance: 'km away (approx)',
    accept: 'Accept case',
    decline: 'Decline',
    exactLocation: 'Exact coordinates:',
    reporterPhone: 'Reporter phone:',
    progressTitle: 'Update rescue progress',
  },
};

export type TranslationKeys = typeof en;
