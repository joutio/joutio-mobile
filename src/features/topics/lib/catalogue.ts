/** Sujets visés par page : environ 20 (`sujets.md`). */
const PAGE_SIZE = 20

/** Page en rangées pleines : environ 20 sujets, arrondis au multiple du nombre de colonnes (`sujets.md`). */
export const pageSizeFor = (columns: number) => columns * Math.ceil(PAGE_SIZE / columns)
