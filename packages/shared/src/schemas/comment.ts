import { z } from 'zod';

import { MAX_COMMENT_LENGTH } from '../comments/comments';

/** A comment or a reply as it is typed. The database trims and checks it again. */
export const commentFormSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, 'Write your comment first')
    .max(MAX_COMMENT_LENGTH, 'Keep it under 1,000 characters'),
});

export type CommentFormValues = z.infer<typeof commentFormSchema>;
