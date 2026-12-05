// Unit tests run outside Next.js: cache directives become no-ops.
export const cacheTag = (..._tags: string[]) => {};
export const cacheLife = (..._a: unknown[]) => {};
export const updateTag = (_t: string) => {};
export const revalidatePath = (_p: string) => {};
export const revalidateTag = (_t: string) => {};
