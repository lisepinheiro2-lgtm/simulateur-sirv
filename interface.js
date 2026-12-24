const formulaire = document.getElementById("parametres");
const etat = document.getElementById("etat");
const champPopulation = document.getElementById("population");
const button = document.getElementById("lancer");
const selectVirus = document.getElementById("virus");
const selectVaccin = document.getElementById("vaccin");
const sourceVaccin = document.getElementById("source-vaccin");
const selectionManuelle = document.getElementById("selection-manuelle");
const nomVirus = document.getElementById("nom-virus");
const vaccinDisponible = document.getElementById("vaccin-disponible");
const champVaccineesInitiaux = document.getElementById("vaccines-initiaux");
const champNu = document.getElementById("nu");
const champEfficacite = document.getElementById("efficacite-vaccin");
const dialogAvertissements = document.getElementById("dialog-avertissements");
const messagesAvertissements = document.getElementById(
  "messages-avertissements",
);
const boutonAnnuler = document.getElementById("annuler-simulation");
const boutonConfirmer = document.getElementById("confirmer-simulation");

async function lancerSimulation() {
  if (!formulaire.reportValidity()) {
    return;
  }

  if (selectVirus.value === "" && nomVirus.value.trim() === "") {
    etat.textContent = "Veuillez renseigner le nom du virus.";
    return;
  }

  const population = Number(champPopulation.value);
  const infectesInitiaux = Number(
    document.getElementById("infectes-initiaux").value,
  );
  const vaccinees = Number(champVaccineesInitiaux.value) / 100;
  const tauxEfficacite = Number(champEfficacite.value) / 100;
  const beta = Number(document.getElementById("beta").value);
  const gamma = Number(document.getElementById("gamma").value);
  const nu = Number(champNu.value);
  const duree = Number(document.getElementById("duree").value);
  const capaciteHospitaliere = Number(
    document.getElementById("capacite").value,
  );
  const tauxHospitalisation =
    Number(document.getElementById("taux-hospitalisation").value) / 100;

  if (
    !Number.isFinite(beta) ||
    !Number.isFinite(gamma) ||
    !Number.isFinite(nu)
  ) {
    etat.textContent = "Complétez la lecture des taux.";
    return;
  }
  if (infectesInitiaux > population) {
    etat.textContent =
      "Le nombre d’infectés initiaux doit rester inférieur ou égal à la population.";
    return;
  }

  if (!(await avertissements(tauxEfficacite, vaccinees, nu))) {
    return;
  }

  try {
    const historique = simuler(
      population,
      infectesInitiaux,
      beta,
      gamma,
      nu,
      duree,
      tauxHospitalisation,
      vaccinees,
      tauxEfficacite,
    );

    if (historique.length !== duree + 1) {
      etat.textContent =
        "Le moteur doit retourner le jour 0 et chaque journée de la simulation.";
      return;
    }

    const pic = trouverPic(historique);
    const saturation = analyserSaturation(historique, capaciteHospitaliere);
    const pourcentage = calculerPourcentageInfectes(historique, population);
    if (pic === null || saturation === null || pourcentage === null) {
      etat.textContent = "Complétez les fonctions d’analyse de l’étape 5.";
      return;
    }

    const elementMaximum = document.getElementById("maximum");
    elementMaximum.textContent = pic.maximum.toFixed(2);
    const jourPic = document.getElementById("jour-pic");
    jourPic.textContent = pic.jourPic;
    const premierJour = document.getElementById("premier-jour");
    premierJour.textContent =
      saturation.premierJour === null
        ? "Aucune saturation."
        : saturation.premierJour;
    const joursSaturation = document.getElementById("jours-saturation");
    joursSaturation.textContent = saturation.joursSaturation;
    const besoinMax = document.getElementById("besoin-max");
    besoinMax.textContent = saturation.besoinMax;
    etat.textContent = "Simulation terminée sur " + duree + " jours.";
    const infectes = document.getElementById("pourcentage");
    infectes.textContent = pourcentage.toFixed(2) + "%";

    tracerGraphique(historique, population);
  } catch (erreur) {
    etat.textContent = erreur.message;
  }
}

button.addEventListener("click", lancerSimulation);

function actualiserModeVirus() {
  if (selectVirus.value === "") {
    selectionManuelle.hidden = false;
    vaccinDisponible.disabled = false;
    selectVaccin.disabled = true;
    nomVirus.required = true;
    champEfficacite.readOnly = false;
  } else {
    selectionManuelle.hidden = true;
    vaccinDisponible.disabled = true;
    nomVirus.required = false;
  }
}

