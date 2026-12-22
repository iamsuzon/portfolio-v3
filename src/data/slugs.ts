// No imports here. next.config.ts reads this list to build the legacy redirects.
export const projectSlugs = ['matjar-online', 'synctoday', 'matjar-pos', 'nazmart'] as const;
export const conceptSlugs = ['forma', 'ledger', 'roam', 'tempo', 'morrow', 'orbit', 'still-studio', 'petal', 'stride'] as const;
export const workSlugs = [...projectSlugs, ...conceptSlugs] as const;
export type WorkSlug = (typeof workSlugs)[number];
