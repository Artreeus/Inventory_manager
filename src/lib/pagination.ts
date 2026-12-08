const MAX_PAGE_SIZE = 100;
const MAX_DATABASE_OFFSET = 2_147_483_647;

function positiveInteger(value: string | null | undefined, fallback: number) {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export function pageFrom(pageValue?: string | null, sizeValue?: string | null, defaultSize = 20) {
  const pageSize = Math.min(MAX_PAGE_SIZE, positiveInteger(sizeValue, defaultSize));
  const maxPage = Math.floor(MAX_DATABASE_OFFSET / pageSize) + 1;
  const page = Math.min(positiveInteger(pageValue, 1), maxPage);
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
}
