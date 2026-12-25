export const copy = {
  brand: {
    name: "Lamphour",
    description: "See the hour your lights go out, before you pay.",
  },

  face: {
    toDay: "Day face",
    toNight: "Night face",
  },

  common: {
    back: "Back",
    next: "Next",
    retry: "Try again",
    remove: "Remove",
    yes: "Yes",
    no: "No",
    confirm: "Confirm",
    correct: "Correct",
    close: "Close",
    plus: "More",
    minus: "Less",
  },

  landing: {
    hero: {
      label: "Lamphour",
      claim: "See the hour your lights go out, before you pay.",
      line: "Photograph your appliances and the quote. Get tonight, hour by hour.",
      openDemo: "Open the real flat",
      startAudit: "Start with one photo",
    },
    labels: {
      label: "Your labels",
      claim: "It reads the sticker on the back of your fridge.",
      line: "Every number shows the photo it came from.",
    },
    tonight: {
      label: "Tonight",
      claim: (time: string) => `${time}. That's when this quote goes dark.`,
      line: "Battery charge for every hour the grid is off.",
    },
    morning: {
      label: "Morning",
      claim: (count: string, time: string) => `Switch off ${count} things and you reach ${time}.`,
      line: (count: string) => `It tells you which ${count}, and when.`,
    },
    fridge: {
      label: "The fridge",
      claim: "Can the inverter start it?",
      line: "Motors pull several times their rating for a moment.",
    },
    threeQuotes: {
      label: "Three quotes",
      claim: "Same house, same night, three quotes.",
      line: "See which ones reach morning.",
    },
    tired: {
      label: "Tired batteries",
      claim: (percent: string) => `What if the battery holds ${percent}% of its label?`,
      line: "Slide it and watch the night change.",
    },
    checked: {
      label: "Checked",
      claim: "Tested against a real night in Lagos.",
      line: "Reading accuracy and every miss are published.",
      startAudit: "Start your audit",
    },
    footer: {
      evidence: "Evidence",
      how: "How it works",
      privacy: "Privacy",
      docs: "Docs",
      repo: "Source code",
      solarCredit: "Sun data: NASA Langley Research Center POWER Project",
    },
  },

  demo: {
    strip: "A real two-bedroom flat in Lagos. Real labels, a real quote.",
    sampleStrip: "A sample two-bedroom flat in Lagos, typed in from typical labels and quotes.",
    tabs: {
      night: "Night",
      review: "Labels and quote",
      compare: "Compare",
    },
    tryYours: "Try it on your own house",
  },

  audit: {
    steps: {
      appliances: "Appliances",
      quote: "The quote",
      grid: "The grid",
      place: "The place",
    },
    stepOf: (step: number, total: number) => `Step ${step} of ${total}`,
    next: "Next",
    seeNight: "See my night",

    appliances: {
      title: "Photograph the rating label on each thing you want to run.",
      camera: "Take a photo",
      choose: "Choose photos",
      reading: "Reading the label",
      addByHand: "Add by hand",
      typical: "typical, not from your label",
      empty: "No appliances yet. Start with the fridge.",
      unreadable: "Couldn't read this one. Retake it closer, or type the numbers.",
      noLabel: "This photo doesn't show a rating label. Turn the appliance around and photograph the sticker.",
      offline: "You're offline. Add appliances by hand, or read photos when you're back online.",
      watts: (watts: string) => `${watts} W`,
      typeNumbers: "Type the numbers",
    },

    quote: {
      title: "Add the quote the way you got it.",
      photo: "Photo or screenshot",
      pdf: "PDF",
      paste: "Paste the message",
      pastePlaceholder: "Paste the installer's message here",
      none: "I don't have a quote yet",
      notAQuote: "This doesn't look like a quote. It needs an inverter and a battery.",
      reading: "Reading the quote",
      unreadable: "Couldn't read this quote. Try a clearer photo, or type the numbers.",
      formTitle: "Type what the installer offered.",
      limit: "Three at a time. Remove one to add another.",
    },

    grid: {
      title: "When is the light usually off?",
      ringHint: "Tap or drag the hours the grid is off.",
      runsTitle: "When does each thing run?",
      lock: "Must stay on",
      unlock: "Can be switched off",
      offHours: (from: string, to: string) => `Off from ${from} to ${to}`,
    },

    place: {
      title: "Where is the house?",
      useLocation: "Use my location",
      chooseCity: "Choose a city",
      enterCoordinates: "Enter latitude and longitude",
      latitude: "Latitude",
      longitude: "Longitude",
      locationDenied: "Location is off for this site. Choose a city instead.",
    },
  },

  fields: {
    label: {
      watts: "Power",
      volts: "Voltage",
      amps: "Current",
      hertz: "Frequency",
      powerFactor: "Power factor",
      isInverterCompressor: "Inverter compressor",
    },
    quote: {
      inverterVA: "Inverter rating",
      inverterWatts: "Inverter power",
      inverterSurgeWatts: "Inverter surge",
      batteryCount: "Batteries",
      batteryVolts: "Battery voltage",
      batteryAh: "Battery capacity",
      batteryKWh: "Battery energy",
      batteryChemistry: "Battery type",
      panelCount: "Panels",
      panelWatts: "Panel power",
      chargeControllerAmps: "Charge controller",
      chargerAmps: "Grid charger",
      totalPriceNaira: "Price",
    },
    chemistry: {
      tubular_lead_acid: "Tubular lead-acid",
      lifepo4: "Lithium (LiFePO4)",
      agm_gel: "Gel or AGM",
    },
    appliance: {
      fridge: "Fridge",
      freezer: "Freezer",
      fan: "Fan",
      tv: "TV",
      light: "Light",
      ac: "Air conditioner",
      pump: "Water pump",
      iron: "Iron",
      microwave: "Microwave",
      washing_machine: "Washing machine",
      laptop: "Laptop",
      charger: "Phone charger",
      other: "Other",
    },
  },

  review: {
    title: (count: number) => `${count} numbers read. Check them against the photos.`,
    confirmAll: "These are right",
    confirmRow: "Confirm this number",
    correctRow: "Correct this number",
    changed: "you changed this",
    notOnLabel: "Not on the label",
    notOnQuote: "Not on the quote",
    asPrinted: (printed: string) => `as printed: "${printed}"`,
    derivedWatts: (watts: string, volts: string, amps: string) => `${watts} W, from ${volts} V x ${amps} A`,
    derivedWattsWithPf: (watts: string, volts: string, amps: string, pf: string) =>
      `${watts} W, from ${volts} V x ${amps} A x ${pf}`,
    openPhoto: "Open the full photo",
    page: (page: number) => `Page ${page}`,
    unsure: "Check this one closely",

    question: {
      heading: "One thing would sharpen this most.",
      spread: (low: string, high: string) => `Depending on the answer, your cutoff moves between ${low} and ${high}.`,
      dontKnow: "I don't know",
      settled: "Nothing else changes the answer much.",
      prompts: {
        batteryChemistry: "The quote doesn't say what kind of battery it is.",
        batteryCapacity: "The quote doesn't say how big the battery is.",
        inverterSurge: "The quote doesn't say how much the inverter gives for a moment.",
        inverterPowerFactor: "The quote gives the inverter in VA, not watts.",
        applianceWatts: (name: string) => `The label on the ${name} doesn't print its power.`,
        dutyCycle: (name: string) => `How often the ${name}'s motor runs isn't on its label.`,
        isInverterCompressor: (name: string) => `The label doesn't say if the ${name} has an inverter compressor.`,
      },
      compressorOptions: {
        yes: "Yes, it says inverter",
        no: "No, a normal compressor",
      },
    },
  },

  night: {
    lightsOut: (time: string) => `Lights out at ${time}`,
    lightsOutLead: "Lights out at",
    range: (low: string, high: string, dependsOn: string) => `Between ${low} and ${high}, depending on ${dependsOn}.`,
    reachMorning: (percent: string) => `You reach morning with ${percent}% left.`,
    rangeMorning: (low: string, dependsOn: string) =>
      `As early as ${low}, or it lasts till morning, depending on ${dependsOn}.`,
    worstCase: (time: string) => `At worst, lights out at ${time}.`,
    went: (names: string) => `Off: ${names}`,
    watts: (watts: string) => `${watts} W`,
    dependsOn: {
      batteryChemistry: "the battery",
      applianceWatts: "your appliances",
      assumptions: "the assumptions",
    },
    timeline: "Battery charge for every hour the grid is off",
    hourRow: (hour: string, low: string, likely: string, high: string, watts: string) =>
      `${hour}: ${likely}% left, between ${low}% and ${high}%, ${watts} W running`,
    hourRowDark: (hour: string) => `${hour}: dark`,
    noBattery: "Confirm the battery on the quote, and your night appears here.",
    noQuote: "Add a quote, and your night appears here.",
    addQuote: "Add the quote",
    computing: "Working out your night",
    noOffHours: "Mark the hours the light is usually off, and your night appears here.",
    markHours: "Mark the hours",
    tripped: "The inverter trips as soon as everything is on",
    engineError: "Something went wrong working this out. Your photos and numbers are safe.",

    plan: {
      title: "Reach morning",
      step: (name: string, time: string) => `the ${name} at ${time}`,
      sentence: (steps: string, time: string, percent: string) =>
        `Switch off ${steps}. You reach ${time} with ${percent}% left.`,
      already: "You reach morning without switching anything off.",
      apply: "Apply this plan",
      undo: "Undo the plan",
      applied: "Plan applied. The timeline shows it.",
      cannot: (kwh: string) => `This quote can't carry your night. It needs about ${kwh} kWh more usable battery.`,
    },

    surge: {
      title: (name: string) => `Starting the ${name}`,
      yes: (name: string, others: string, watts: string, limit: string) =>
        `Yes. Starting the ${name} with ${others} on needs about ${watts} W for a moment. This inverter gives about ${limit} W.`,
      yesAlone: (name: string, watts: string, limit: string) =>
        `Yes. Starting the ${name} needs about ${watts} W for a moment. This inverter gives about ${limit} W.`,
      no: (name: string, others: string, watts: string, limit: string) =>
        `No. Starting the ${name} with ${others} on needs about ${watts} W for a moment. This inverter gives about ${limit} W.`,
      noAlone: (name: string, watts: string) => `No. The ${name} alone needs about ${watts} W to start.`,
      steady: (watts: string, limit: string) => `Everything on at once is ${watts} W. The inverter carries ${limit} W.`,
      unknownLimit: "The quote doesn't give the inverter's rating, so the start can't be checked.",
      dial: (watts: string, limit: string) => `Starting demand ${watts} W against a limit of ${limit} W`,
      titleNone: "Starting motors",
      noMotor: "Nothing here has a motor that needs a starting surge.",
    },

    refill: {
      title: "Refilling",
      full: (month: string, place: string, time: string) =>
        `On a typical ${month} day in ${place}, these panels refill the battery by ${time}.`,
      partial: (month: string, place: string, percent: string) =>
        `On a typical ${month} day in ${place}, these panels reach ${percent}%.`,
      poorFull: (time: string) => `On a poor day they refill it by ${time}.`,
      poorPartial: (percent: string) => `On a poor day they reach ${percent}%.`,
      noPanels: (hours: string) => `With the grid on, the charger refills it in about ${hours} hours.`,
      noPanelsNoCharger: "The quote has no panels and no charger rating, so the refill can't be worked out.",
      sunMissing: "Sun data didn't load.",
      curve: "Panel output by hour",
      curveLabel: (peak: string, time: string) => `Panel output by hour, peaking near ${peak} W around ${time}`,
    },

    health: {
      title: "Battery health",
      value: (percent: string) => `${percent}% of the label`,
      preset: "70%, a tired or relabelled battery",
    },

    bar: {
      compare: "Compare another quote",
      schedule: "Make the schedule",
      how: "What this assumes",
    },
  },

  how: {
    title: "What this assumes",
    columns: {
      name: "Assumption",
      value: "In use",
      range: "Range",
      from: "From",
    },
    from: {
      quote: "your quote",
      label: "your label",
      answer: "your answer",
      default: "a default",
      judgement: "engineering judgement",
    },
    assumptions: {
      appliancePowerFactor: "Appliance power factor",
      dutyCycle: "Share of time a motor runs",
      inverterPowerFactor: "Inverter power factor",
      inverterEfficiency: "Inverter efficiency",
      idleDraw: "Inverter idle draw",
      batteryHealth: "Battery health",
      depthOfDischarge: "How deep the battery is used",
      peukert: "Lead-acid fast-discharge loss",
      startMultiplier: "Motor starting surge",
      surgeLimit: "Inverter surge limit",
      chargeEfficiency: "Charging efficiency",
      roomTemperature: "Room temperature",
      panelLosses: "Panel and wiring losses",
    },
    rules: {
      title: "The rules",
      lines: [
        "The model reads. Code calculates. You decide.",
        "Every number the model reads shows the photo, page or text it came from, and you confirm it before it's used.",
        "No model works out your runtime, your cutoff time, the surge check or the switch-off plan. Tested code does.",
        "Lamphour trusts the numbers you confirm and the label on the battery, adjusted by the health slider. It can't measure a battery.",
      ],
    },
    evidenceLink: "See the evidence",
  },

  compare: {
    title: "Compare quotes",
    rows: {
      price: "Price",
      lightsOut: "Lights out at",
      reachesMorning: "Reaches morning",
      usableKWh: "Usable kWh",
      startsMotor: (name: string) => `Starts the ${name}`,
      carriesAll: "Carries everything at once",
      refilledBy: "Refilled by",
      nairaPerKWh: "Naira per usable kWh",
    },
    quoteName: (n: number) => `Quote ${n}`,
    empty: "Add a second quote to compare.",
    add: "Add a quote",
    limit: "Three at a time. Remove one to add another.",
    notRefilled: (percent: string) => `Reaches ${percent}%`,
    unknown: "Not known",
  },

  schedule: {
    title: "Load schedule",
    house: "House",
    date: "Date",
    system: "System",
    appliances: "Appliances",
    columns: {
      name: "Appliance",
      watts: "Watts",
      hours: "Hours",
    },
    plan: "Switch-off plan",
    instruction: (time: string, name: string) => `${time}, ${name} off`,
    noPlan: "Nothing needs switching off.",
    cutoff: "Lights out",
    cutoffRange: (time: string, low: string, high: string) => `${time}, between ${low} and ${high}`,
    reachMorning: (percent: string) => `Reaches morning with ${percent}% left`,
    assumptions: "Assumptions used",
    print: "Print or save as PDF",
    csv: "Download CSV",
    whatsapp: "Share on WhatsApp",
  },

  evidence: {
    title: "Evidence",
    reading: {
      title: "Label and quote reading",
      photos: "Photos",
      source: "Source",
      method: "Method",
      model: "Model",
      exact: "Fields read exactly",
      exactValue: (read: number, printed: number) => `${read} of ${printed}`,
      invented: "Invented values",
      misses: "Every miss",
      missColumns: {
        crop: "Crop",
        printed: "Printed",
        read: "Model read",
      },
      noMisses: "No misses in this set.",
    },
    night: {
      title: "The measured night",
      system: "System",
      loads: "Loads",
      predicted: "Predicted",
      measured: "Measured cutoff",
      difference: "Difference",
      minutes: (minutes: number) => `${minutes} minutes`,
      kinds: {
        timedByHand: "One night, one system, timed by hand by the owner. A single check.",
        inverterLog: "One night, one system, from the inverter's own log. A single check.",
      },
      miss: "Outside the predicted range.",
      pending: "Not measured yet.",
    },
    primarySource: {
      title: "The primary-source check",
      published: "Published runtime",
      engine: "Lamphour's runtime",
      within: (percent: string) => `Within ${percent}%`,
      source: "Source",
    },
    commit: "Commit",
  },

  privacy: {
    title: "Privacy",
    rows: [
      { name: "Sent to the model", value: "Your photos and quote text, to Anthropic's Claude API, to be read." },
      {
        name: "Stored on Lamphour's servers",
        value: "Nothing from your audit. A large PDF passes through temporary storage and is deleted once read.",
      },
      { name: "On your phone", value: "Your audit." },
      { name: "Never", value: "Accounts, tracking, sharing quotes, contacting an installer." },
    ],
    delete: "Delete everything on this device",
    deleted: "Done. Nothing is left here.",
    retention: "Anthropic's retention terms",
  },

  docs: {
    title: "Docs",
    pipeline: "The pipeline",
    schema: "The schema",
    engine: "The engine",
    setup: "Local setup",
    evidence: "Rerunning the evidence",
  },

  errors: {
    rateLimited: "Too many reads from here at once. Wait a minute and try again.",
    tooLarge: "This file is too large. Try a smaller photo or a PDF under 30 MB.",
    unsupported: "This file type can't be read. Use a photo, a screenshot or a PDF.",
    modelUnavailable: "Reading is unavailable right now. You can type the numbers instead.",
    network: "The connection dropped. Your photos and numbers are safe.",
  },
} as const;

export type Copy = typeof copy;
