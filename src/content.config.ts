import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const profile = defineCollection({
  loader: glob({ base: './content/profile', pattern: '*.yaml' }),
  schema: z.strictObject({
    name: z.string().min(1),
    headline: z.string().min(1),
    motto: z.string().min(1),
    stations: z.array(z.strictObject({ name: z.enum(['Study', 'Build', 'Teach']), text: z.string().min(1), to: z.enum(['work', 'teaching', 'about', 'contact']) })).length(3),
    intro: z.string().min(1),
    status: z.string().min(1),
    statusShort: z.string().min(1), // phones
    cv: z.string().regex(/^\/.+\.pdf$/).optional(),
    github: z.url(),
    linkedin: z.url(),
    email: z.email(),
    about: z.array(z.string()).min(1),
    aboutShort: z.string(),
    certificates: z.array(z.string()),
    languages: z.array(z.string()),
    contactHeading: z.string(),
    contactText: z.string(),
  }),
});

const projects = defineCollection({
  loader: glob({ base: './content/projects', pattern: '*.yaml' }),
  schema: z.strictObject({
    name: z.string().min(1),
    description: z.string().min(1),
    short: z.string().optional(),
    github: z.url().optional(),
    stack: z.string().optional(),
    // For the chatbot: real facts only.
    details: z.string().optional(),
    tech: z.array(z.string()).optional(),
    date: z.string().regex(/^\d{4}-\d{2}$/, 'Write the date as YYYY-MM').optional(),
    // Tiles only. Without a motif the tile gets a default painting; without an order it comes first.
    motif: z.enum(['document', 'scan', 'dumbbell', 'harvest', 'chat', 'layers', 'terminal', 'flower']).optional(),
    order: z.number().optional(),
    machine: z.enum(['rag', 'gig', 'money']).optional(),
    scores: z.strictObject({ label: z.string(), columns: z.array(z.string()).optional(), values: z.array(z.tuple([z.string()], z.number())) }).optional(),
    // A page of its own at /work/<file name>.
    case: z.strictObject({
      role: z.string().min(1),
      problem: z.string().min(1),
      decisions: z.array(z.strictObject({ title: z.string().min(1), text: z.string().min(1) })).min(1),
      result: z.string().min(1).optional(),
      limits: z.array(z.string().min(1)).min(1),
    }).optional(),
    runs: z.array(z.strictObject({
      question: z.string().min(1),
      steps: z.array(z.tuple([z.string(), z.string()])).min(1),
      answer: z.array(z.string()).min(1),
    })).optional(),
  }),
});

const teaching = defineCollection({
  loader: glob({ base: './content/teaching', pattern: '*.yaml' }),
  schema: z.strictObject({
    heading: z.string().min(1),
    text: z.string().min(1),
    since: z.string().regex(/^\d{4}-\d{2}$/),
    topics: z.array(z.strictObject({ name: z.string().min(1), shape: z.enum(['horn', 'books', 'chain', 'graph', 'twist']).optional() })).min(2).max(7),
  }),
});

const timeline = defineCollection({
  loader: glob({ base: './content/timeline', pattern: '*.yaml' }),
  schema: z.strictObject({ milestones: z.array(z.strictObject({ date: z.string().min(1), text: z.string().min(1), short: z.string().optional() })).min(2).max(8) }),
});

const agent = defineCollection({
  loader: glob({ base: './content/agent', pattern: '*.yaml' }),
  schema: z.strictObject({
    heading: z.string().min(1),
    text: z.string().min(1),
    placeholder: z.string().min(1),
    placeholderShort: z.string().min(1),
    examples: z.array(z.string().min(1)).max(3),
    suggestions: z.array(z.string().min(1)).max(4),
    facts: z.array(z.strictObject({ title: z.string().min(1), source: z.string().min(1), link: z.string().regex(/^(#|https:\/\/)/), text: z.string().min(1) })),
  }),
});

export const collections = { profile, projects, teaching, timeline, agent };
