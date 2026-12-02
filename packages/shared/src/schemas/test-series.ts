import { z } from 'zod';

import type { TableInsert } from '../db';

/** A test series' name and description. Publishing is a switch of its own on the editor. */
export const testSeriesFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Enter the series name')
    .max(120, 'Keep the name under 120 characters'),
  description: z.string().trim().max(1000, 'Keep the description under 1,000 characters'),
});

export type TestSeriesFormValues = z.infer<typeof testSeriesFormSchema>;

export const EMPTY_TEST_SERIES_FORM: TestSeriesFormValues = { title: '', description: '' };

export function testSeriesFormToRow(
  values: TestSeriesFormValues,
): Pick<TableInsert<'test_series'>, 'title' | 'description'> {
  return { title: values.title.trim(), description: values.description.trim() };
}
