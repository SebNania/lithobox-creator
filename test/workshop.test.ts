// Les profils « Atelier Printland » embarqués : deux machines, un plateau par machine et des
// réglages d'impression de lithophanie. Ce test garde la cohérence entre le nom annoncé, le
// plateau et le contenu réel de project_settings.config : un profil dont le nom ne correspond
// pas à ses réglages est un piège pour l'atelier.
import { describe, expect, it } from 'vitest';
import { WORKSHOP, workshopProfile } from '../src/data/workshop';

describe('workshop profiles', () => {
  it('ships one profile per machine, the P1S and the H2S', () => {
    expect(WORKSHOP.map((p) => p.id)).toEqual(['p1s', 'h2s']);
    expect(workshopProfile('h2s')?.label).toBe('H2S');
    expect(workshopProfile('nope')).toBeNull();
    expect(workshopProfile(null)).toBeNull();
  });

  it('carries each machine bed, and the smaller side for the shapes', () => {
    const p1s = workshopProfile('p1s')!;
    const h2s = workshopProfile('h2s')!;
    expect(p1s.bed).toEqual([256, 256]);
    expect(p1s.bedSize).toBe(256);
    // the H2S plate is not square: the shapes only get the smaller side
    expect(h2s.bed).toEqual([340, 320]);
    expect(h2s.bedSize).toBe(320);
  });

  it('writes lithophane print settings into the 3MF, named as such', () => {
    for (const p of WORKSHOP) {
      const cfg = JSON.parse(p.settings) as Record<string, unknown>;
      expect(cfg.printer_settings_id).toBe(p.printer);
      expect(cfg.print_settings_id).toBe(p.print);
      expect(String(cfg.print_settings_id)).toContain('0.12mm Litho Printland');
      expect(cfg.layer_height).toBe('0.12');
      expect(cfg.sparse_infill_density).toBe('100%');
      expect(cfg.enable_support).toBe('0');
      expect(cfg.brim_type).toBe('no_brim');
      // the plate in the settings is the one the app lays out and warns about
      const xs = (cfg.printable_area as string[]).map((a) => Number(a.split('x')[0]));
      const ys = (cfg.printable_area as string[]).map((a) => Number(a.split('x')[1]));
      expect([Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)]).toEqual(p.bed);
    }
  });

  it('names a filament preset, so the slicer opens with a spool', () => {
    for (const p of WORKSHOP) expect(p.filaments.length).toBeGreaterThan(0);
  });
});
