/**
 * Contract of the `remove-student` edge function: staff delete a student's account from
 * Admin → Students. The function checks the same shape by hand (Deno cannot import this package).
 */
import { z } from 'zod';

export const removeStudentRequestSchema = z.object({ userId: z.uuid() });
export type RemoveStudentRequest = z.infer<typeof removeStudentRequestSchema>;

export const removeStudentResponseSchema = z.object({ removed: z.literal(true) });
