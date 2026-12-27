// Short, stable educational notes. Sources are listed in README.md; the
// catalog and ephemeris remain the source of all observation values.
const starNotes = {
  11767: "Polaris lies close to the north celestial pole, making it a guide to true north.",
  27989: "A red supergiant that marks one shoulder of Orion the Hunter.",
  24436: "A blue supergiant at the foot of Orion, contrasting with reddish Betelgeuse.",
  91262: "One of the three bright stars forming the Summer Triangle, in Lyra.",
  102098: "A corner of the Summer Triangle, in Cygnus the Swan.",
  97649: "The brightest star in Aquila and a corner of the Summer Triangle.",
};

const bodyNotes = {
  mercury: "The smallest planet and the closest to the Sun.",
  venus: "The second planet from the Sun, a rocky world with a thick atmosphere.",
  mars: "The fourth planet from the Sun, a terrestrial world with a reddish surface.",
  jupiter: "Our solar system's largest planet, a gas giant fifth from the Sun.",
  saturn: "A gas giant, sixth from the Sun, known for its extensive ring system.",
  moon: "Earth's natural satellite. The marker shows its position, not its current phase or angular size.",
};

export const objectName = object => object.name || `HIP ${object.catalog_id}`;
export const typeLabel = type => ({ star: "Star", planet: "Planet", moon: "Moon" })[type];

export function objectNote(object) {
  if (object.type === "star") return starNotes[object.catalog_id] ??
    "A star from the Hipparcos catalog. Its plotted brightness follows its catalog visual magnitude.";
  return bodyNotes[object.id] ?? "A solar-system object plotted at its apparent position.";
}

export function anchorFigures(object, patterns) {
  if (object.type !== "star") return [];
  return patterns.filter(pattern => pattern.members.some(member => member.catalog_id === object.catalog_id));
}

export function anchorStatus(member, plotted, limit) {
  if (member.altitude < 0) return "Below horizon";
  if (!member.inView) return "Outside window";
  if (plotted) return "Plotted";
  if (member.magnitude > limit) return "In window · fainter than limit";
  return "In window · not plotted";
}
