import { describe, expect, it } from 'vitest';

import { courseFormSchema, courseFormToRow, courseRowToForm, EMPTY_COURSE_FORM } from './course';
import { sectionFormSchema, youtubeLinkSchema } from './content';
import { completeProfileSchema, completeProfileToUpdate } from './profile';
import { settingsFormSchema, settingsFormToRow } from './settings';
import { staffInviteSchema } from './staff';

describe('course form', () => {
  const values = {
    ...EMPTY_COURSE_FORM,
    title: '  ADCA ',
    originalPriceRupees: '14999',
    aboutPointsText: '12 months\n\n  Free certificate  \n',
    isPublished: true,
  };

  it('turns form values into a database row', () => {
    expect(courseFormSchema.safeParse(values).success).toBe(true);
    expect(courseFormToRow(values)).toMatchObject({
      title: 'ADCA',
      original_price_paise: 1499900,
      about_points: ['12 months', 'Free certificate'],
      is_published: true,
      coming_soon: false,
    });
  });

  it('round-trips through the edit form', () => {
    const row = { ...courseFormToRow(values), short_description: '', duration_text: '' };
    expect(courseRowToForm(row as Parameters<typeof courseRowToForm>[0]).originalPriceRupees).toBe(
      '14999',
    );
  });

  it('rejects a price with paise or letters', () => {
    expect(courseFormSchema.safeParse({ ...values, originalPriceRupees: '149.50' }).success).toBe(
      false,
    );
    expect(courseFormSchema.safeParse({ ...values, originalPriceRupees: 'free' }).success).toBe(
      false,
    );
  });

  it('rejects more than 12 about points', () => {
    const many = Array.from({ length: 13 }, (_, i) => `Point ${i}`).join('\n');
    expect(courseFormSchema.safeParse({ ...values, aboutPointsText: many }).success).toBe(false);
  });

  it('saves the colour chosen, and none', () => {
    expect(courseFormToRow(values).color).toBeNull();
    expect(courseFormToRow({ ...values, color: 'teal' }).color).toBe('teal');
    expect(courseFormSchema.safeParse({ ...values, color: 'teal' }).success).toBe(true);
    // A shade is not a colour the centre can choose: only the names on the list.
    expect(courseFormSchema.safeParse({ ...values, color: '#FF0000' }).success).toBe(false);
  });

  it('keeps a colour this build does not know when something else is saved', () => {
    // "magenta" was chosen on a newer build. An older one cannot show it, and must not wipe it
    // when the course is renamed there.
    const row = { ...courseFormToRow(values), short_description: '', duration_text: '' };
    const newer = { ...row, color: 'magenta' } as Parameters<typeof courseRowToForm>[0];
    const opened = courseRowToForm(newer);
    expect(opened.color).toBe('magenta');
    expect(courseFormSchema.safeParse(opened).success).toBe(true);
    expect(courseFormToRow({ ...opened, title: 'ADCA 2027' }).color).toBe('magenta');
  });

  it('saves the colour of the title beside the background, each on its own', () => {
    expect(courseFormToRow(values).text_color).toBeNull();
    const both = courseFormToRow({ ...values, color: 'orange', textColor: 'violet' });
    expect([both.color, both.text_color]).toEqual(['orange', 'violet']);
    expect(courseFormToRow({ ...values, textColor: 'red' }).color).toBeNull();
    expect(courseFormSchema.safeParse({ ...values, textColor: '#000000' }).success).toBe(false);
  });
});

describe('unit, lesson and chapter form', () => {
  it('takes a name, a description and a colour from the list', () => {
    const values = { title: 'MS Word', description: '', color: 'violet', textColor: null };
    expect(sectionFormSchema.safeParse(values).success).toBe(true);
    expect(sectionFormSchema.safeParse({ ...values, color: null }).success).toBe(true);
    // A name from a newer build is kept as it is; a shade is never a name.
    expect(sectionFormSchema.safeParse({ ...values, color: 'magenta' }).success).toBe(true);
    expect(sectionFormSchema.safeParse({ ...values, color: '#7A3FD1' }).success).toBe(false);
    expect(sectionFormSchema.safeParse({ ...values, color: 'Deep Blue' }).success).toBe(false);
    expect(sectionFormSchema.safeParse({ ...values, title: ' ' }).success).toBe(false);
  });

  it('takes a colour for the title too, from the same list', () => {
    const values = { title: 'MS Word', description: '', color: null, textColor: 'red' };
    expect(sectionFormSchema.safeParse(values).success).toBe(true);
    expect(sectionFormSchema.safeParse({ ...values, textColor: 'Dark Red' }).success).toBe(false);
  });
});

describe('profile form', () => {
  it('normalises the phone number and stamps completion', () => {
    const values = { fullName: 'Asha', phone: '+91 98765 43210', city: '', interestedCourseId: '' };
    expect(completeProfileSchema.safeParse(values).success).toBe(true);
    expect(completeProfileToUpdate(values, new Date('2026-10-24T10:00:00Z'))).toEqual({
      full_name: 'Asha',
      phone: '9876543210',
      city: null,
      interested_course_id: null,
      profile_completed_at: '2026-10-24T10:00:00.000Z',
    });
  });

  it('asks for a real mobile number', () => {
    const result = completeProfileSchema.safeParse({
      fullName: 'Asha',
      phone: '123',
      city: '',
      interestedCourseId: '',
    });
    expect(result.success).toBe(false);
  });
});

describe('youtube link form', () => {
  it('accepts video and playlist links, rejects others', () => {
    expect(youtubeLinkSchema.safeParse({ url: 'https://youtu.be/HP8eBnwVZGg' }).success).toBe(true);
    expect(youtubeLinkSchema.safeParse({ url: 'https://example.com' }).success).toBe(false);
  });
});

describe('settings form', () => {
  it('stores empty fields as null and normalises numbers', () => {
    const values = {
      centreName: 'Mishra Computer Centre',
      phone: '098765 43210',
      whatsapp: '',
      email: '',
      timings: '',
      youtubeUrl: '',
      facebookUrl: '',
      instagramUrl: '',
      playStoreUrl: ' https://play.google.com/store/apps/details?id=in.example.app ',
    };
    expect(settingsFormSchema.safeParse(values).success).toBe(true);
    expect(settingsFormToRow(values)).toMatchObject({
      phone: '9876543210',
      whatsapp: null,
      email: null,
      play_store_url: 'https://play.google.com/store/apps/details?id=in.example.app',
    });
    // Each branch has its own address now; older builds' columns are left as they are.
    expect(settingsFormToRow(values)).not.toHaveProperty('address');
    expect(settingsFormToRow(values)).not.toHaveProperty('map_url');
  });

  it('rejects links without https', () => {
    const result = settingsFormSchema.safeParse({
      centreName: 'X',
      phone: '',
      whatsapp: '',
      email: '',
      timings: '',
      youtubeUrl: 'youtube.com/@centre',
      facebookUrl: '',
      instagramUrl: '',
      playStoreUrl: '',
    });
    expect(result.success).toBe(false);
  });
});

describe('staff invite', () => {
  it('needs an email address', () => {
    expect(
      staffInviteSchema.safeParse({ email: ' teacher@gmail.com ', role: 'admin' }).success,
    ).toBe(true);
    expect(staffInviteSchema.safeParse({ email: 'teacher', role: 'admin' }).success).toBe(false);
  });
});