function actualiserDisponibiliteVaccin() {
  const choix = vaccinDisponible.value;
  const choixVaccins = selectVaccin.value;

  if (
    (selectVirus.value === "" && choix === "non") ||
    (selectVirus.value !== "" && choixVaccins === "")
  ) {
    champEfficacite.disabled = true;
    champVaccineesInitiaux.disabled = true;
    champNu.disabled = true;
    champNu.value = 0;
    champEfficacite.value = 0;
    champVaccineesInitiaux.value = 0;
  } else {
    champEfficacite.disabled = false;
    champVaccineesInitiaux.disabled = false;
    champNu.disabled = false;
  }
}

async function chargerVaccins() {
  try {
    const response = await fetch("./vaccins.json");

    if (!response.ok) {
      throw new Error(`Erreur HTTP ${response.status}`);
    }

    const data = await response.json();
    const virus = [...new Set(data.flatMap((vaccin) => vaccin.maladies))];

    for (const maladie of virus) {
      const option = document.createElement("option");
      option.value = maladie;
      option.textContent = maladie;
      selectVirus.appendChild(option);
    }

    selectVirus.addEventListener("change", () => {
      selectVaccin.innerHTML = '<option value="">Aucun vaccin</option>';
      sourceVaccin.textContent = "";
      champEfficacite.value = "";
      champEfficacite.readOnly = false;
      selectVaccin.disabled = true;

      const maladieSelectionnee = selectVirus.value;

      actualiserModeVirus();
      actualiserDisponibiliteVaccin();

      if (maladieSelectionnee === "") {
        return;
      }

      const vaccinsCorrespondants = data.filter((vaccin) =>
        vaccin.maladies.includes(maladieSelectionnee),
      );

      for (const vaccin of vaccinsCorrespondants) {
        const option = document.createElement("option");
        option.value = data.indexOf(vaccin);
        option.textContent = `${vaccin.nomVaccin} — ${vaccin.efficacite} % (${vaccin.cibleEfficacite})`;
        selectVaccin.appendChild(option);
      }

      selectVaccin.disabled = vaccinsCorrespondants.length === 0;
    });

    selectVaccin.addEventListener("change", () => {
      actualiserDisponibiliteVaccin();

      if (selectVaccin.value === "") {
        champEfficacite.value = 0;
        sourceVaccin.textContent = "";
        champEfficacite.readOnly = false;
        return;
      }

      const vaccin = data[Number(selectVaccin.value)];
      sourceVaccin.textContent =
        `Source : ClinicalTrials.gov. ` +
        `Estimation utilisée à titre pédagogique.`;
      champEfficacite.value = vaccin.efficacite;
      champEfficacite.readOnly = true;
    });
  } catch (error) {
    sourceVaccin.textContent =
      "Données vaccinales indisponibles. Utilisez la saisie manuelle.";
    console.error(error);
  }
}

async function avertissements(tauxEfficacite, vaccinees, nu) {
  if (selectVirus.value === "" && vaccinDisponible.value === "oui") {
    const avertissements = [];

    if (tauxEfficacite === 0) {
      avertissements.push(
        "L'efficacité vaccinale est de 0 %. Le vaccin ne réduira pas le risque d'infection.",
      );
    }

    if (vaccinees === 0) {
      avertissements.push(
        "Aucune personne n'est vaccinée au début de la simulation.",
      );
    }

    if (nu === 0) {
      avertissements.push(
        "Aucune nouvelle vaccination ne sera effectuée pendant la simulation.",
      );
    }

    if (avertissements.length > 0) {
      const confirmation = await demanderConfirmation(avertissements);

      if (!confirmation) {
        etat.textContent = "Simulation annulée.";
        return false;
      }
    }
  }

  return true;
}

function demanderConfirmation(messages) {
  return new Promise((resolve) => {
    messagesAvertissements.textContent = messages.join("\n\n");
    dialogAvertissements.returnValue = "annuler";

    boutonConfirmer.onclick = () => {
      dialogAvertissements.close("confirmer");
    };

    boutonAnnuler.onclick = () => {
      dialogAvertissements.close("annuler");
    };

    dialogAvertissements.addEventListener(
      "close",
      () => {
        resolve(dialogAvertissements.returnValue === "confirmer");
      },
      { once: true },
    );

    dialogAvertissements.showModal();
  });
}

vaccinDisponible.addEventListener("change", actualiserDisponibiliteVaccin);
actualiserModeVirus();
actualiserDisponibiliteVaccin();
chargerVaccins();
