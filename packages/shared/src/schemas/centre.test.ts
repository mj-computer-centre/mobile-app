import { describe, expect, it } from 'vitest';

import {
  centreDirectionsUrl,
  centreFormSchema,
  centreFormToRow,
  centrePlaces,
  centreRowToForm,
} from './centre';

describe('centre form', () => {
  it('trims the fields and stores an empty Maps link as null', () => {
    const values = {
      name: ' Paibigha Centre ',
      address: ' Tinmuhani, Paibigha (Gaya) ',
      mapUrl: ' ',
    };
    expect(centreFormSchema.safeParse(values).success).toBe(true);
    expect(centreFormToRow(values)).toEqual({
      name: 'Paibigha Centre',
      address: 'Tinmuhani, Paibigha (Gaya)',
      map_url: null,
    });
  });

  it('needs a name and an address, and an https Maps link', () => {
    expect(centreFormSchema.safeParse({ name: ' ', address: 'Gaya', mapUrl: '' }).success).toBe(
      false,
    );
    expect(centreFormSchema.safeParse({ name: 'Gaya', address: '', mapUrl: '' }).success).toBe(
      false,
    );
    expect(
      centreFormSchema.safeParse({ name: 'Gaya', address: 'Gaya', mapUrl: 'maps.google.com' })
        .success,
    ).toBe(false);
  });

  it('round-trips a saved branch', () => {
    const row = { name: 'Kespa', address: 'Kespa, Gaya', map_url: 'https://maps.app.goo.gl/x' };
    expect(centreFormToRow(centreRowToForm(row))).toEqual(row);
  });
});

describe('centre directions', () => {
  it('uses the saved Maps link', () => {
    expect(centreDirectionsUrl({ address: 'Kespa', map_url: 'https://maps.app.goo.gl/x' })).toBe(
      'https://maps.app.goo.gl/x',
    );
  });

  it('searches Maps for the address when there is no link', () => {
    expect(centreDirectionsUrl({ address: 'Kespa, Allipur, Gaya', map_url: null })).toBe(
      'https://www.google.com/maps/search/?api=1&query=Kespa%2C%20Allipur%2C%20Gaya',
    );
  });
});

describe('centre places', () => {
  it('names the branches by place in one line', () => {
    expect(
      centrePlaces([
        { name: 'Makhdumpur Centre' },
        { name: 'Paibigha Centre' },
        { name: 'Kespa (Allipur) Centre' },
      ]),
    ).toBe('Makhdumpur, Paibigha and Kespa (Allipur)');
    expect(centrePlaces([{ name: 'Makhdumpur Centre' }])).toBe('Makhdumpur');
    expect(centrePlaces([])).toBe('');
  });
});
