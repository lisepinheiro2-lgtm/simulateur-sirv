function simuler(
  population,
  infectesInitiaux,
  beta,
  gamma,
  nu,
  duree,
  tauxHospitalisation,
  tauxVaccination = 0.4,
  epsilon = 0.8,
) {
  let V = population * tauxVaccination;
  let S = population - infectesInitiaux - V;
  let I = infectesInitiaux;
  let R = 0;

  if (S < 0) {
    throw new Error(
      "Le nombre de vaccinés et d'infectés initiaux dépasse la population totale.",
    );
  }
  const historique = [];
  const lits = Math.ceil(I * tauxHospitalisation);

  const resultat = {
    jour: 0,
    S,
    I,
    R,
    V,
    lits,
  };

  historique.push(resultat);

  for (let jour = 1; jour <= duree; jour++) {
    const nouveauxVaccinés = S * nu;
    S = S - nouveauxVaccinés;
    V = V + nouveauxVaccinés;

    const nouvellesInfections = beta * I * (S / population);
    const nouvellesInfectionsVaccines =
      beta * I * (V / population) * (1 - epsilon);
    const nouveauxRetraits = I * gamma;

    S = S - nouvellesInfections;
    I =
      I +
      (nouvellesInfections + nouvellesInfectionsVaccines - nouveauxRetraits);
    R = R + nouveauxRetraits;
    V = V - nouvellesInfectionsVaccines;

    const lits = Math.ceil(I * tauxHospitalisation);

    const resultat = {
      jour,
      S,
      I,
      R,
      V,
      lits,
    };

    historique.push(resultat);
  }
  return historique;
}

function trouverPic(historique) {
  if (historique.length === 0) {
    return null;
  }
  let maximum = historique[0].I;
  let jourPic = historique[0].jour;
  for (let index = 1; index < historique.length; index++) {
    const resultat = historique[index];

    if (resultat.I > maximum) {
      maximum = resultat.I;
      jourPic = resultat.jour;
    }
  }
  return { maximum: maximum, jourPic: jourPic };
}

function analyserSaturation(historique, capaciteHospitaliere) {
  let premierJour = null;
  let joursSaturation = 0;
  let besoinMax = 0;

  if (historique.length === 0) {
    return null;
  }

  for (let index = 0; index < historique.length; index++) {
    const resultat = historique[index];
    if (resultat.lits > besoinMax) {
      besoinMax = resultat.lits;
    }

    if (resultat.lits > capaciteHospitaliere) {
      joursSaturation++;
      if (premierJour === null) {
        premierJour = resultat.jour;
      }
    }
  }
  return {
    premierJour: premierJour,
    joursSaturation: joursSaturation,
    besoinMax: besoinMax,
  };
}

function calculerPourcentageInfectes(historique, population) {
  if (historique.length === 0) {
    return null;
  }
  // Le dernier indice vaut longueur - 1. Les infectés initiaux font partie du total.
  const dernierJour = historique[historique.length - 1];
  const totalInfectes = population - (dernierJour.S + dernierJour.V);
  return (totalInfectes / population) * 100;
}
