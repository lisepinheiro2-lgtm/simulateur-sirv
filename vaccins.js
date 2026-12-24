const { error } = require("node:console");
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

async function recupererVaccins() {
  let pageToken = null;
  const resultats = [];

  do {
    let url = `https://clinicaltrials.gov/api/v2/studies?query.intr=vaccine&filter.advanced=AREA%5BHasResults%5Dtrue&pageSize=100&format=json`;

    if (pageToken) {
      url += `&pageToken=${encodeURIComponent(pageToken)}`;
    }

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`Erreur HTTP ${response.status}`);
    }

    const data = await response.json();

    for (const vaccin of data.studies ?? []) {
      if (
        vaccin.protocolSection?.designModule?.designInfo?.primaryPurpose !==
        "PREVENTION"
      ) {
        continue;
      }

      const ancestors =
        vaccin.derivedSection?.conditionBrowseModule?.ancestors ?? [];

      if (!ancestors.some((element) => element.id === "D014777")) {
        continue;
      }

      const mesures =
        vaccin.resultsSection?.outcomeMeasuresModule?.outcomeMeasures ?? [];
      const interventions =
        vaccin.protocolSection?.armsInterventionsModule?.interventions ?? [];
      const meshes = vaccin.derivedSection?.conditionBrowseModule?.meshes ?? [];
      const maladies = [];

      for (const maladie of meshes) {
        if (await estMaladieVirale(maladie.id)) {
          maladies.push(maladie.term);
        }
      }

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
              vaccinsCandidats.length >= 1 &&
              maladies.length >= 1
            ) {
              const resultat = {
                idEtude: vaccin.protocolSection.identificationModule.nctId,
                titre: mesure.title,
                maladies,
                efficacite: Number(analyse.paramValue),
                intervalleMin: Number(analyse.ciLowerLimit),
                intervalleMax: Number(analyse.ciUpperLimit),
                nomVaccin: vaccinsCandidats[0].name,
                typeVaccin: vaccinsCandidats[0].type,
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
  let resultats = [];

  try {
    resultats = await recupererVaccins();
  } catch (error) {
    console.error(message.error);
    return;
  }

  if (resultats.length === 0) {
    console.error("Aucun résultat récupéré. JSON conservé.");
    return;
  }

  const vaccinsJson = JSON.stringify(resultats, null, 2);
  fs.writeFileSync("vaccins.json", vaccinsJson, "utf8");
}

async function recupererTreeNumbers(id) {
  const url = `https://id.nlm.nih.gov/mesh/${id}.json`;
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Erreur HTTP ${response.status}`);
  }

  const data = await response.json();

  if (!data.treeNumber) {
    return [];
  }
  if (Array.isArray(data.treeNumber)) {
    return data.treeNumber;
  }

  return [data.treeNumber];
}

const cacheMaladies = new Map();

async function estMaladieVirale(id) {
  if (cacheMaladies.has(id)) {
    return cacheMaladies.get(id);
  }

  const treeNumbers = await recupererTreeNumbers(id);
  const resultats = treeNumbers.some((element) =>
    element.startsWith("http://id.nlm.nih.gov/mesh/C01.925."),
  );

  cacheMaladies.set(id, resultats);
  return resultats;
}

genererJson();
