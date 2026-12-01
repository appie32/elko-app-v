/**
 * ELKO Solutions V9.1 - één centrale catalogus van eigen technische lijniconen.
 * Bestandsnamen zijn stabiel; wijzigen van iconen raakt opgeslagen productregels niet.
 * Standaardkleuren: navy #183247, goud #B89B5E, lichtgrijs #8B9FA8.
 */
export const ELKO_PRODUCT_ICONS: Record<string, string> = {
  'Klikplissé raamhor': 'klikplisse-raamhor',
  'Opbouw plissé raamhor': 'opbouw-plisse-raamhor',
  'Duo opbouw plissé raamhor': 'duo-opbouw-plisse-raamhor',
  'Dakraamhor': 'dakraamhor',
  'Enkele plissé hordeur': 'enkele-plisse-hordeur',
  'Dubbele plissé hordeur': 'dubbele-plisse-hordeur',
  'Luxe schuifhordeur': 'luxe-schuifhordeur',
  'Scharnierhordeur': 'scharnierhordeur',
  'Plisségordijnen': 'plissegordijnen',
  'Plissé in frame': 'plisse-in-frame',
  'Duo / Day & Night plissé': 'duo-day-night-plisse',
  'Plissé & hor': 'plisse-en-hor',
  'Veranda plissé': 'veranda-plisse',
  'Dakraam plissé': 'dakraam-plisse',
  'Solar screens': 'solar-screens',
  'Elektrische screens': 'elektrische-screens',
  'Solar rolluiken': 'solar-rolluiken',
  'Elektrische rolluiken': 'elektrische-rolluiken',
  'Extra werkzaamheden': 'overig',
  'Overig': 'overig',
}
export const ELKO_GROUP_ICONS: Record<string, string> = {
  Horren: 'opbouw-plisse-raamhor',
  Plisségordijnen: 'plissegordijnen',
  Screens: 'elektrische-screens',
  Rolluiken: 'elektrische-rolluiken',
  Overig: 'overig',
}
export const ELKO_MESH_ICONS = {
  standaard: 'gaas-standaard',
  premium: 'gaas-premium',
  petscreen: 'gaas-premium',
} as const
export const ELKO_WORKFLOW_ICONS = {
  aanvraag: 'fase-aanvraag',
  klant: 'fase-klant',
  inmeting: 'fase-inmeting',
  planning: 'fase-planning',
  prijsaanvraag: 'fase-prijsaanvraag',
  offerte: 'fase-offerte',
  akkoord: 'fase-akkoord',
  bestelling: 'fase-bestelling',
  productie: 'fase-productie',
  levering: 'fase-levering',
  montage: 'fase-montage',
  service: 'fase-service',
} as const
export function elkoIconUrl(name: string): string {
  // Alle namen komen uit bovenstaande vaste lijst en worden niet uit gebruikersinput gebouwd.
  return `/elko-iconen/${name}.svg`
}
