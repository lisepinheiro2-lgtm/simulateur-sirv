const fs = require("node:fs");

function classifierEfficacite(titre, description) {
  const titreMin = (titre ?? "").toLowerCase();
  const texte = `${titre ?? ""} ${description ?? ""}`.toLowerCase();

  if (titreMin.includes("hospitalization")) {
    return "HOSPITALISATION";
  }

  if (titreMin.includes("severe")) {
    return "FORME_GRAVE";
  }

  if (
    texte.includes("symptoms") ||
    texte.includes("ili definition") ||
    texte.includes("ma-lrti")
  ) {
    return "SYMPTOMES";
  }

  if (titreMin.includes("against sars-cov-2 infection")) {
    return "INFECTION";
  }

  return "INDETERMINEE";
}

async function recupererVaccins(maladie) {
  let pageToken = null;
  const resultats = [];

  do {
    let url = `https://clinicaltrials.gov/api/v2/studies?query.cond=${encodeURIComponent(maladie)}&query.intr=vaccine&filter.advanced=AREA%5BHasResults%5Dtrue&pageSize=100&format=json`;

    if (pageToken) {
      url += `&pageToken=${encodeURIComponent(pageToken)}`;
    }

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`Erreur HTTP ${response.status} pour ${maladie}`);
    }

    const data = await response.json();
    console.log(maladie, ":", data.studies?.length, "études sur cette page");

    for (const vaccin of data.studies ?? []) {
      const mesures =
        vaccin.resultsSection?.outcomeMeasuresModule?.outcomeMeasures ?? [];
      const interventions =
        vaccin.protocolSection?.armsInterventionsModule?.interventions ?? [];

      const vaccinsCandidats = interventions.filter((intervention) => {
        const nom = (intervention.name ?? "").toLowerCase();
        const description = (intervention.description ?? "").toLowerCase();

        return (
          nom.trim() !== "" &&
          !nom.includes("placebo") &&
          !nom.includes("comparator") &&
          (intervention.type === "BIOLOGICAL" ||
            nom.includes("vaccine") ||
            description.includes("vaccine"))
        );
      });

      for (const mesure of mesures) {
        if (Array.isArray(mesure.analyses)) {
          for (const analyse of mesure.analyses) {
            const type = analyse.paramType ?? "";

            if (
              (type.toLowerCase().includes("efficacy") ||
                type.toLowerCase().includes("effectiveness") ||
                type.toLowerCase().includes("relative risk reduction")) &&
              vaccinsCandidats.length >= 1
            ) {
              const resultat = {
                idEtude: vaccin.protocolSection.identificationModule.nctId,
                titre: mesure.title,
                efficacite: Number(analyse.paramValue),
                intervalleMin: Number(analyse.ciLowerLimit),
                intervalleMax: Number(analyse.ciUpperLimit),
                nomVaccin: vaccinsCandidats[0].name,
                typeVaccin: vaccinsCandidats[0].type,
                maladies: [maladie],
                description: mesure.description,
                typeMesure: mesure.type,
                typeAnalyse: analyse.paramType,
                niveauConfiance: analyse.ciPctValue,
                cibleEfficacite: classifierEfficacite(
                  mesure.title,
                  mesure.description,
                ),
              };

              if (
                typeof analyse.paramValue === "string" &&
                analyse.paramValue.trim() !== "" &&
                Number.isFinite(resultat.efficacite) &&
                resultat.efficacite >= 0 &&
                resultat.efficacite <= 100
              ) {
                resultats.push(resultat);
              }
            }
          }
        }
      }
    }

    pageToken = data.nextPageToken ?? null;
  } while (pageToken);

  return resultats;
}

async function genererJson() {
  const maladies = [
    "Influenza",
    "COVID-19",
    "Rotavirus",
    "Respiratory Syncytial Virus",
    "Human Papillomavirus",
    "Hepatitis B",
    "Hepatitis A",
    "Measles",
    "Dengue",
    "Mumps",
    "Rubella",
    "Yellow Fever",
    "Poliomyelitis",
    "Japanese Encephalitis",
    "Chikungunya",
    "Ebola",
    "Mpox",
    "Rabies",
    "Tick-borne Encephalitis",
    "Herpes Zoster",
  ];

  const tousResultats = [];

  for (const maladie of maladies) {
    try {
      const resultats = await recupererVaccins(maladie);
      console.log(maladie, ":", resultats.length, "résultats");
      tousResultats.push(...resultats);
    } catch (error) {
      console.error(maladie, ":", error.message);
      return;
    }
  }

  if (tousResultats.length === 0) {
    console.error("Aucun résultat récupéré. JSON conservé.");
    return;
  }

  const vaccinsJson = JSON.stringify(tousResultats, null, 2);
  fs.writeFileSync("vaccins.json", vaccinsJson, "utf8");
}

genererJson();
