// Fonction fournie à l'étape 7. Canvas dessine les courbes à partir de l'historique reçu.
function preparerGraphique(canvas, duree, maximum, unite) {
  const contexte = canvas.getContext("2d");
  contexte.clearRect(0, 0, canvas.width, canvas.height);
  contexte.font = "14px system-ui";
  contexte.lineWidth = 1;

  const hauteur = canvas.height - 64;
  const largeur = canvas.width - 80;

  for (let graduation = 0; graduation <= 4; graduation++) {
    const y = 24 + hauteur - (graduation * hauteur) / 4;
    contexte.strokeStyle = "#c9dbd8";
    contexte.beginPath();
    contexte.moveTo(58, y);
    contexte.lineTo(58 + largeur, y);
    contexte.stroke();
    contexte.fillStyle = "#3e5e62";
    contexte.fillText(
      ((graduation * maximum) / 4).toLocaleString("fr-FR"),
      5,
      y + 4,
    );
  }

  contexte.fillText(unite, 58, 17);
  contexte.fillText("J0", 58, canvas.height - 13);
  if (duree > 0) {
    const libelle = "J" + duree;
    contexte.fillText(
      libelle,
      58 + largeur - contexte.measureText(libelle).width,
      canvas.height - 13,
    );
  }
  return contexte;
}

function tracerCourbe(
  contexte,
  historique,
  propriete,
  couleur,
  duree,
  maximum,
) {
  const largeur = contexte.canvas.width - 80;
  const hauteur = contexte.canvas.height - 64;
  contexte.strokeStyle = couleur;
  contexte.fillStyle = couleur;
  contexte.lineWidth = 2.5;
  contexte.beginPath();

  for (let index = 0; index < historique.length; index++) {
    const resultat = historique[index];
    const x = 58 + (resultat.jour / Math.max(1, duree)) * largeur;
    const y = 24 + hauteur - (resultat[propriete] / maximum) * hauteur;
    if (historique.length === 1) {
      contexte.fillRect(x - 2, y - 2, 4, 4);
    } else if (index === 0) {
      contexte.moveTo(x, y);
    } else {
      contexte.lineTo(x, y);
    }
  }

  contexte.stroke();
}

function tracerGraphique(historique, population) {
  if (
    historique.length === 0 ||
    !Number.isFinite(population) ||
    population <= 0
  ) {
    return;
  }

  const canvas = document.getElementById("graphique");
  const duree = historique[historique.length - 1].jour;
  const contexte = preparerGraphique(canvas, duree, population, "Personnes");

  tracerCourbe(contexte, historique, "S", "#155eb0", duree, population);
  tracerCourbe(contexte, historique, "I", "#a43828", duree, population);
  tracerCourbe(contexte, historique, "R", "#126a43", duree, population);
  tracerCourbe(contexte, historique, "V", "#A855F7", duree, population);
}
