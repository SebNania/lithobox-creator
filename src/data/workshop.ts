// Les profils « Atelier Printland » embarqués : la machine et le plateau de nos imprimantes,
// repris de vrais projets Bambu Studio (voir scripts/make-workshop-profile.py) et alignés sur
// la lithophanie (0,12 mm, 100 % de remplissage, ni support ni bordure). Ils passent par le
// même chemin qu'un profil importé à la main — plateau, avertissements « ça ne tient pas »,
// et Metadata/project_settings.config du 3MF — sans avoir à importer un fichier.
import h2s from './workshop/h2s.json';
import p1s from './workshop/p1s.json';
import type { StoredProfile } from '../export/profile';

export interface WorkshopProfile extends StoredProfile {
  id: string;
  label: string;
  machine: string;
  /** Valeur du réglage `bedSize` des formes, qui raisonnent sur un carré : le plus petit côté. */
  bedSize: number;
}

/** Forme des fichiers de src/data/workshop/*.json (écrits par scripts/make-workshop-profile.py). */
interface WorkshopFile {
  id: string;
  label: string;
  machine: string;
  printer: string;
  print: string;
  filaments: string[];
  bed: [number, number];
  bedSize: number;
  application: string;
  orca?: string;
  config: Record<string, unknown>;
}

function toProfile(raw: WorkshopFile): WorkshopProfile {
  return {
    id: raw.id,
    label: raw.label,
    machine: raw.machine,
    bedSize: raw.bedSize,
    bed: raw.bed,
    printer: raw.printer,
    print: raw.print,
    filaments: raw.filaments,
    application: raw.application,
    ...(raw.orca ? { orca: raw.orca } : {}),
    // le 3MF écrit ce JSON tel quel dans Metadata/project_settings.config
    settings: JSON.stringify(raw.config),
  };
}

// le cast évite l'inférence de type sur ~600 clés par fichier, qui ralentit tsc pour rien
export const WORKSHOP: WorkshopProfile[] = [p1s, h2s].map((raw) =>
  toProfile(raw as unknown as WorkshopFile),
);

export function workshopProfile(id: string | null): WorkshopProfile | null {
  return WORKSHOP.find((p) => p.id === id) ?? null;
}
